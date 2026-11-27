"""Admin User & RBAC Management Service for Cơm Niêu An Nam."""

from backend.database.connection import db
from backend.system.models import SystemLog, User


class AdminUserService:
    """Service encapsulating Admin & Staff account CRUD and RBAC safety guards."""

    @staticmethod
    def list_users():
        """Return all system accounts ordered by role and ID."""
        users = User.query.order_by(User.role.asc(), User.id.asc()).all()
        return [u.to_dict() for u in users]

    @staticmethod
    def get_user(user_id: int):
        """Fetch a single User by primary key."""
        return db.session.get(User, user_id)

    @staticmethod
    def create_user(data: dict, actor_label: str = "Admin", source: str = "API"):
        """Validate uniqueness, hash password, create user, and record audit log."""
        username = (data.get('username') or '').strip()
        full_name = (data.get('full_name') or '').strip()
        password = (data.get('password') or '').strip()
        email = (data.get('email') or '').strip() or None
        phone = (data.get('phone') or '').strip()
        role = (data.get('role') or 'STAFF').strip().upper()
        is_active = bool(data.get('is_active', True))

        if not username or not full_name or not password:
            return None, 'Vui lòng điền đủ Tên đăng nhập, Họ tên và Mật khẩu!', 400

        if User.query.filter_by(username=username).first():
            return None, f"Tên đăng nhập '{username}' đã tồn tại!", 400

        if email and User.query.filter_by(email=email).first():
            return None, f"Email '{email}' đã được sử dụng!", 400

        normalized_role = role if role in ('ADMIN', 'STAFF') else 'STAFF'
        new_user = User(
            username=username,
            full_name=full_name,
            email=email,
            phone=phone,
            role=normalized_role,
            is_active=is_active,
        )
        new_user.set_password(password)
        db.session.add(new_user)
        db.session.add(SystemLog(
            action="USER_CREATED",
            details=f"{actor_label} đã tạo tài khoản mới: {username} (Vai trò: {normalized_role}) qua {source}.",
        ))
        db.session.commit()
        return new_user, f"Đã tạo tài khoản '{username}' thành công!", 201

    @staticmethod
    def update_user(user_id: int, data: dict, current_uid=None, actor_label: str = "Admin", source: str = "API"):
        """Update account details while preventing self-lockout or removing last active admin."""
        user = db.session.get(User, user_id)
        if not user:
            return None, [], 'Không tìm thấy người dùng!', 404

        full_name = (data.get('full_name') or '').strip()
        email = (data.get('email') or '').strip() or None
        phone = (data.get('phone') or '').strip()
        role = (data.get('role') or user.role).strip().upper()
        is_active = bool(data.get('is_active', user.is_active))
        password = (data.get('password') or '').strip()

        warnings = []
        if current_uid and user.id == current_uid:
            if not is_active:
                warnings.append("Bạn không thể tự vô hiệu hóa tài khoản đang đăng nhập của chính mình!")
                is_active = True
            if role != 'ADMIN':
                admin_count = User.query.filter_by(role='ADMIN', is_active=True).count()
                if admin_count <= 1:
                    warnings.append("Bạn là Quản trị viên duy nhất của hệ thống, không thể hạ quyền của chính mình!")
                    role = 'ADMIN'

        if email and email != user.email:
            exist_email = User.query.filter(User.email == email, User.id != user.id).first()
            if exist_email:
                return None, warnings, f"Email '{email}' đã được sử dụng!", 400

        if full_name:
            user.full_name = full_name
        user.email = email
        user.phone = phone
        user.role = role if role in ('ADMIN', 'STAFF') else user.role
        user.is_active = is_active

        if password:
            user.set_password(password)

        db.session.add(SystemLog(
            action="USER_UPDATED",
            details=f"{actor_label} đã cập nhật tài khoản #{user.id} ({user.username}) qua {source}.",
        ))
        db.session.commit()
        return user, warnings, None, 200

    @staticmethod
    def delete_user(user_id: int, current_uid=None, actor_label: str = "Admin", source: str = "API"):
        """Delete user account if not current self and not last active admin."""
        user = db.session.get(User, user_id)
        if not user:
            return None, 'Không tìm thấy người dùng!', 404

        if current_uid and user.id == current_uid:
            return None, 'Không thể xóa tài khoản bạn đang đăng nhập!', 400

        if user.role == 'ADMIN':
            admin_count = User.query.filter_by(role='ADMIN', is_active=True).count()
            if admin_count <= 1:
                return None, 'Không thể xóa Quản trị viên duy nhất còn lại!', 400

        username = user.username
        db.session.delete(user)
        db.session.add(SystemLog(
            action="USER_DELETED",
            details=f"{actor_label} đã xóa tài khoản #{user_id} ({username}) qua {source}.",
        ))
        db.session.commit()
        return username, None, 200

