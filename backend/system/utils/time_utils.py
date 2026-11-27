"""Vietnam timezone (Asia/Ho_Chi_Minh / UTC+7) utilities."""

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

try:
    VN_TZ = ZoneInfo("Asia/Ho_Chi_Minh")
except Exception:
    VN_TZ = timezone(timedelta(hours=7))


def vn_now() -> datetime:
    """Return timezone-aware current datetime in Asia/Ho_Chi_Minh (UTC+7)."""
    return datetime.now(VN_TZ)


def vn_now_naive() -> datetime:
    """Return naive wall-clock current datetime in Asia/Ho_Chi_Minh (UTC+7)."""
    return datetime.now(VN_TZ).replace(tzinfo=None)


def vn_today() -> date:
    """Return current calendar date in Asia/Ho_Chi_Minh."""
    return vn_now().date()


def vn_today_str() -> str:
    """Return YYYY-MM-DD date string in Asia/Ho_Chi_Minh."""
    return vn_now().strftime("%Y-%m-%d")


def parse_slot_bounds(booking_date: str, time_slot: str):
    """Parse booking_date + 'HH:MM-HH:MM' into (start_naive, end_naive) datetimes."""
    if not booking_date or not time_slot:
        return None, None
    try:
        parts = time_slot.split("-")
        start_part = parts[0].strip()
        end_part = parts[1].strip() if len(parts) > 1 else ""
        start_dt = datetime.strptime(f"{booking_date} {start_part}", "%Y-%m-%d %H:%M")
        end_dt = (
            datetime.strptime(f"{booking_date} {end_part}", "%Y-%m-%d %H:%M")
            if end_part
            else start_dt + timedelta(hours=2)
        )
        return start_dt, end_dt
    except (ValueError, IndexError):
        return None, None


def get_current_vn_slot(slots: list[str], now: datetime | None = None) -> str | None:
    """Return the active time slot for current Vietnam wall-clock time, or None."""
    current = (now.astimezone(VN_TZ).replace(tzinfo=None) if (now and now.tzinfo) else (now or vn_now_naive()))
    current_time = current.strftime("%H:%M")
    for slot in slots:
        parts = [p.strip() for p in str(slot).split("-")]
        if len(parts) == 2 and parts[0] <= current_time < parts[1]:
            return slot
    return None
