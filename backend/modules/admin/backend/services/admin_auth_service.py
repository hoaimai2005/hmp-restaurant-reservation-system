"""Admin Authentication Service for Cơm Niêu An Nam."""

from backend.database.connection import db
from backend.system.models import SystemLog, User


class AdminAuthService:
    """Service handling portal authentication and session user lookup."""

    @staticmethod
    def authenticate(username: str, password: str, log_portal_login: bool = False):
        """Authenticate active Admin/Staff account by username or email."""
        ident = (username or '').strip()
        secret = (password or '').strip()
        if not ident or not secret:
            return None

        user = User.query.filter(
            (User.username == ident) | (User.email == ident)
        ).first()
        if not user or not user.is_active or not user.check_password(secret):
            return None

        if log_portal_login:
            db.session.add(SystemLog(
                user_id=user.id,
                action="PORTAL_LOGIN",
                details=f"{user.full_name} ({user.role}) đăng nhập cổng quản trị/vận hành.",
            ))
            db.session.commit()

        return user

    @staticmethod
    def get_active_user(user_id):
        """Return active user instance for current session user_id, else None."""
        if not user_id:
            return None
        user = db.session.get(User, user_id)
        if not user or not user.is_active:
            return None
        return user

