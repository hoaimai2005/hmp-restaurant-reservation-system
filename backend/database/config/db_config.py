"""Database Configuration settings."""

import os

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))

DEFAULT_DB_PATH = os.path.abspath(
    os.environ.get('DATABASE_PATH') or os.path.join(BASE_DIR, 'restaurant.db')
)


def resolve_database_uri() -> str:
    """Resolve the active SQLAlchemy URI dynamically from environment or project root."""
    env_url = os.environ.get('DATABASE_URL', '').strip()
    if env_url:
        return env_url
    env_path = os.environ.get('DATABASE_PATH', '').strip()
    if env_path:
        return f'sqlite:///{os.path.abspath(env_path)}'
    return f'sqlite:///{DEFAULT_DB_PATH}'


DATABASE_CONFIG = {
    'SQLALCHEMY_DATABASE_URI': resolve_database_uri(),
    'SQLALCHEMY_TRACK_MODIFICATIONS': False,
    'POOL_SIZE': int(os.environ.get('DB_POOL_SIZE', '10')),
    'MAX_OVERFLOW': int(os.environ.get('DB_MAX_OVERFLOW', '20')),
    'POOL_RECYCLE': int(os.environ.get('DB_POOL_RECYCLE', '1800')),
    'POOL_TIMEOUT': int(os.environ.get('DB_POOL_TIMEOUT', '30')),
}

