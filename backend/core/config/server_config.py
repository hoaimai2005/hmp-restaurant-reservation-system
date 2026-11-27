"""Server Runtime Configuration."""

import os
from flask import make_response, send_from_directory

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))

SERVER_CONFIG = {
    'PORT': int(os.environ.get('PORT', 5000)),
    'HOST': os.environ.get('HOST', '0.0.0.0'),
    'DEBUG': os.environ.get('FLASK_DEBUG', 'True').lower() in ['true', '1', 'yes'],
    'SECRET_KEY': os.environ.get('SECRET_KEY', 'annam-secret-key-2026-production'),
    'FRONTEND_DIST': os.path.join(BASE_DIR, 'frontend', 'dist'),
    'STATIC_ASSETS': os.path.join(BASE_DIR, 'backend', 'system', 'ui', 'assets', 'assets'),
    'STATIC_IMAGES': os.path.join(BASE_DIR, 'backend', 'system', 'ui', 'assets', 'images'),
    'SYSTEM_ASSETS': os.path.join(BASE_DIR, 'backend', 'system', 'ui', 'assets'),
}


def serve_spa_index():
    """Serve unified SPA index.html with no-store headers so hashed Vite bundles stay fresh."""
    resp = make_response(send_from_directory(SERVER_CONFIG['FRONTEND_DIST'], 'index.html'))
    resp.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    resp.headers['Pragma'] = 'no-cache'
    resp.headers['Expires'] = '0'
    return resp

