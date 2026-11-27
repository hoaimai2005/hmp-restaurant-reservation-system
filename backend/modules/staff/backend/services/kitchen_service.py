"""Kitchen & Staff Service for Cơm Niêu An Nam."""

from backend.database.connection import db
from backend.system.models import Table, Booking, SystemLog, PaymentTransaction
from backend.system.config.system_constants import (
    STATUS_HOLDING,
    STATUS_CONFIRMED,
    STATUS_OCCUPIED,
    STATUS_COMPLETED,
    STATUS_CANCELLED,
    PAYMENT_PAID,
    TABLE_AVAILABLE,
    TABLE_OCCUPIED,
    TX_VERIFIED,
)
from backend.system.middleware.hold_middleware import (
    build_table_floor_payload,
    release_expired_holds,
    sync_tables_with_bookings,
)
from backend.system.utils.email_service import email_service
from backend.system.utils.reminder_scheduler import apply_booking_reminder_policy
from backend.system.utils.time_utils import vn_now_naive


class KitchenStaffService:
    @staticmethod
    def list_tables_with_bookings():
        """Return restaurant tables with live active booking details and status summary counts."""
        payload = build_table_floor_payload(sync=True)
        enriched_tables = payload['tables']
        raw_sum = payload['summary']
        summary = {
            'total': raw_sum['total'],
            'available': raw_sum['available'],
            'occupied': raw_sum['occupied'],
            'reserved': raw_sum['reserved'] + raw_sum['holding'],
            'maintenance': raw_sum['maintenance'],
            'completed': 0,
        }
        return enriched_tables, summary

    @staticmethod
    def list_bookings():
        """List all bookings newest-first for staff floor & check-in operations."""
        release_expired_holds()
        bookings = Booking.query.order_by(Booking.created_at.desc()).all()
        return [b.to_dict() for b in bookings]

    @staticmethod
    def get_preorders_summary(target_date, slot=""):
        """Aggregate kitchen order items for specific date & slot."""
        release_expired_holds()
        query = Booking.query.filter(
            Booking.booking_status.in_([STATUS_CONFIRMED, STATUS_OCCUPIED]),
            Booking.booking_date == target_date
        )
        if slot:
            query = query.filter(Booking.time_slot == slot)

        bookings = query.all()
        aggregated = {}

        for b in bookings:
            for item in b.items:
                dish_name = item.menu_item.name if item.menu_item else "Món không xác định"
                dish_cat = item.menu_item.category if item.menu_item else "Khác"
                if dish_name not in aggregated:
                    aggregated[dish_name] = {
                        'name': dish_name,
                        'category': dish_cat,
                        'image_url': item.menu_item.image_url if item.menu_item else '',
                        'total_quantity': 0,
                        'orders': []
                    }
                aggregated[dish_name]['total_quantity'] += item.quantity
                aggregated[dish_name]['orders'].append({
                    'booking_code': b.booking_code,
                    'table_number': b.table.table_number if b.table else 'N/A',
                    'customer_name': b.customer_name,
                    'time_slot': b.time_slot,
                    'quantity': item.quantity,
                    'booking_status': b.booking_status
                })

        return list(aggregated.values()), len(bookings)

    @staticmethod
    def checkin_booking(booking_id, staff_name="Staff"):
        """Staff action: Guest arrived -> Check-in -> OCCUPIED."""
        booking = db.get_or_404(Booking, booking_id)
        booking.booking_status = STATUS_OCCUPIED
        if booking.table:
            booking.table.status = TABLE_OCCUPIED

        db.session.add(SystemLog(
            booking_id=booking.id,
            action="GUEST_CHECKIN",
            details=f"Nhân viên {staff_name} check-in khách {booking.customer_name} vào bàn {booking.table.table_number if booking.table else ''}."
        ))
        db.session.commit()
        return booking

    @staticmethod
    def complete_booking(booking_id, staff_name="Staff"):
        """Staff action: Guest finished dining -> COMPLETED -> Table AVAILABLE."""
        booking = db.get_or_404(Booking, booking_id)
        booking.booking_status = STATUS_COMPLETED
        if booking.table:
            booking.table.status = TABLE_AVAILABLE

        db.session.add(SystemLog(
            booking_id=booking.id,
            action="BOOKING_COMPLETED",
            details=f"Bàn {booking.table.table_number if booking.table else ''} đã thanh toán & dọn dẹp xong bởi {staff_name}. Bàn chuyển về trạng thái Trống."
        ))
        db.session.commit()
        return booking

    @staticmethod
    def cancel_booking(booking_id, staff_name="Staff"):
        """Staff action: Cancel booking and release table."""
        booking = db.get_or_404(Booking, booking_id)
        booking.booking_status = STATUS_CANCELLED
        if booking.table:
            booking.table.status = TABLE_AVAILABLE

        db.session.add(SystemLog(
            booking_id=booking.id,
            action="BOOKING_CANCELLED",
            details=f"Hủy đơn #{booking.booking_code} bởi nhân viên {staff_name}."
        ))
        db.session.commit()
        return booking

    @staticmethod
    def confirm_deposit(booking_id, staff_name="Staff"):
        """Staff action: Manually confirm guest deposit after bank receipt check."""
        booking = db.get_or_404(Booking, booking_id)
        booking.payment_status = PAYMENT_PAID
        booking.booking_status = STATUS_CONFIRMED
        booking.hold_expires_at = None
        apply_booking_reminder_policy(booking)

        tx = (
            PaymentTransaction.query.filter_by(booking_id=booking.id)
            .order_by(PaymentTransaction.created_at.desc())
            .first()
        )
        if not tx:
            tx = PaymentTransaction(
                booking_id=booking.id,
                transaction_code=f"ANNAM_{booking.booking_code}",
                provider="STAFF_VERIFIED",
                amount=booking.deposit_amount,
            )
            db.session.add(tx)
        tx.provider = "STAFF_VERIFIED"
        tx.paid_amount = float(booking.deposit_amount)
        tx.status = TX_VERIFIED
        tx.bank_reference = f"STAFF_{staff_name}"
        tx.verified_at = vn_now_naive()

        db.session.add(SystemLog(
            booking_id=booking.id,
            action="MANUAL_DEPOSIT_CONFIRMED",
            details=f"Nhân viên {staff_name} xác nhận cọc thủ công cho đơn #{booking.booking_code} ({int(booking.deposit_amount):,} đ)."
        ))
        db.session.commit()
        sync_tables_with_bookings()
        email_service.send_booking_confirmation(booking)
        return booking

    @staticmethod
    def update_table_status(table_id, new_status, staff_name="Staff"):
        """Staff live action: Change table state."""
        table = db.session.get(Table, table_id)
        if not table:
            return None, "Bàn không tồn tại"
        old_status = table.status
        table.status = new_status
        db.session.add(SystemLog(
            action="TABLE_STATUS_CHANGED",
            details=f"Bàn {table.table_number} chuyển từ {old_status} sang {new_status} bởi {staff_name}."
        ))
        db.session.commit()
        return table, None

    @staticmethod
    def send_reminder_email(booking_id, staff_name="Staff", custom_note: str | None = None):
        """Staff/Admin manual action: Send reminder email with optional note and 60s anti-spam guard."""
        booking = db.session.get(Booking, booking_id)
        if not booking:
            return None, None, "Không tìm thấy đơn đặt bàn!", 404
        if not (booking.customer_email or "").strip():
            return None, None, "Đơn đặt bàn chưa có email khách hàng!", 400
        if booking.booking_status not in (STATUS_CONFIRMED, STATUS_HOLDING):
            return None, None, "Chỉ có thể gửi email nhắc lịch cho đơn đang giữ chỗ hoặc đã xác nhận!", 400

        now_vn = vn_now_naive()
        last_manual = (
            SystemLog.query.filter_by(booking_id=booking.id, action="MANUAL_REMINDER_SENT")
            .order_by(SystemLog.timestamp.desc(), SystemLog.id.desc())
            .first()
        )
        if last_manual and last_manual.timestamp:
            elapsed = (now_vn - last_manual.timestamp).total_seconds()
            if elapsed < 60:
                wait_sec = max(1, int(60 - elapsed))
                return (
                    None,
                    None,
                    f"Vui lòng đợi {wait_sec} giây trước khi gửi lại email nhắc nhở cho đơn #{booking.booking_code}!",
                    429,
                )

        cleaned_note = (custom_note or "").strip() or None
        sent = email_service.send_manual_booking_reminder(
            booking,
            custom_note=cleaned_note,
            staff_name=staff_name,
        )
        if not sent:
            return None, None, "Không thể gửi email nhắc lịch lúc này!", 502

        reminded_at_str = now_vn.strftime("%Y-%m-%d %H:%M:%S")
        note_suffix = f" Ghi chú đính kèm: \"{cleaned_note}\"." if cleaned_note else ""
        db.session.add(SystemLog(
            booking_id=booking.id,
            action="MANUAL_REMINDER_SENT",
            timestamp=now_vn,
            details=(
                f"Nhân viên {staff_name} đã gửi email nhắc lịch thủ công đến {booking.customer_email} "
                f"cho đơn #{booking.booking_code}.{note_suffix}"
            ),
        ))
        db.session.commit()
        return booking, reminded_at_str, None, 200

