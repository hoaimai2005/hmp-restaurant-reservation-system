"""Admin Web SPA & REST API Routes for Cơm Niêu An Nam."""

from flask import Blueprint
from backend.system.middleware.auth_middleware import login_required
from backend.modules.admin.backend.controllers.admin_controller import AdminController
from backend.modules.staff.backend.controllers.staff_controller import StaffController

admin_bp = Blueprint('admin', __name__, url_prefix='/admin')
admin_api_bp = Blueprint('admin_api', __name__, url_prefix='/api/admin')

# ==========================================================
# ADMIN WEB PORTAL ROUTES (/admin/* -> frontend/dist/index.html)
# ==========================================================

# Authentication
admin_bp.add_url_rule('/login', 'login', AdminController.login, methods=['GET', 'POST'])
admin_bp.add_url_rule('/logout', 'logout', AdminController.logout, methods=['GET', 'POST'])

# Root / SPA entrypoints
admin_bp.add_url_rule('/', 'admin_spa', AdminController.admin_spa)
admin_bp.add_url_rule('', 'admin_root', AdminController.admin_spa)
admin_bp.add_url_rule('/portal', 'admin_portal', AdminController.admin_spa)
admin_bp.add_url_rule('/spa', 'admin_spa_alias', AdminController.admin_spa)

# Staff + Admin protected portal pages
admin_bp.add_url_rule('/bookings', 'bookings_list', login_required()(AdminController.admin_spa))
admin_bp.add_url_rule('/tables', 'tables_view', login_required()(AdminController.admin_spa))
admin_bp.add_url_rule('/floor-map', 'live_floor_map', login_required()(AdminController.admin_spa))
admin_bp.add_url_rule('/preorders', 'preorders_dashboard', login_required()(AdminController.admin_spa))
admin_bp.add_url_rule('/menu', 'menu_management', login_required()(AdminController.admin_spa))
admin_bp.add_url_rule('/statistics', 'statistics', login_required()(AdminController.admin_spa))
admin_bp.add_url_rule('/statistics/export-pdf', 'export_statistics_pdf', login_required()(AdminController.admin_spa))
admin_bp.add_url_rule('/analytics', 'analytics', login_required()(AdminController.admin_spa))

# Admin-only protected portal pages (Staff gets redirected per RBAC)
admin_bp.add_url_rule('/logs', 'system_logs_view', login_required('ADMIN')(AdminController.admin_spa))
admin_bp.add_url_rule('/users', 'users_list', login_required('ADMIN')(AdminController.admin_spa))

# Backward-compatible form POST endpoints
admin_bp.add_url_rule('/bookings/<int:booking_id>/checkin', 'booking_checkin', login_required()(StaffController.booking_checkin), methods=['POST'])
admin_bp.add_url_rule('/bookings/<int:booking_id>/complete', 'booking_complete', login_required()(StaffController.booking_complete), methods=['POST'])
admin_bp.add_url_rule('/bookings/<int:booking_id>/cancel', 'booking_cancel', login_required()(StaffController.booking_cancel), methods=['POST'])
admin_bp.add_url_rule('/bookings/<int:booking_id>/confirm-deposit', 'booking_confirm_deposit', login_required()(StaffController.booking_confirm_deposit), methods=['POST'])

admin_bp.add_url_rule('/menu/<int:item_id>/toggle', 'menu_toggle', login_required('ADMIN')(AdminController.menu_toggle), methods=['POST'])
admin_bp.add_url_rule('/menu/<int:item_id>/edit', 'menu_edit', login_required('ADMIN')(AdminController.menu_edit), methods=['POST'])
admin_bp.add_url_rule('/menu/add', 'menu_add', login_required('ADMIN')(AdminController.menu_add), methods=['POST'])

admin_bp.add_url_rule('/users/add', 'user_add', login_required('ADMIN')(AdminController.user_add), methods=['POST'])
admin_bp.add_url_rule('/users/<int:user_id>/edit', 'user_edit', login_required('ADMIN')(AdminController.user_edit), methods=['POST'])
admin_bp.add_url_rule('/users/<int:user_id>/delete', 'user_delete', login_required('ADMIN')(AdminController.user_delete), methods=['POST'])

# Legacy API compatibility under /admin/api/*
admin_bp.add_url_rule('/api/users', 'api_users', login_required('ADMIN')(AdminController.api_users), methods=['GET', 'POST'])
admin_bp.add_url_rule('/api/users/<int:user_id>', 'api_user_detail', login_required('ADMIN')(AdminController.api_user_detail), methods=['GET', 'PUT', 'DELETE'])

# Catch-all for React sub-routes (e.g. /admin/bookings/detail)
admin_bp.add_url_rule('/<path:subpath>', 'admin_catchall', AdminController.admin_spa)

# ==========================================================
# ADMIN REST API ROUTES (/api/admin/*)
# ==========================================================

admin_api_bp.add_url_rule('/me', 'me', AdminController.api_me, methods=['GET'])
admin_api_bp.add_url_rule('/login', 'login', AdminController.api_login, methods=['POST'])
admin_api_bp.add_url_rule('/logout', 'logout', AdminController.api_logout, methods=['POST'])

admin_api_bp.add_url_rule('/bookings', 'bookings', login_required()(AdminController.api_bookings), methods=['GET', 'POST'])
admin_api_bp.add_url_rule('/bookings/<id_or_code>', 'booking_detail', login_required()(AdminController.api_booking_detail), methods=['GET', 'PUT', 'PATCH'])
admin_api_bp.add_url_rule('/bookings/<id_or_code>/status', 'booking_status', login_required()(AdminController.api_update_booking_status), methods=['POST', 'PATCH'])
admin_api_bp.add_url_rule('/bookings/<int:booking_id>/checkin', 'booking_checkin', login_required()(AdminController.api_booking_checkin), methods=['POST'])
admin_api_bp.add_url_rule('/bookings/<int:booking_id>/complete', 'booking_complete', login_required()(AdminController.api_booking_complete), methods=['POST'])
admin_api_bp.add_url_rule('/bookings/<int:booking_id>/cancel', 'booking_cancel', login_required()(AdminController.api_booking_cancel), methods=['POST'])
admin_api_bp.add_url_rule('/bookings/<int:booking_id>/confirm-deposit', 'booking_confirm_deposit', login_required()(AdminController.api_booking_confirm_deposit), methods=['POST'])
admin_api_bp.add_url_rule('/bookings/<int:booking_id>/remind', 'booking_remind', login_required()(AdminController.api_booking_remind), methods=['POST'])

# Operational table viewing & status update (Staff + Admin), Table CRUD strictly ADMIN-only
admin_api_bp.add_url_rule('/tables', 'tables', login_required()(AdminController.api_tables), methods=['GET'])
admin_api_bp.add_url_rule('/tables', 'tables_create', login_required('ADMIN')(AdminController.api_tables), methods=['POST'])
admin_api_bp.add_url_rule('/tables/<int:table_id>', 'table_detail', login_required('ADMIN')(AdminController.api_table_detail), methods=['PUT', 'DELETE'])
admin_api_bp.add_url_rule('/tables/<int:table_id>/status', 'table_status', login_required()(AdminController.api_table_status), methods=['POST', 'PATCH'])

# Menu catalog: Staff can VIEW (GET), CRUD/toggle strictly ADMIN-only
admin_api_bp.add_url_rule('/menu', 'menu', login_required()(AdminController.api_menu), methods=['GET'])
admin_api_bp.add_url_rule('/menu', 'menu_create', login_required('ADMIN')(AdminController.api_menu), methods=['POST'])
admin_api_bp.add_url_rule('/menu/<int:item_id>', 'menu_item', login_required('ADMIN')(AdminController.api_menu_item), methods=['PUT', 'DELETE'])
admin_api_bp.add_url_rule('/menu/<int:item_id>/toggle', 'menu_toggle', login_required('ADMIN')(AdminController.api_menu_toggle), methods=['POST'])

# Strictly ADMIN-only analytics, contacts, logs, and user management endpoints
admin_api_bp.add_url_rule('/statistics', 'statistics', login_required('ADMIN')(AdminController.api_statistics), methods=['GET'])
admin_api_bp.add_url_rule('/contacts', 'contacts', login_required('ADMIN')(AdminController.api_contacts), methods=['GET'])
admin_api_bp.add_url_rule('/contacts/<int:contact_id>/status', 'contact_status', login_required('ADMIN')(AdminController.api_contact_status), methods=['PATCH', 'POST'])
admin_api_bp.add_url_rule('/logs', 'logs', login_required('ADMIN')(AdminController.api_logs), methods=['GET'])
admin_api_bp.add_url_rule('/users', 'users', login_required('ADMIN')(AdminController.api_users), methods=['GET', 'POST'])
admin_api_bp.add_url_rule('/users/<int:user_id>', 'user_detail', login_required('ADMIN')(AdminController.api_user_detail), methods=['GET', 'PUT', 'DELETE'])
