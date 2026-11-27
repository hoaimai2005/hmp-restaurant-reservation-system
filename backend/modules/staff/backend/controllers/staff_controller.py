"""Staff Controller & API Controller for Cơm Niêu An Nam."""

from flask import request, redirect, url_for, flash, session, jsonify

from backend.core.config.server_config import serve_spa_index
from backend.system.config.system_constants import ALL_TABLE_STATUSES
from backend.system.middleware.hold_middleware import release_expired_holds
from backend.system.utils.time_utils import vn_today_str
from backend.modules.admin.backend.services.admin_menu_service import AdminMenuService
from backend.modules.staff.backend.services.kitchen_service import KitchenStaffService


class StaffController:
    """HTTP Controller handling Staff Web SPA, form actions, and Staff REST APIs."""

    @staticmethod
    def _serve_spa():
        """Serve the unified Vite + React SPA entrypoint."""
        return serve_spa_index()

    # ==========================================================
    # STAFF WEB SPA & FORM-COMPATIBLE ACTION ROUTES (/staff/*)
    # ==========================================================

    @staticmethod
    def live_floor_map(subpath=None):
        """Serve unified React SPA for Staff Floor Map / Preorders."""
        release_expired_holds()
        return StaffController._serve_spa()

    @staticmethod
    def preorders_dashboard():
        """Serve unified React SPA for Kitchen Pre-order Sheet."""
        release_expired_holds()
        return StaffController._serve_spa()

    @staticmethod
    def booking_checkin(booking_id):
        """Staff form action: Guest check-in."""
        staff_name = session.get('full_name', 'Staff')
        booking = KitchenStaffService.checkin_booking(booking_id, staff_name)
        flash(f'Đã check-in thành công cho khách {booking.customer_name}!', 'success')
        return redirect(request.referrer or url_for('admin.bookings_list'))

    @staticmethod
    def booking_complete(booking_id):
        """Staff form action: Complete meal."""
        staff_name = session.get('full_name', 'Staff')
        booking = KitchenStaffService.complete_booking(booking_id, staff_name)
        flash(f'Đã hoàn tất đơn đặt bàn #{booking.booking_code}. Bàn đã được giải phóng!', 'success')
        return redirect(request.referrer or url_for('admin.bookings_list'))

    @staticmethod
    def booking_cancel(booking_id):
        """Staff form action: Cancel booking."""
        staff_name = session.get('full_name', 'Staff')
        booking = KitchenStaffService.cancel_booking(booking_id, staff_name)
        flash(f'Đã hủy đơn đặt bàn #{booking.booking_code}!', 'warning')
        return redirect(request.referrer or url_for('admin.bookings_list'))

    @staticmethod
    def booking_confirm_deposit(booking_id):
        """Staff form action: Confirm deposit manually."""
        staff_name = session.get('full_name', 'Staff')
        booking = KitchenStaffService.confirm_deposit(booking_id, staff_name)
        flash(f'Đã xác nhận tiền cọc cho đơn #{booking.booking_code} thành công!', 'success')
        return redirect(request.referrer or url_for('admin.bookings_list'))

    # ==========================================================
    # STAFF REST API ROUTES (/api/staff/*)
    # ==========================================================

    @staticmethod
    def api_tables():
        """List all restaurant tables with active booking details and summary counts."""
        enriched_tables, summary = KitchenStaffService.list_tables_with_bookings()
        return jsonify({'success': True, 'tables': enriched_tables, 'summary': summary})

    @staticmethod
    def api_update_table_status(table_id):
        """API action to update table state."""
        data = request.get_json() or {}
        new_status = (data.get('status') or '').strip().upper()
        if new_status not in ALL_TABLE_STATUSES:
            return jsonify({'success': False, 'message': 'Trạng thái bàn không hợp lệ!'}), 400
        staff_name = session.get('full_name', 'Staff')
        table, err = KitchenStaffService.update_table_status(table_id, new_status, staff_name)
        if err:
            return jsonify({'success': False, 'message': err}), 404
        return jsonify({'success': True, 'table': table.to_dict()})

    @staticmethod
    def api_bookings():
        """List bookings for staff floor & check-in operations."""
        bookings = KitchenStaffService.list_bookings()
        return jsonify({'success': True, 'bookings': bookings})

    @staticmethod
    def api_preorders():
        """Return kitchen pre-order dish summary for date and slot."""
        target_date = (request.args.get('date') or vn_today_str()).strip()
        slot = request.args.get('slot', '').strip()
        dishes, count = KitchenStaffService.get_preorders_summary(target_date, slot)
        return jsonify({
            'success': True,
            'date': target_date,
            'slot': slot,
            'booking_count': count,
            'dishes': dishes,
        })

    @staticmethod
    def api_booking_checkin(booking_id):
        staff_name = session.get('full_name', 'Staff')
        booking = KitchenStaffService.checkin_booking(booking_id, staff_name)
        return jsonify({'success': True, 'booking': booking.to_dict()})

    @staticmethod
    def api_booking_complete(booking_id):
        staff_name = session.get('full_name', 'Staff')
        booking = KitchenStaffService.complete_booking(booking_id, staff_name)
        return jsonify({'success': True, 'booking': booking.to_dict()})

    @staticmethod
    def api_booking_cancel(booking_id):
        staff_name = session.get('full_name', 'Staff')
        booking = KitchenStaffService.cancel_booking(booking_id, staff_name)
        return jsonify({'success': True, 'booking': booking.to_dict()})

    @staticmethod
    def api_booking_confirm_deposit(booking_id):
        staff_name = session.get('full_name', 'Staff')
        booking = KitchenStaffService.confirm_deposit(booking_id, staff_name)
        return jsonify({'success': True, 'booking': booking.to_dict()})

    @staticmethod
    def api_booking_remind(booking_id):
        """Send manual reminder email with optional note for a booking."""
        data = request.get_json(silent=True) or {}
        staff_name = session.get('full_name', 'Staff')
        booking, reminded_at, err, status = KitchenStaffService.send_reminder_email(
            booking_id,
            staff_name=staff_name,
            custom_note=data.get('note'),
        )
        if err:
            return jsonify({'success': False, 'message': err}), status
        return jsonify({
            'success': True,
            'message': f'Đã gửi email nhắc lịch hẹn cho đơn #{booking.booking_code}!',
            'reminded_at': reminded_at,
            'booking': booking.to_dict(),
        })

    @staticmethod
    def api_menu():
        """Read-only menu catalog view for Staff operations."""
        menu, categories = AdminMenuService.list_menu()
        return jsonify({'success': True, 'menu': menu, 'categories': categories})
