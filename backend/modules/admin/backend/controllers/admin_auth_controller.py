"""Admin Authentication & SPA Shell Controller for Cơm Niêu An Nam."""

from flask import request, redirect, url_for, session, flash, jsonify

from backend.core.config.server_config import serve_spa_index
from backend.system.middleware.hold_middleware import release_expired_holds
from backend.modules.admin.backend.services.admin_auth_service import AdminAuthService


class AdminAuthController:
    """Controller handling Admin/Staff portal login, logout, and SPA entrypoint."""

    @staticmethod
    def _serve_spa():
        """Serve the unified Vite + React SPA entrypoint."""
        return serve_spa_index()

    @staticmethod
    def _bind_session(user):
        """Persist authenticated user profile into Flask session."""
        session['user_id'] = user.id
        session['username'] = user.username
        session['full_name'] = user.full_name
        session['role'] = user.role

    @staticmethod
    def login():
        """GET serves unified React SPA; POST authenticates portal session."""
        if request.method == 'POST':
            is_json = request.is_json
            data = (request.get_json() or {}) if is_json else request.form
            user = AdminAuthService.authenticate(
                data.get('username', ''),
                data.get('password', ''),
                log_portal_login=False,
            )
            if user:
                AdminAuthController._bind_session(user)
                role_upper = str(user.role or '').upper()
                redirect_to = url_for('staff.floor_map') if role_upper == 'STAFF' else url_for('admin.bookings_list')
                if is_json:
                    return jsonify({'success': True, 'user': user.to_dict(), 'redirect_to': redirect_to})
                flash(f'Chào mừng {user.full_name} ({user.role}) đã đăng nhập thành công!', 'success')
                candidate_next = (request.args.get('next') or '').strip()
                if role_upper == 'ADMIN' and candidate_next.startswith('/admin') and not candidate_next.startswith('/admin/login'):
                    next_url = candidate_next
                elif role_upper == 'STAFF' and candidate_next.startswith('/staff'):
                    next_url = candidate_next
                else:
                    next_url = redirect_to
                return redirect(next_url)

            msg = 'Tên đăng nhập hoặc mật khẩu không chính xác!'
            if is_json:
                return jsonify({'success': False, 'message': msg}), 401
            flash(msg, 'danger')

        return AdminAuthController._serve_spa()

    @staticmethod
    def logout():
        """Clear session and redirect to login portal."""
        session.clear()
        flash('Đã đăng xuất khỏi hệ thống an toàn.', 'info')
        return redirect(url_for('admin.login'))

    @staticmethod
    def admin_spa(subpath=None):
        """Serve unified React SPA for Admin/Staff routes."""
        release_expired_holds()
        return AdminAuthController._serve_spa()

    @staticmethod
    def api_me():
        """Return currently authenticated Admin/Staff session info."""
        user = AdminAuthService.get_active_user(session.get('user_id'))
        if not user:
            if session.get('user_id'):
                session.clear()
            return jsonify({'authenticated': False, 'user': None})
        return jsonify({'authenticated': True, 'user': user.to_dict()})

    @staticmethod
    def api_login():
        """JSON authentication endpoint for Admin & Staff SPA."""
        data = request.get_json() or {}
        user = AdminAuthService.authenticate(
            data.get('username', ''),
            data.get('password', ''),
            log_portal_login=True,
        )
        if not user:
            return jsonify({
                'success': False,
                'message': 'Tên đăng nhập hoặc mật khẩu không chính xác!',
            }), 401

        AdminAuthController._bind_session(user)
        role_upper = str(user.role or '').upper()
        redirect_to = '/staff/floor-map' if role_upper == 'STAFF' else '/admin/bookings'
        return jsonify({
            'success': True,
            'message': f'Chào mừng {user.full_name} ({user.role})!',
            'user': user.to_dict(),
            'redirect_to': redirect_to,
        })

    @staticmethod
    def api_logout():
        """Clear Admin/Staff session."""
        session.clear()
        return jsonify({'success': True, 'message': 'Đã đăng xuất thành công.'})

