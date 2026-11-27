"""Master Routing Hub for Cơm Niêu An Nam Server."""

from flask import Flask

from backend.modules.client.backend.routes.client_routes import client_bp
from backend.modules.client.backend.routes.client_api_routes import client_api_bp, client_legacy_api_bp
from backend.modules.admin.backend.routes.admin_routes import admin_bp, admin_api_bp
from backend.modules.staff.backend.routes.staff_routes import staff_bp, staff_api_bp


def register_routes(app: Flask):
    """Register all modular application blueprints into Flask app."""
    app.register_blueprint(client_bp)
    app.register_blueprint(client_api_bp)
    app.register_blueprint(client_legacy_api_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(admin_api_bp)
    app.register_blueprint(staff_bp)
    app.register_blueprint(staff_api_bp)
