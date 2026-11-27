"""Flask Application Factory & Entry Point for Cơm Niêu An Nam.

Commercial-Grade Restaurant Reservation & Pre-Order System.
"""

import os
import sys

# Ensure repository root and .venv dependencies are on sys.path
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

_venv_site = os.path.join(BASE_DIR, ".venv", "Lib", "site-packages")
if os.path.isdir(_venv_site) and _venv_site not in sys.path:
    sys.path.insert(0, _venv_site)

from dotenv import load_dotenv
load_dotenv(os.path.join(BASE_DIR, ".env"))

from flask import Flask, send_from_directory, jsonify, session
from sqlalchemy import event

from backend.database.connection import db
from backend.database.config.db_config import DATABASE_CONFIG, resolve_database_uri
from backend.core.config.server_config import SERVER_CONFIG
from backend.core.routes import register_routes
from backend.database.seeds.seeder import seed_database
from backend.system.utils.reminder_scheduler import start_reminder_scheduler


def create_app(config_overrides=None):
    """Application factory for Cơm Niêu An Nam Reservation System."""
    app = Flask(
        __name__,
        template_folder=None,
        static_folder=None
    )

    # Configuration
    app.config['SECRET_KEY'] = SERVER_CONFIG['SECRET_KEY']
    app.config['SQLALCHEMY_DATABASE_URI'] = resolve_database_uri()
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = DATABASE_CONFIG['SQLALCHEMY_TRACK_MODIFICATIONS']
    if config_overrides:
        app.config.update(config_overrides)

    db_uri = app.config.get('SQLALCHEMY_DATABASE_URI', '')
    if db_uri.startswith('sqlite'):
        engine_opts = dict(app.config.get('SQLALCHEMY_ENGINE_OPTIONS') or {})
        connect_args = dict(engine_opts.get('connect_args') or {})
        connect_args.setdefault('check_same_thread', False)
        connect_args.setdefault('timeout', 30)
        engine_opts['connect_args'] = connect_args
        app.config['SQLALCHEMY_ENGINE_OPTIONS'] = engine_opts

    # Initialize extensions
    db.init_app(app)

    if db_uri.startswith('sqlite') and ':memory:' not in db_uri:
        with app.app_context():
            @event.listens_for(db.engine, 'connect')
            def _configure_sqlite_pragmas(dbapi_conn, _conn_record):
                cursor = dbapi_conn.cursor()
                cursor.execute('PRAGMA journal_mode=WAL')
                cursor.execute('PRAGMA synchronous=NORMAL')
                cursor.execute('PRAGMA busy_timeout=30000')
                cursor.close()

    # Register all modular blueprints (Client, Admin, Staff + APIs)
    register_routes(app)

    # Serve ONE unified frontend build (frontend/dist) + shared system assets
    frontend_dist = SERVER_CONFIG['FRONTEND_DIST']
    static_assets = SERVER_CONFIG['STATIC_ASSETS']
    static_images = SERVER_CONFIG['STATIC_IMAGES']
    system_assets = SERVER_CONFIG['SYSTEM_ASSETS']

    @app.route('/static/<path:filename>', endpoint='static')
    def serve_static(filename):
        return send_from_directory(system_assets, filename)

    def _send_cached(directory, filename, max_age=86400):
        resp = send_from_directory(directory, filename, max_age=max_age)
        resp.cache_control.public = True
        resp.cache_control.max_age = max_age
        return resp

    @app.route('/assets/<path:filename>')
    def serve_assets(filename):
        dist_assets = os.path.join(frontend_dist, 'assets')
        public_assets = os.path.join(BASE_DIR, 'frontend', 'public', 'assets')
        if os.path.isfile(os.path.join(dist_assets, filename)):
            is_hashed_bundle = filename.startswith('index-') or filename.endswith(('.js', '.css', '.mjs'))
            return _send_cached(
                dist_assets,
                filename,
                max_age=31536000 if is_hashed_bundle else 86400,
            )
        if os.path.isfile(os.path.join(public_assets, filename)):
            return _send_cached(public_assets, filename, max_age=86400)
        if os.path.isfile(os.path.join(static_assets, filename)):
            return _send_cached(static_assets, filename, max_age=86400)
        return _send_cached(system_assets, filename, max_age=86400)

    @app.route('/menu/<path:filename>')
    def serve_menu_images(filename):
        dist_menu = os.path.join(frontend_dist, 'menu')
        if os.path.isfile(os.path.join(dist_menu, filename)):
            return _send_cached(dist_menu, filename, max_age=86400)
        public_menu = os.path.join(BASE_DIR, 'frontend', 'public', 'menu')
        return _send_cached(public_menu, filename, max_age=86400)

    @app.route('/table_list/<path:filename>')
    def serve_table_list_images(filename):
        dist_tables = os.path.join(frontend_dist, 'table_list')
        if os.path.isfile(os.path.join(dist_tables, filename)):
            return _send_cached(dist_tables, filename, max_age=86400)
        public_tables = os.path.join(BASE_DIR, 'frontend', 'public', 'table_list')
        return _send_cached(public_tables, filename, max_age=86400)

    @app.route('/admin/assets/<path:filename>')
    @app.route('/staff/assets/<path:filename>')
    def serve_admin_assets(filename):
        return serve_assets(filename)

    @app.route('/images/<path:filename>')
    def serve_images(filename):
        if os.path.isfile(os.path.join(frontend_dist, 'images', filename)):
            return _send_cached(os.path.join(frontend_dist, 'images'), filename, max_age=86400)
        if os.path.isfile(os.path.join(system_assets, 'images', filename)):
            return _send_cached(os.path.join(system_assets, 'images'), filename, max_age=86400)
        return _send_cached(static_images, filename, max_age=86400)

    @app.route('/favicon.png')
    def serve_favicon():
        if os.path.isfile(os.path.join(frontend_dist, 'favicon.png')):
            return _send_cached(frontend_dist, 'favicon.png', max_age=86400)
        return _send_cached(os.path.join(BASE_DIR, 'frontend', 'public'), 'favicon.png', max_age=86400)

    @app.route('/robots.txt')
    def serve_robots():
        if os.path.isfile(os.path.join(frontend_dist, 'robots.txt')):
            return send_from_directory(frontend_dist, 'robots.txt')
        return send_from_directory(os.path.join(BASE_DIR, 'frontend', 'public'), 'robots.txt')

    @app.route('/QR.jpg')
    def serve_root_qr():
        if os.path.isfile(os.path.join(frontend_dist, 'QR.jpg')):
            return _send_cached(frontend_dist, 'QR.jpg', max_age=86400)
        return _send_cached(os.path.join(BASE_DIR, 'frontend', 'public'), 'QR.jpg', max_age=86400)

    @app.route('/api/auth/logout', methods=['POST'])
    def api_auth_logout():
        session.clear()
        return jsonify({'success': True, 'message': 'Đã đăng xuất thành công.'})

    # Seed & migrate database on startup
    with app.app_context():
        seed_database(app)

    if not app.config.get('TESTING'):
        wh_secret = (
            os.environ.get('PAYMENT_WEBHOOK_SECRET')
            or os.environ.get('SEPAY_WEBHOOK_SECRET')
            or ''
        ).strip()
        if wh_secret:
            masked_wh = f"{wh_secret[:4]}***{wh_secret[-4:]}" if len(wh_secret) > 8 else "***"
            print(f"[Config] PAYMENT_WEBHOOK_SECRET loaded: {masked_wh} (len={len(wh_secret)})")
        else:
            print("[Config] WARNING: PAYMENT_WEBHOOK_SECRET is empty!")

    # Launch APScheduler for 2h Gmail reminder & expired hold cleanup (skip in TESTING)
    if not app.config.get('TESTING') and os.environ.get('FLASK_ENV') != 'testing':
        start_reminder_scheduler(app)

    return app


app = create_app()

if __name__ == '__main__':
    port = SERVER_CONFIG['PORT']
    print("==================================================")
    print(" CƠM NIÊU AN NAM - COMMERCIAL RESERVATION SYSTEM")
    print(f" Server running at: http://127.0.0.1:{port}")
    print(f" Customer Portal:   http://127.0.0.1:{port}/")
    print(f" Staff / Admin:     http://127.0.0.1:{port}/admin/login")
    print("==================================================")
    app.run(host=SERVER_CONFIG['HOST'], port=port, debug=SERVER_CONFIG['DEBUG'])
