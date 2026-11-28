"""Admin Booking & Table Management Service for Cơm Niêu An Nam."""

import uuid
from backend.database.connection import db
from backend.system.models import Booking, Table, MenuItem, BookingItem, SystemLog, PaymentTransaction
from backend.system.config.system_constants import (
    STATUS_HOLDING,
    STATUS_CONFIRMED,
    STATUS_OCCUPIED,
    STATUS_COMPLETED,
    STATUS_CANCELLED,
    PAYMENT_PENDING,
    PAYMENT_PAID,
    TABLE_AVAILABLE,
    TABLE_MAINTENANCE,
    TX_PENDING,
    TX_VERIFIED,
    ALL_TABLE_STATUSES,
)
from backend.system.middleware.hold_middleware import (
    build_table_floor_payload,
    release_expired_holds,
    sync_tables_with_bookings,
)
from backend.system.utils.formatters import calculate_deposit_breakdown
from backend.system.utils.reminder_scheduler import apply_booking_reminder_policy
from backend.system.utils.time_utils import vn_now_naive, vn_today_str
from backend.modules.staff.backend.services.kitchen_service import KitchenStaffService
from backend.modules.client.config.client_config import CLIENT_CONFIG


class AdminBookingService:
    """Service handling admin booking CRUD, status updates, and table CRUD."""

    @staticmethod
    def resolve_booking(id_or_code):
        """Find a Booking by numeric ID or booking_code."""
        raw = str(id_or_code).strip()
        if raw.isdigit():
            booking = db.session.get(Booking, int(raw))
            if booking:
                return booking
        return Booking.query.filter_by(booking_code=raw.upper()).first()

    @staticmethod
    def get_booking_detail(id_or_code):
        """Return detailed booking payload including audit logs and payment transactions."""
        release_expired_holds()
        booking = AdminBookingService.resolve_booking(id_or_code)
        if not booking:
            return None, 'Không tìm thấy đơn đặt bàn!', 404
        data = booking.to_dict()
        logs = SystemLog.query.filter_by(booking_id=booking.id).order_by(SystemLog.timestamp.desc()).all()
        txs = PaymentTransaction.query.filter_by(booking_id=booking.id).order_by(PaymentTransaction.created_at.desc()).all()
        data['audit_logs'] = [l.to_dict() for l in logs]
        data['transactions'] = [t.to_dict() for t in txs]
        return data, None, 200

    @staticmethod
    def list_bookings(date_filter="", slot_filter="", status_filter="", search_query=""):
        """List filtered bookings alongside global KPI counts."""
        release_expired_holds()
        query = Booking.query
        if date_filter:
            query = query.filter(Booking.booking_date == date_filter)
        if slot_filter:
            query = query.filter(Booking.time_slot == slot_filter)
        if status_filter:
            query = query.filter(Booking.booking_status == status_filter)
        if search_query:
            q = f"%{search_query.strip()}%"
            query = query.filter(
                (Booking.booking_code.ilike(q))
                | (Booking.customer_name.ilike(q))
                | (Booking.customer_phone.ilike(q))
            )

        bookings = query.order_by(Booking.created_at.desc()).all()
        kpi = {
            'total': Booking.query.count(),
            'confirmed': Booking.query.filter_by(booking_status=STATUS_CONFIRMED).count(),
            'holding': Booking.query.filter_by(booking_status=STATUS_HOLDING).count(),
            'occupied': Booking.query.filter_by(booking_status=STATUS_OCCUPIED).count(),
            'completed': Booking.query.filter_by(booking_status=STATUS_COMPLETED).count(),
            'cancelled': Booking.query.filter_by(booking_status=STATUS_CANCELLED).count(),
        }
        return [b.to_dict() for b in bookings], kpi

    @staticmethod
    def create_admin_booking(data, staff_name="Admin"):
        """Create a walk-in or phone booking from Admin portal."""
        release_expired_holds()
        customer_name = (data.get('customer_name') or '').strip()
        customer_phone = (data.get('customer_phone') or '').strip()
        customer_email = (data.get('customer_email') or '').strip() or 'walkin@comnieuannam.vn'
        booking_date = (data.get('booking_date') or vn_today_str()).strip()
        time_slot = (data.get('time_slot') or '12:00-14:00').strip()
        notes = (data.get('notes') or '').strip() or None

        try:
            table_id = int(data.get('table_id'))
            party_size = int(data.get('party_size') or 2)
        except (TypeError, ValueError):
            return None, 'Vui lòng chọn bàn và nhập số lượng khách hợp lệ!', 400

        if not customer_name or not customer_phone:
            return None, 'Vui lòng nhập đầy đủ tên khách và số điện thoại!', 400

        table = db.session.get(Table, table_id)
        if not table:
            return None, 'Bàn không tồn tại!', 404
        if table.status == TABLE_MAINTENANCE:
            return None, f'Bàn {table.table_number} hiện đang bảo trì!', 409

        if party_size < 1 or party_size > table.capacity:
            return None, f'Số khách ({party_size}) vượt quá sức chứa tối đa của bàn {table.table_number} ({table.capacity} khách)!', 400

        conflict = Booking.query.filter(
            Booking.table_id == table_id,
            Booking.booking_date == booking_date,
            Booking.time_slot == time_slot,
            Booking.booking_status.in_([STATUS_HOLDING, STATUS_CONFIRMED, STATUS_OCCUPIED]),
        ).first()
        if conflict:
            return None, f'Bàn {table.table_number} đã có lịch trong khung giờ này ({conflict.booking_code})!', 409

        mark_confirmed = str(data.get('booking_status') or STATUS_CONFIRMED).upper() == STATUS_CONFIRMED
        total_menu_amount = 0.0
        items_to_save = []
        for item_data in (data.get('items') or []):
            m_id = item_data.get('menu_item_id')
            qty = int(item_data.get('quantity') or 0)
            if qty > 0:
                menu_item = db.session.get(MenuItem, m_id)
                if menu_item:
                    sub = menu_item.price * qty
                    total_menu_amount += sub
                    items_to_save.append(BookingItem(
                        menu_item_id=menu_item.id,
                        quantity=qty,
                        unit_price=menu_item.price,
                        subtotal=sub,
                    ))

        deposit_breakdown = calculate_deposit_breakdown(total_menu_amount)
        deposit_amount = deposit_breakdown["deposit_amount"]
        booking_code = f"AN{uuid.uuid4().hex[:6].upper()}"
        booking = Booking(
            booking_code=booking_code,
            customer_name=customer_name,
            customer_phone=customer_phone,
            customer_email=customer_email,
            table_id=table.id,
            booking_date=booking_date,
            time_slot=time_slot,
            party_size=party_size,
            total_menu_amount=total_menu_amount,
            deposit_amount=deposit_amount,
            payment_status=PAYMENT_PAID if mark_confirmed else PAYMENT_PENDING,
            booking_status=STATUS_CONFIRMED if mark_confirmed else STATUS_HOLDING,
            notes=notes,
        )
        apply_booking_reminder_policy(booking)
        db.session.add(booking)
        db.session.flush()
        for bi in items_to_save:
            bi.booking_id = booking.id
            db.session.add(bi)

        tx = PaymentTransaction(
            booking_id=booking.id,
            transaction_code=f"ANNAM_{booking_code}",
            provider="ADMIN_DESK",
            amount=deposit_amount,
            paid_amount=deposit_amount if mark_confirmed else 0.0,
            status=TX_VERIFIED if mark_confirmed else TX_PENDING,
            bank_reference=f"ADMIN_{staff_name}" if mark_confirmed else None,
            verified_at=vn_now_naive() if mark_confirmed else None,
        )
        db.session.add(tx)
        db.session.add(SystemLog(
            booking_id=booking.id,
            action="ADMIN_BOOKING_CREATED",
            details=f"{staff_name} tạo đơn đặt bàn trực tiếp #{booking_code} tại bàn {table.table_number}.",
        ))
        db.session.commit()
        sync_tables_with_bookings()
        return booking.to_dict(), None, 201

    @staticmethod
    def update_booking_details(id_or_code, data, staff_name="Admin"):
        """Update editable customer/schedule/notes fields of a booking."""
        booking = AdminBookingService.resolve_booking(id_or_code)
        if not booking:
            return None, 'Không tìm thấy đơn đặt bàn!', 404

        if 'customer_name' in data and (data['customer_name'] or '').strip():
            booking.customer_name = data['customer_name'].strip()
        if 'customer_phone' in data and (data['customer_phone'] or '').strip():
            booking.customer_phone = data['customer_phone'].strip()
        if 'customer_email' in data and (data['customer_email'] or '').strip():
            booking.customer_email = data['customer_email'].strip()
        if 'party_size' in data and data['party_size'] is not None:
            booking.party_size = int(data['party_size'])
        if 'notes' in data:
            booking.notes = (data.get('notes') or '').strip() or None
        schedule_changed = False
        if 'booking_date' in data and data['booking_date']:
            booking.booking_date = data['booking_date'].strip()
            schedule_changed = True
        if 'time_slot' in data and data['time_slot']:
            booking.time_slot = data['time_slot'].strip()
            schedule_changed = True
        if schedule_changed:
            apply_booking_reminder_policy(booking)
        if 'table_id' in data and data['table_id']:
            new_table = db.session.get(Table, int(data['table_id']))
            if not new_table:
                return None, 'Bàn mới không tồn tại!', 404
            booking.table_id = new_table.id

        db.session.add(SystemLog(
            booking_id=booking.id,
            action="BOOKING_UPDATED",
            details=f"{staff_name} cập nhật thông tin đơn #{booking.booking_code}.",
        ))
        db.session.commit()
        return booking.to_dict(), None, 200

    @staticmethod
    def update_status(id_or_code, raw_status: str, staff_name: str):
        """Map UI/API booking status labels to state transitions via KitchenStaffService."""
        booking = AdminBookingService.resolve_booking(id_or_code)
        if not booking:
            return None, 'Không tìm thấy đơn đặt bàn!', 404

        normalized = (raw_status or '').strip()
        upper = normalized.upper()

        if normalized in ('Đã xác nhận',) or upper in (STATUS_CONFIRMED, 'CONFIRM', 'PAID'):
            updated = KitchenStaffService.confirm_deposit(booking.id, staff_name)
        elif normalized in ('Khách đã đến', 'Đang phục vụ') or upper in (STATUS_OCCUPIED, 'CHECKIN'):
            updated = KitchenStaffService.checkin_booking(booking.id, staff_name)
        elif normalized in ('Đã phục vụ', 'Đã hoàn tất') or upper in (STATUS_COMPLETED, 'COMPLETE'):
            updated = KitchenStaffService.complete_booking(booking.id, staff_name)
        elif normalized in ('No-show', 'Đã hủy') or upper in (STATUS_CANCELLED, 'CANCEL', 'NO_SHOW'):
            updated = KitchenStaffService.cancel_booking(booking.id, staff_name)
        else:
            return None, f'Trạng thái không hợp lệ: {normalized}', 400

        return updated, None, 200

    @staticmethod
    def list_tables_with_active_bookings(date_filter="", slot_filter=""):
        """Return restaurant tables enriched with live/slot booking context."""
        payload = build_table_floor_payload(date_filter=date_filter, slot_filter=slot_filter, sync=True)
        return payload["tables"]

    @staticmethod
    def get_tables_floor_payload(date_filter="", slot_filter=""):
        """Return synchronized tables, summary counts, and effective timezone metadata."""
        return build_table_floor_payload(date_filter=date_filter, slot_filter=slot_filter, sync=True)

    @staticmethod
    def create_table(data, staff_name="Admin"):
        """Create a new restaurant table."""
        table_number = (data.get('table_number') or '').strip().upper()
        area = (data.get('area') or data.get('zone') or 'Sân vườn').strip()
        try:
            capacity = int(data.get('capacity') or 4)
        except (TypeError, ValueError):
            return None, 'Sức chứa phải là số nguyên!', 400

        if not table_number or capacity < 1:
            return None, 'Vui lòng nhập mã bàn và sức chứa hợp lệ!', 400

        if Table.query.filter_by(table_number=table_number).first():
            return None, f'Mã bàn {table_number} đã tồn tại!', 409

        table = Table(
            table_number=table_number,
            area=area,
            capacity=capacity,
            status=TABLE_AVAILABLE,
        )
        db.session.add(table)
        db.session.flush()
        db.session.add(SystemLog(
            action="TABLE_CREATED",
            details=f"{staff_name} đã thêm bàn mới {table_number} ({capacity} khách, {area}).",
        ))
        db.session.commit()
        return table.to_dict(), None, 201

    @staticmethod
    def update_table(table_id: int, data, staff_name="Admin"):
        """Update table number, area, capacity, or status."""
        table = db.session.get(Table, table_id)
        if not table:
            return None, 'Không tìm thấy bàn!', 404

        if 'table_number' in data and (data['table_number'] or '').strip():
            new_num = data['table_number'].strip().upper()
            existing = Table.query.filter(Table.table_number == new_num, Table.id != table.id).first()
            if existing:
                return None, f'Mã bàn {new_num} đã được sử dụng!', 409
            table.table_number = new_num
        if 'area' in data and (data['area'] or '').strip():
            table.area = data['area'].strip()
        elif 'zone' in data and (data['zone'] or '').strip():
            table.area = data['zone'].strip()
        if 'capacity' in data and data['capacity'] is not None:
            table.capacity = max(1, int(data['capacity']))
        if 'status' in data and data['status']:
            new_st = data['status'].strip().upper()
            if new_st not in ALL_TABLE_STATUSES:
                return None, f'Trạng thái bàn không hợp lệ: {new_st}', 400
            table.status = new_st

        db.session.add(SystemLog(
            action="TABLE_UPDATED",
            details=f"{staff_name} cập nhật bàn {table.table_number} (trạng thái {table.status}).",
        ))
        db.session.commit()
        return table.to_dict(), None, 200

    @staticmethod
    def delete_table(table_id: int, staff_name="Admin"):
        """Delete a table if it has no active or historical bookings."""
        table = db.session.get(Table, table_id)
        if not table:
            return False, 'Không tìm thấy bàn!', 404
        if table.bookings.count() > 0:
            return False, f'Không thể xóa bàn {table.table_number} vì đã có dữ liệu đơn đặt bàn gắn liền.', 409
        t_num = table.table_number
        db.session.delete(table)
        db.session.add(SystemLog(action="TABLE_DELETED", details=f"{staff_name} đã xóa bàn {t_num}."))
        db.session.commit()
        return True, f'Đã xóa bàn {t_num}.', 200

