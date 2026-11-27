"""Authentication & RBAC Middleware."""

from functools import wraps
from flask import session, flash, redirect, url_for, request, jsonify

from backend.system.config.system_constants import ROLE_ADMIN


def login_required(role=None):
    """Decorator to require authenticated user session, optionally enforcing role."""
    def decorator(f):
        @wraps(f)
        def decorated_function(*args, **kwargs):
            is_api = request.path.startswith('/api/')
            if 'user_id' not in session:
                if is_api:
                    return jsonify({
                        'success': False,
                        'message': 'Vui lòng đăng nhập để tiếp tục!'
                    }), 401
                flash('Vui lòng đăng nhập để truy cập trang quản trị!', 'warning')
                return redirect(url_for('admin.login', next=request.url))
            if role and session.get('role') != role and session.get('role') != ROLE_ADMIN:
                if is_api:
                    return jsonify({
                        'success': False,
                        'message': 'Bạn không có quyền hạn thực hiện chức năng này!'
                    }), 403
                flash('Bạn không có quyền hạn thực hiện chức năng này!', 'danger')
                return redirect(url_for('admin.bookings_list'))
            return f(*args, **kwargs)
        return decorated_function
    return decorator
