"""Client Routes package."""

from backend.modules.client.backend.routes.client_routes import client_bp
from backend.modules.client.backend.routes.client_api_routes import client_api_bp

__all__ = ['client_bp', 'client_api_bp']

