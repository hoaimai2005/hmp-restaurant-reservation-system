"""System Audit Logging utility."""

from backend.database.connection import db
from backend.system.models import SystemLog

def log_action(booking_id=None, user_id=None, action="", details=""):
    """Record an audit log entry in the database."""
    try:
        log_entry = SystemLog(
            booking_id=booking_id,
            user_id=user_id,
            action=action,
            details=details
        )
        db.session.add(log_entry)
        db.session.commit()
        return log_entry
    except Exception as e:
        db.session.rollback()
        print(f"[AuditLogger Error] {e}")
        return None

