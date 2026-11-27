"""Admin Operations Controller (Bookings, Tables, Menu, Analytics, Audit Logs)."""

from flask import request, redirect, url_for, session, flash, jsonify

from backend.modules.admin.backend.services.admin_service import AdminService
from backend.modules.admin.backend.services.admin_booking_service import AdminBookingService
from backend.modules.admin.backend.services.admin_menu_service import AdminMenuService
from backend.modules.staff.backend.services.kitchen_service import KitchenStaffService


class AdminOpsController:
    """Controller delegating Admin operational HTTP requests to domain services."""

    # ---- Legacy Form Actions (/admin/*) ----

    @staticmethod
    def menu_toggle(item_id):
        """Toggle dish availability."""
        item = AdminService.toggle_menu_availability(item_id)
        return jsonify({'success': True, 'is_available': item.is_available, 'name': item.name})

    @staticmethod
    def menu_edit(item_id):
        """Edit dish details via form."""
        item, err, status = AdminMenuService.update_item(item_id, request.form.to_dict())
        if err:
            flash(err, 'danger')
            return redirect(url_for('admin.menu_management')), status
        flash(f"Đã cập nhật thông tin món '{item.name}' thành công!", 'success')
        return redirect(url_for('admin.menu_management'))

    @staticmethod
    def menu_add():
        """Add new menu item via form."""
        item, err = AdminMenuService.create_item(
            name=request.form.get('name', ''),
            category=request.form.get('category', 'Món mặn'),
            price=float(request.form.get('price', 0) or 0),
            description=request.form.get('description', ''),
            image_url=request.form.get('image_url', ''),
            is_available=True,
        )
        if err:
            flash('Vui lòng nhập đầy đủ tên và giá món ăn hợp lệ!', 'danger')
        else:
            flash(f"Đã thêm món mới '{item.name}' vào thực đơn!", 'success')
        return redirect(url_for('admin.menu_management'))

    # ---- REST API Endpoints (/api/admin/*) ----

    @staticmethod
    def api_bookings():
        """GET filtered bookings or POST walk-in/admin booking."""
        if request.method == 'POST':
            data = request.get_json(silent=True) or {}
            staff_name = session.get('full_name', 'Admin')
            booking, err, status = AdminBookingService.create_admin_booking(data, staff_name)
            if err:
                return jsonify({'success': False, 'message': err}), status
            return jsonify({'success': True, 'booking': booking, 'message': 'Tạo đơn đặt bàn thành công!'}), 201

        bookings, kpi = AdminBookingService.list_bookings(
            date_filter=request.args.get('date', '').strip(),
            slot_filter=request.args.get('slot', '').strip(),
            status_filter=request.args.get('status', '').strip(),
            search_query=request.args.get('q', '').strip(),
        )
        return jsonify({'success': True, 'bookings': bookings, 'kpi': kpi})

    @staticmethod
    def api_booking_detail(id_or_code):
        """GET single booking details or PUT updates."""
        if request.method in ('PUT', 'PATCH'):
            data = request.get_json(silent=True) or {}
            staff_name = session.get('full_name', 'Admin')
            booking, err, status = AdminBookingService.update_booking_details(id_or_code, data, staff_name)
            if err:
                return jsonify({'success': False, 'message': err}), status
            return jsonify({'success': True, 'booking': booking, 'message': 'Đã cập nhật thông tin đơn đặt bàn!'})

        data, err, status = AdminBookingService.get_booking_detail(id_or_code)
        if err:
            return jsonify({'success': False, 'message': err}), status
        return jsonify({'success': True, 'booking': data})

    @staticmethod
    def api_update_booking_status(id_or_code):
        """Update booking service outcome / status by booking ID or booking code."""
        data = request.get_json() or {}
        staff_name = session.get('full_name', 'Admin')
        booking, err, status = AdminBookingService.update_status(
            id_or_code,
            data.get('status', ''),
            staff_name,
        )
        if err:
            return jsonify({'success': False, 'message': err}), status
        return jsonify({
            'success': True,
            'message': f'Đã cập nhật đơn #{booking.booking_code} thành công!',
            'booking': booking.to_dict(),
        })

    @staticmethod
    def api_booking_checkin(booking_id):
        staff_name = session.get('full_name', 'Admin')
        booking = KitchenStaffService.checkin_booking(booking_id, staff_name)
        return jsonify({'success': True, 'booking': booking.to_dict()})

    @staticmethod
    def api_booking_complete(booking_id):
        staff_name = session.get('full_name', 'Admin')
        booking = KitchenStaffService.complete_booking(booking_id, staff_name)
        return jsonify({'success': True, 'booking': booking.to_dict()})

    @staticmethod
    def api_booking_cancel(booking_id):
        staff_name = session.get('full_name', 'Admin')
        booking = KitchenStaffService.cancel_booking(booking_id, staff_name)
        return jsonify({'success': True, 'booking': booking.to_dict()})

    @staticmethod
    def api_booking_confirm_deposit(booking_id):
        staff_name = session.get('full_name', 'Admin')
        booking = KitchenStaffService.confirm_deposit(booking_id, staff_name)
        return jsonify({'success': True, 'booking': booking.to_dict()})

    @staticmethod
    def api_booking_remind(booking_id):
        data = request.get_json(silent=True) or {}
        staff_name = session.get('full_name', 'Admin')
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
    def api_tables():
        """GET tables with optional date/slot filter or POST create new table."""
        if request.method == 'POST':
            data = request.get_json(silent=True) or {}
            staff_name = session.get('full_name', 'Admin')
            table, err, status = AdminBookingService.create_table(data, staff_name)
            if err:
                return jsonify({'success': False, 'message': err}), status
            return jsonify({'success': True, 'table': table, 'message': 'Đã thêm bàn mới!'}), 201

        payload = AdminBookingService.get_tables_floor_payload(
            date_filter=request.args.get('date', '').strip(),
            slot_filter=request.args.get('slot', '').strip(),
        )
        return jsonify({
            'success': True,
            'tables': payload['tables'],
            'total': len(payload['tables']),
            'summary': payload['summary'],
            'meta': payload['meta'],
        })

    @staticmethod
    def api_table_detail(table_id):
        """Update or delete a table."""
        staff_name = session.get('full_name', 'Admin')
        if request.method == 'DELETE':
            ok, msg, status = AdminBookingService.delete_table(table_id, staff_name)
            return jsonify({'success': ok, 'message': msg}), status
        data = request.get_json(silent=True) or {}
        table, err, status = AdminBookingService.update_table(table_id, data, staff_name)
        if err:
            return jsonify({'success': False, 'message': err}), status
        return jsonify({'success': True, 'table': table, 'message': 'Đã cập nhật thông tin bàn!'})

    @staticmethod
    def api_table_status(table_id):
        """Update table status quickly."""
        data = request.get_json(silent=True) or {}
        staff_name = session.get('full_name', 'Admin')
        table, err, status = AdminBookingService.update_table(table_id, {'status': data.get('status', '')}, staff_name)
        if err:
            return jsonify({'success': False, 'message': err}), status
        return jsonify({'success': True, 'table': table, 'message': 'Đã cập nhật trạng thái bàn!'})

    @staticmethod
    def api_menu():
        """GET all menu items or POST a new dish."""
        if request.method == 'GET':
            menu, categories = AdminMenuService.list_menu()
            return jsonify({'success': True, 'menu': menu, 'categories': categories})

        data = request.get_json() or {}
        item, err = AdminMenuService.create_item(
            name=data.get('name', ''),
            category=data.get('category', 'Món mặn'),
            price=float(data.get('price') or 0),
            description=data.get('description', ''),
            image_url=data.get('image_url', ''),
            is_available=bool(data.get('is_available', True)),
        )
        if err:
            return jsonify({'success': False, 'message': err}), 400
        return jsonify({'success': True, 'item': item.to_dict()}), 201

    @staticmethod
    def api_menu_item(item_id):
        """Update or delete a menu item."""
        if request.method == 'DELETE':
            ok, msg, status = AdminMenuService.delete_item(item_id)
            return jsonify({'success': ok, 'message': msg}), status

        item, err, status = AdminMenuService.update_item(item_id, request.get_json() or {})
        if err:
            return jsonify({'success': False, 'message': err}), status
        return jsonify({'success': True, 'item': item.to_dict()})

    @staticmethod
    def api_menu_toggle(item_id):
        """Toggle dish availability via JSON API."""
        item = AdminService.toggle_menu_availability(item_id)
        return jsonify({'success': True, 'is_available': item.is_available, 'item': item.to_dict()})

    @staticmethod
    def api_statistics():
        """Return JSON-serializable executive KPI statistics."""
        period = request.args.get('period', '30d').strip()
        return jsonify({'success': True, 'statistics': AdminService.get_serialized_statistics(period)})

    @staticmethod
    def api_logs():
        """Return system audit logs (Admin only)."""
        return jsonify({'success': True, 'logs': AdminService.list_audit_logs()})

    @staticmethod
    def api_contacts():
        """Return submitted customer contact inquiries."""
        return jsonify({'success': True, 'contacts': AdminService.list_contacts()})

    @staticmethod
    def api_contact_status(contact_id):
        """Update contact inquiry workflow status."""
        data = request.get_json(silent=True) or {}
        contact, err, status = AdminService.update_contact_status(contact_id, data.get('status', ''))
        if err:
            return jsonify({'success': False, 'message': err}), status
        return jsonify({'success': True, 'contact': contact})

