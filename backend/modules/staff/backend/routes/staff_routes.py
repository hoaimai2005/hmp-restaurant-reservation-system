"""Staff & Kitchen Web SPA + REST API Routes for Cơm Niêu An Nam."""

from flask import Blueprint
from backend.system.middleware.auth_middleware import login_required
from backend.modules.staff.backend.controllers.staff_controller import StaffController

staff_bp = Blueprint('staff', __name__, url_prefix='/staff')
staff_api_bp = Blueprint('staff_api', __name__, url_prefix='/api/staff')

# Staff Web SPA Pages (-> frontend/dist/index.html)
staff_bp.add_url_rule('', 'staff_root', StaffController.live_floor_map)
staff_bp.add_url_rule('/', 'staff_index', StaffController.live_floor_map)
staff_bp.add_url_rule('/floor-map', 'floor_map', login_required()(StaffController.live_floor_map))
staff_bp.add_url_rule('/preorders', 'preorders', login_required()(StaffController.preorders_dashboard))
staff_bp.add_url_rule('/<path:subpath>', 'staff_catchall', StaffController.live_floor_map)

# Form-compatible booking POST actions
staff_bp.add_url_rule('/bookings/<int:booking_id>/checkin', 'checkin', login_required()(StaffController.booking_checkin), methods=['POST'])
staff_bp.add_url_rule('/bookings/<int:booking_id>/complete', 'complete', login_required()(StaffController.booking_complete), methods=['POST'])
staff_bp.add_url_rule('/bookings/<int:booking_id>/cancel', 'cancel', login_required()(StaffController.booking_cancel), methods=['POST'])
staff_bp.add_url_rule('/bookings/<int:booking_id>/confirm-deposit', 'confirm_deposit', login_required()(StaffController.booking_confirm_deposit), methods=['POST'])

# Staff REST API (/api/staff/*)
staff_api_bp.add_url_rule('/tables', 'api_tables', login_required()(StaffController.api_tables), methods=['GET'])
staff_api_bp.add_url_rule('/tables/<int:table_id>/status', 'update_table_status', login_required()(StaffController.api_update_table_status), methods=['POST', 'PATCH'])
staff_api_bp.add_url_rule('/bookings', 'api_bookings', login_required()(StaffController.api_bookings), methods=['GET'])
staff_api_bp.add_url_rule('/preorders', 'api_preorders', login_required()(StaffController.api_preorders), methods=['GET'])
staff_api_bp.add_url_rule('/bookings/<int:booking_id>/checkin', 'api_checkin', login_required()(StaffController.api_booking_checkin), methods=['POST'])
staff_api_bp.add_url_rule('/bookings/<int:booking_id>/complete', 'api_complete', login_required()(StaffController.api_booking_complete), methods=['POST'])
staff_api_bp.add_url_rule('/bookings/<int:booking_id>/cancel', 'api_cancel', login_required()(StaffController.api_booking_cancel), methods=['POST'])
staff_api_bp.add_url_rule('/bookings/<int:booking_id>/confirm-deposit', 'api_confirm_deposit', login_required()(StaffController.api_booking_confirm_deposit), methods=['POST'])
staff_api_bp.add_url_rule('/bookings/<int:booking_id>/remind', 'api_remind', login_required()(StaffController.api_booking_remind), methods=['POST'])
staff_api_bp.add_url_rule('/menu', 'api_menu', login_required()(StaffController.api_menu), methods=['GET'])
