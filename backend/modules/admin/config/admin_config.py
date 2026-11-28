"""Admin Module Configuration."""

from backend.system.config.system_constants import STANDARD_TIME_SLOTS

ADMIN_CONFIG = {
    "dashboard_refresh_interval": 30,
    "audit_log_limit": 150,
    "recent_bookings_limit": 15,
    "top_menu_items_limit": 10,
    "default_roles": ["ADMIN", "STAFF"],
    "time_slots": STANDARD_TIME_SLOTS,
}

