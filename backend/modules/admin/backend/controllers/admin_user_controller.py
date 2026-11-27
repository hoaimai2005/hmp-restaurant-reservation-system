"""Admin User Management & RBAC Controller for Cơm Niêu An Nam."""

from flask import request, redirect, url_for, session, flash, jsonify

from backend.modules.admin.backend.services.admin_user_service import AdminUserService


class AdminUserController:
    """Controller handling Web Form and REST API user/RBAC management."""

    @staticmethod
    def _form_user_payload(include_username: bool = False):
        """Extract normalized user fields from multipart/form submission."""
        payload = {
            'full_name': request.form.get('full_name', ''),
            'email': request.form.get('email', ''),
            'phone': request.form.get('phone', ''),
            'role': request.form.get('role', 'STAFF'),
            'is_active': request.form.get('is_active') == '1',
            'password': request.form.get('password', ''),
        }
        if include_username:
            payload['username'] = request.form.get('username', '')
        return payload

    @staticmethod
    def user_add():
        """Create new user account via form."""
        actor = f"Admin {session.get('username', '')}".strip()
        user, message, _ = AdminUserService.create_user(
            AdminUserController._form_user_payload(include_username=True),
            actor_label=actor,
            source='Form',
        )
        flash(message, 'success' if user else 'danger')
        return redirect(url_for('admin.users_list'))

    @staticmethod
    def user_edit(user_id):
        """Edit user account via form."""
        actor = f"Admin {session.get('username', '')}".strip()
        user, warnings, err, _ = AdminUserService.update_user(
            user_id,
            AdminUserController._form_user_payload(),
            current_uid=session.get('user_id'),
            actor_label=actor,
            source='Form',
        )
        for warning in warnings:
            flash(warning, 'warning')
        if err:
            flash(err, 'danger')
        elif user:
            flash(f"Đã cập nhật thông tin tài khoản '{user.username}' thành công!", 'success')
        return redirect(url_for('admin.users_list'))

    @staticmethod
    def user_delete(user_id):
        """Delete user account via form."""
        actor = f"Admin {session.get('username', '')}".strip()
        username, err, _ = AdminUserService.delete_user(
            user_id,
            current_uid=session.get('user_id'),
            actor_label=actor,
            source='Form',
        )
        if err:
            flash(err, 'danger')
        else:
            flash(f"Đã xóa vĩnh viễn tài khoản '{username}' khỏi hệ thống!", 'success')
        return redirect(url_for('admin.users_list'))

    @staticmethod
    def api_users():
        """User management JSON API."""
        if request.method == 'GET':
            users = AdminUserService.list_users()
            return jsonify({'success': True, 'users': users, 'count': len(users)})

        user, message, status = AdminUserService.create_user(
            request.get_json() or {},
            actor_label='Admin',
            source='API',
        )
        if not user:
            return jsonify({'success': False, 'message': message}), status
        return jsonify({'success': True, 'message': message, 'user': user.to_dict()}), status

    @staticmethod
    def api_user_detail(user_id):
        """Single user JSON API operations."""
        if request.method == 'GET':
            user = AdminUserService.get_user(user_id)
            if not user:
                return jsonify({'success': False, 'message': 'Không tìm thấy người dùng!'}), 404
            return jsonify({'success': True, 'user': user.to_dict()})

        if request.method == 'DELETE':
            username, err, status = AdminUserService.delete_user(
                user_id,
                current_uid=session.get('user_id'),
                actor_label='Admin',
                source='API',
            )
            if err:
                return jsonify({'success': False, 'message': err}), status
            return jsonify({'success': True, 'message': f"Đã xóa tài khoản '{username}' thành công!"})

        user, _, err, status = AdminUserService.update_user(
            user_id,
            request.get_json() or {},
            current_uid=session.get('user_id'),
            actor_label='Admin',
            source='API',
        )
        if err:
            return jsonify({'success': False, 'message': err}), status
        return jsonify({
            'success': True,
            'message': f"Đã cập nhật thông tin tài khoản '{user.username}' thành công!",
            'user': user.to_dict(),
        })

