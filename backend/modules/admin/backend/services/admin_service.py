"""Admin Analytics & System Reporting Service for Cơm Niêu An Nam."""

from collections import defaultdict
from datetime import datetime, timedelta
from backend.database.connection import db
from backend.system.models import Table, MenuItem, Booking, BookingItem, SystemLog, ContactMessage
from backend.system.middleware.hold_middleware import sync_tables_with_bookings
from backend.system.utils.time_utils import vn_now_naive, vn_today
from backend.system.config.system_constants import (
    PAYMENT_PAID,
    STATUS_CONFIRMED,
    STATUS_HOLDING,
    STATUS_OCCUPIED,
    STATUS_COMPLETED,
    STATUS_CANCELLED,
)
from backend.modules.admin.config.admin_config import ADMIN_CONFIG


class AdminService:
    """Service computing KPI metrics, audit log history, and menu toggle actions."""

    @staticmethod
    def get_statistics():
        """Compute executive statistics & KPI metrics."""
        sync_tables_with_bookings()
        total_tables = Table.query.count() or 1
        occupied_count = Table.query.filter_by(status='OCCUPIED').count()
        occupancy_rate = round((occupied_count / total_tables) * 100, 1)

        paid_bookings = Booking.query.filter_by(payment_status=PAYMENT_PAID).all()
        total_deposit_revenue = sum(b.deposit_amount for b in paid_bookings)
        total_food_revenue = sum(b.total_menu_amount for b in paid_bookings)

        slot_stats = {
            slot: Booking.query.filter_by(time_slot=slot).count()
            for slot in ADMIN_CONFIG["time_slots"]
        }

        status_stats = {
            'CONFIRMED': Booking.query.filter_by(booking_status=STATUS_CONFIRMED).count(),
            'HOLDING': Booking.query.filter_by(booking_status=STATUS_HOLDING).count(),
            'OCCUPIED': Booking.query.filter_by(booking_status=STATUS_OCCUPIED).count(),
            'COMPLETED': Booking.query.filter_by(booking_status=STATUS_COMPLETED).count(),
            'CANCELLED': Booking.query.filter_by(booking_status=STATUS_CANCELLED).count(),
        }

        top_items = db.session.query(
            MenuItem.name,
            MenuItem.category,
            db.func.sum(BookingItem.quantity).label('total_qty'),
            db.func.sum(BookingItem.subtotal).label('total_amount'),
        ).join(BookingItem, MenuItem.id == BookingItem.menu_item_id)\
         .join(Booking, Booking.id == BookingItem.booking_id)\
         .filter(Booking.booking_status.in_([STATUS_CONFIRMED, STATUS_OCCUPIED, STATUS_COMPLETED]))\
         .group_by(MenuItem.id)\
         .order_by(db.desc('total_qty'), db.desc('total_amount'))\
         .limit(ADMIN_CONFIG["top_menu_items_limit"]).all()

        return {
            'total_tables': total_tables,
            'occupied_count': occupied_count,
            'occupancy_rate': occupancy_rate,
            'total_deposit_revenue': total_deposit_revenue,
            'total_food_revenue': total_food_revenue,
            'slot_stats': slot_stats,
            'status_stats': status_stats,
            'top_items': top_items,
        }

    @staticmethod
    def get_serialized_statistics(period: str = "30d"):
        """Return JSON-serializable executive KPI statistics, daily/weekly series, and item rankings."""
        stats = AdminService.get_statistics()
        days_map = {"7d": 7, "14d": 14, "30d": 30, "90d": 90}
        days = days_map.get((period or "30d").lower(), 30)
        all_bookings = Booking.query.order_by(Booking.booking_date.asc()).all()

        today = vn_today()
        cutoff = today - timedelta(days=days - 1)
        filtered = []
        for b in all_bookings:
            try:
                b_date = datetime.strptime(b.booking_date, "%Y-%m-%d").date()
            except (ValueError, TypeError):
                b_date = b.created_at.date() if b.created_at else today
            if b_date >= cutoff:
                filtered.append((b_date, b))

        total_filtered = len(filtered)
        confirmed_or_done = sum(
            1 for _, b in filtered if b.booking_status in (STATUS_CONFIRMED, STATUS_OCCUPIED, STATUS_COMPLETED)
        )
        cancelled_count = sum(1 for _, b in filtered if b.booking_status == STATUS_CANCELLED)
        total_guests = sum(b.party_size or 0 for _, b in filtered)
        avg_party_size = round(total_guests / total_filtered, 1) if total_filtered > 0 else 0.0
        conversion_rate = round((confirmed_or_done / total_filtered) * 100, 1) if total_filtered > 0 else 0.0

        daily_buckets = defaultdict(lambda: {"bookings": 0, "revenue": 0.0, "guests": 0})
        for b_date, b in filtered:
            key = b_date.strftime("%Y-%m-%d")
            daily_buckets[key]["bookings"] += 1
            daily_buckets[key]["guests"] += int(b.party_size or 0)
            if b.payment_status == PAYMENT_PAID:
                daily_buckets[key]["revenue"] += float(b.total_menu_amount or b.deposit_amount or 0.0)

        daily_series = []
        for offset in range(min(days, 14)):
            d = today - timedelta(days=min(days, 14) - 1 - offset)
            key = d.strftime("%Y-%m-%d")
            bucket = daily_buckets[key]
            daily_series.append({
                "date": key,
                "label": d.strftime("%d/%m"),
                "bookings": bucket["bookings"],
                "guests": bucket["guests"],
                "revenue": round(bucket["revenue"]),
            })

        # Weekly summary buckets (most recent 4 weeks)
        weekly_rows = []
        for w_idx in range(4):
            w_end = today - timedelta(days=w_idx * 7)
            w_start = w_end - timedelta(days=6)
            w_items = [b for b_date, b in filtered if w_start <= b_date <= w_end]
            w_total = len(w_items)
            w_guests = sum(b.party_size or 0 for b in w_items)
            w_rev = sum(
                float(b.total_menu_amount or b.deposit_amount or 0.0)
                for b in w_items
                if b.payment_status == PAYMENT_PAID
            )
            w_cancel = sum(1 for b in w_items if b.booking_status == STATUS_CANCELLED)
            w_occ = round((w_total / (max(stats["total_tables"], 1) * 7)) * 100, 1)
            weekly_rows.append({
                "week": f"{w_start.strftime('%d/%m')} - {w_end.strftime('%d/%m')}",
                "bookings": w_total,
                "guests": w_guests,
                "revenue": round(w_rev),
                "occupancy_rate": min(100.0, w_occ),
                "cancel_rate": round((w_cancel / w_total) * 100, 1) if w_total > 0 else 0.0,
            })

        serialized_top = [
            {
                'rank': idx + 1,
                'name': row[0],
                'category': row[1] or 'Món chính',
                'total_qty': int(row[2] or 0),
                'total_amount': float(row[3] or 0.0),
            }
            for idx, row in enumerate(stats.get('top_items', []))
        ]
        return {
            'period': period,
            'total_tables': stats['total_tables'],
            'occupied_count': stats['occupied_count'],
            'occupancy_rate': stats['occupancy_rate'],
            'total_deposit_revenue': stats['total_deposit_revenue'],
            'total_food_revenue': stats['total_food_revenue'],
            'total_guests': total_guests,
            'avg_party_size': avg_party_size,
            'conversion_rate': conversion_rate,
            'cancelled_count': cancelled_count,
            'slot_stats': stats['slot_stats'],
            'status_stats': stats['status_stats'],
            'daily_series': daily_series,
            'weekly_rows': weekly_rows,
            'top_items': serialized_top,
            'total_bookings': Booking.query.count(),
            'period_bookings': total_filtered,
            'generated_at': vn_now_naive().strftime('%d/%m/%Y %H:%M'),
        }

    @staticmethod
    def list_contacts():
        """List customer contact inquiries newest first."""
        items = ContactMessage.query.order_by(ContactMessage.created_at.desc()).all()
        return [c.to_dict() for c in items]

    @staticmethod
    def update_contact_status(contact_id: int, status: str):
        """Update contact inquiry workflow status."""
        contact = db.session.get(ContactMessage, contact_id)
        if not contact:
            return None, 'Không tìm thấy yêu cầu liên hệ!', 404
        cleaned = (status or '').strip().upper()
        if cleaned not in ('NEW', 'CONTACTED', 'RESOLVED'):
            return None, 'Trạng thái liên hệ phải là NEW, CONTACTED hoặc RESOLVED.', 400
        contact.status = cleaned
        db.session.commit()
        return contact.to_dict(), None, 200

    @staticmethod
    def get_export_pdf_data(generated_by="Nhân viên"):
        """Prepare printable / PDF report context."""
        stats = AdminService.get_statistics()
        recent_bookings = Booking.query.order_by(Booking.created_at.desc()).limit(
            ADMIN_CONFIG["recent_bookings_limit"]
        ).all()
        stats.update({
            'generated_at': vn_now_naive().strftime('%d/%m/%Y %H:%M'),
            'generated_by': generated_by,
            'total_bookings': Booking.query.count(),
            'recent_bookings': recent_bookings,
        })
        return stats

    @staticmethod
    def list_audit_logs():
        """Return recent SystemLog entries ordered newest-first."""
        logs = SystemLog.query.order_by(SystemLog.timestamp.desc()).limit(
            ADMIN_CONFIG["audit_log_limit"]
        ).all()
        return [log.to_dict() for log in logs]

    @staticmethod
    def toggle_menu_availability(item_id):
        """Toggle dish availability and log audit entry."""
        item = db.get_or_404(MenuItem, item_id)
        item.is_available = not item.is_available
        db.session.add(SystemLog(
            action="MENU_AVAILABILITY_CHANGED",
            details=f"Đổi trạng thái món '{item.name}' thành {'Còn hàng' if item.is_available else 'Hết hàng'}.",
        ))
        db.session.commit()
        return item
