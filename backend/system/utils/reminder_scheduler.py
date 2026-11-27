"""Background APScheduler for 2-hour & 5-minute reservation reminder emails and hold cleanup."""

import logging
import os
import threading
from datetime import datetime, timedelta

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy import and_, or_

from backend.database.connection import db
from backend.system.config.system_constants import STATUS_CONFIRMED
from backend.system.models import AuditLog, Booking
from backend.system.utils.email_service import email_service
from backend.system.utils.time_utils import VN_TZ, vn_now_naive

logger = logging.getLogger(__name__)

REMINDER_TWO_HOUR_WINDOW = timedelta(hours=2)
REMINDER_FIVE_MIN_WINDOW = timedelta(minutes=5)
REMINDER_FIFTEEN_MIN_WINDOW = REMINDER_FIVE_MIN_WINDOW  # Backward-compatible alias
REMINDER_URGENT_SKIP_THRESHOLD = timedelta(minutes=5)

_scheduler_lock = threading.Lock()
_reminder_job_lock = threading.Lock()
_scheduler_instance: BackgroundScheduler | None = None


def parse_reservation_start(booking_date: str, time_slot: str) -> datetime | None:
    """Parse booking_date (YYYY-MM-DD) and time_slot ('HH:MM-HH:MM') into VN-aware datetime."""
    if not booking_date or not time_slot:
        return None
    start_str = time_slot.split("-")[0].strip()
    try:
        dt = datetime.strptime(f"{booking_date.strip()} {start_str}", "%Y-%m-%d %H:%M")
        return dt.replace(tzinfo=VN_TZ)
    except ValueError:
        return None


def apply_booking_reminder_policy(booking, reference_time_vn: datetime | None = None) -> None:
    """
    Set initial/reset reminder milestone statuses (2h & 5m) from remaining lead time:
    - lead > 2 hours: schedule both 2h and 5m reminders (PENDING / PENDING)
    - 5 minutes < lead <= 2 hours: skip 2h milestone, keep 5m reminder (SKIPPED / PENDING)
    - lead <= 5 minutes (urgent booking): skip both reminders to avoid post-confirmation spam (SKIPPED / SKIPPED)
    (Persisted in DB columns reminder_15m_* for backward schema compatibility.)
    """
    now_vn = reference_time_vn or datetime.now(VN_TZ)
    if now_vn.tzinfo is None:
        now_vn = now_vn.replace(tzinfo=VN_TZ)

    booking.reminder_sent = False
    booking.reminder_sent_at = None
    booking.reminder_15m_sent = False
    booking.reminder_15m_sent_at = None

    start_dt = parse_reservation_start(booking.booking_date, booking.time_slot)
    if not start_dt:
        booking.reminder_2h_status = "PENDING"
        booking.reminder_15m_status = "PENDING"
        return

    lead = start_dt - now_vn
    if lead <= REMINDER_URGENT_SKIP_THRESHOLD:
        booking.reminder_2h_status = "SKIPPED"
        booking.reminder_15m_status = "SKIPPED"
    elif lead <= REMINDER_TWO_HOUR_WINDOW:
        booking.reminder_2h_status = "SKIPPED"
        booking.reminder_15m_status = "PENDING"
    else:
        booking.reminder_2h_status = "PENDING"
        booking.reminder_15m_status = "PENDING"


def scan_and_send_booking_reminders(app, now_override: datetime | None = None) -> int:
    """
    Scan CONFIRMED bookings and dispatch:
    - Milestone 1 (2 hours): when 5m < delta <= 2h and reminder_2h_status == 'PENDING' and not reminder_sent
    - Milestone 2 (5 minutes): when 0 < delta <= 5m and reminder_15m_status == 'PENDING' and not reminder_15m_sent
    Bookings marked SKIPPED (e.g. booked close/urgent) are skipped idempotently.
    """
    if not _reminder_job_lock.acquire(blocking=False):
        return 0

    sent_count = 0
    try:
        now_vn = now_override or datetime.now(VN_TZ)
        if now_vn.tzinfo is None:
            now_vn = now_vn.replace(tzinfo=VN_TZ)

        with app.app_context():
            candidates = Booking.query.filter(
                Booking.booking_status == STATUS_CONFIRMED,
                or_(
                    and_(Booking.reminder_sent.is_(False), Booking.reminder_2h_status == "PENDING"),
                    and_(Booking.reminder_15m_sent.is_(False), Booking.reminder_15m_status == "PENDING"),
                ),
            ).all()

            for booking in candidates:
                start_dt = parse_reservation_start(booking.booking_date, booking.time_slot)
                if not start_dt:
                    continue

                delta = start_dt - now_vn
                if delta <= timedelta(seconds=0):
                    continue

                if delta <= REMINDER_FIVE_MIN_WINDOW:
                    if not booking.reminder_15m_sent and booking.reminder_15m_status == "PENDING":
                        # If 2h window was missed due to downtime, avoid sending both emails simultaneously.
                        if booking.reminder_2h_status == "PENDING" and not booking.reminder_sent:
                            booking.reminder_2h_status = "SKIPPED"

                        if email_service.send_booking_reminder(booking, reminder_type="5M"):
                            booking.reminder_15m_sent = True
                            booking.reminder_15m_sent_at = vn_now_naive()
                            booking.reminder_15m_status = "SENT"
                            db.session.add(AuditLog(
                                booking_id=booking.id,
                                action="REMINDER_5M_EMAIL_SENT",
                                details=(
                                    f"Đã tự động gửi Gmail nhắc hẹn trước 5 phút đến {booking.customer_email} "
                                    f"cho lịch {booking.booking_date} {booking.time_slot}."
                                ),
                            ))
                            db.session.commit()
                            sent_count += 1
                    elif booking.reminder_2h_status == "PENDING" and not booking.reminder_sent:
                        booking.reminder_2h_status = "SKIPPED"
                        db.session.commit()

                elif delta <= REMINDER_TWO_HOUR_WINDOW:
                    if not booking.reminder_sent and booking.reminder_2h_status == "PENDING":
                        if email_service.send_booking_reminder(booking, reminder_type="2H"):
                            booking.reminder_sent = True
                            booking.reminder_sent_at = vn_now_naive()
                            booking.reminder_2h_status = "SENT"
                            db.session.add(AuditLog(
                                booking_id=booking.id,
                                action="REMINDER_EMAIL_SENT",
                                details=(
                                    f"Đã tự động gửi Gmail nhắc hẹn trước 2 giờ đến {booking.customer_email} "
                                    f"cho lịch {booking.booking_date} {booking.time_slot}."
                                ),
                            ))
                            db.session.commit()
                            sent_count += 1
    except Exception as exc:
        logger.error(f"[ReminderScheduler] Error scanning booking reminders: {exc}")
    finally:
        _reminder_job_lock.release()

    return sent_count


def _release_holds_job(app):
    try:
        from backend.system.middleware.hold_middleware import release_expired_holds
        with app.app_context():
            release_expired_holds()
    except Exception as exc:
        logger.error(f"[HoldCleanupJob] Error releasing expired holds: {exc}")


def start_reminder_scheduler(app):
    """Start APScheduler background scheduler once per application process."""
    global _scheduler_instance

    if app.config.get("TESTING") or os.environ.get("DISABLE_BACKGROUND_SCHEDULER") == "1":
        return None

    # Avoid starting duplicate scheduler in Flask Werkzeug reloader parent process
    if app.debug and os.environ.get("WERKZEUG_RUN_MAIN") not in ("true", None):
        return None

    interval_seconds = max(30, int(os.environ.get("REMINDER_SCAN_INTERVAL_SECONDS", "60")))

    with _scheduler_lock:
        if _scheduler_instance is not None and _scheduler_instance.running:
            return _scheduler_instance

        scheduler = BackgroundScheduler(timezone=VN_TZ, daemon=True)
        scheduler.add_job(
            func=scan_and_send_booking_reminders,
            args=[app],
            trigger="interval",
            seconds=interval_seconds,
            id="booking_2h_reminder_job",
            replace_existing=True,
            max_instances=1,
            coalesce=True,
        )
        scheduler.add_job(
            func=_release_holds_job,
            args=[app],
            trigger="interval",
            seconds=30,
            id="hold_auto_release_job",
            replace_existing=True,
            max_instances=1,
            coalesce=True,
        )
        scheduler.start()
        _scheduler_instance = scheduler
        logger.info(
            f"[ReminderScheduler] Started APScheduler (reminder scan every {interval_seconds}s, hold cleanup every 30s)."
        )
        return _scheduler_instance

