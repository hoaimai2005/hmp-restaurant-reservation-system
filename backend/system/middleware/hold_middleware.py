"""Middleware & synchronization utilities for holds, past bookings, and live table status."""

from backend.database.connection import db
from backend.system.config.system_constants import (
    ACTIVE_BOOKING_STATUSES,
    STANDARD_TIME_SLOTS,
    STATUS_CANCELLED,
    STATUS_COMPLETED,
    STATUS_CONFIRMED,
    STATUS_HOLDING,
    STATUS_OCCUPIED,
    TABLE_AVAILABLE,
    TABLE_HOLDING,
    TABLE_MAINTENANCE,
    TABLE_OCCUPIED,
    TABLE_RESERVED,
    TX_EXPIRED,
    TX_PENDING,
)
from backend.system.models import Booking, SystemLog, Table
from backend.system.utils.time_utils import get_current_vn_slot, vn_now_naive, vn_today_str

_BOOKING_TO_TABLE_STATUS = {
    STATUS_OCCUPIED: TABLE_OCCUPIED,
    STATUS_CONFIRMED: TABLE_RESERVED,
    STATUS_HOLDING: TABLE_HOLDING,
}

_BOOKING_PRIORITY = {
    STATUS_OCCUPIED: 3,
    STATUS_CONFIRMED: 2,
    STATUS_HOLDING: 1,
}


def release_expired_holds():
    """
    Auto-release:
    1) Expired 15-minute HOLDING locks (hold_expires_at <= vn_now_naive()).
    2) Past-day overdue active bookings (booking_date < vn_today_str()):
       - HOLDING -> CANCELLED (+ expire pending transactions)
       - CONFIRMED / OCCUPIED -> COMPLETED
    """
    now_vn = vn_now_naive()
    today_str = vn_today_str()
    released_count = 0
    changed = False

    expired_holds = Booking.query.filter(
        Booking.booking_status == STATUS_HOLDING,
        Booking.hold_expires_at.isnot(None),
        Booking.hold_expires_at <= now_vn,
    ).all()

    for b in expired_holds:
        b.booking_status = STATUS_CANCELLED
        if b.table and b.table.status == TABLE_HOLDING:
            b.table.status = TABLE_AVAILABLE
        for tx in b.transactions.filter_by(status=TX_PENDING).all():
            tx.status = TX_EXPIRED
        db.session.add(
            SystemLog(
                booking_id=b.id,
                action="HOLD_EXPIRED",
                details=(
                    f"Hết thời gian giữ chỗ 15 phút cho bàn "
                    f"{b.table.table_number if b.table else ''}. Bàn được giải phóng về trạng thái Trống."
                ),
            )
        )
        released_count += 1
        changed = True

    overdue_past = Booking.query.filter(
        Booking.booking_date < today_str,
        Booking.booking_status.in_(ACTIVE_BOOKING_STATUSES),
    ).all()

    for b in overdue_past:
        if b.booking_status == STATUS_HOLDING:
            b.booking_status = STATUS_CANCELLED
            for tx in b.transactions.filter_by(status=TX_PENDING).all():
                tx.status = TX_EXPIRED
            action = "PAST_HOLD_AUTO_RELEASED"
            detail = f"Tự động hủy đơn giữ chỗ quá ngày {b.booking_date} ({b.booking_code})."
        else:
            b.booking_status = STATUS_COMPLETED
            action = "PAST_BOOKING_AUTO_COMPLETED"
            detail = f"Tự động chốt hoàn thành đơn quá ngày {b.booking_date} ({b.booking_code})."

        if b.table and b.table.status != TABLE_MAINTENANCE:
            b.table.status = TABLE_AVAILABLE
        db.session.add(SystemLog(booking_id=b.id, action=action, details=detail))
        changed = True

    if changed:
        db.session.commit()

    return released_count


def sync_tables_with_bookings():
    """
    Synchronize persisted Table.status cleanly with real active bookings for
    Vietnam today + current slot (or OCCUPIED today). Manual MAINTENANCE is preserved.
    """
    release_expired_holds()
    today_str = vn_today_str()
    current_slot = get_current_vn_slot(STANDARD_TIME_SLOTS)

    active_today = (
        Booking.query.filter(
            Booking.booking_date == today_str,
            Booking.booking_status.in_(ACTIVE_BOOKING_STATUSES),
        )
        .order_by(Booking.id.desc())
        .all()
    )

    desired_by_table: dict[int, tuple[int, str]] = {}
    for b in active_today:
        if b.booking_status == STATUS_OCCUPIED:
            candidate_status = TABLE_OCCUPIED
        elif current_slot and b.time_slot == current_slot:
            candidate_status = _BOOKING_TO_TABLE_STATUS.get(b.booking_status, TABLE_AVAILABLE)
        else:
            continue

        prio = _BOOKING_PRIORITY.get(b.booking_status, 0)
        prev = desired_by_table.get(b.table_id)
        if prev is None or prio > prev[0]:
            desired_by_table[b.table_id] = (prio, candidate_status)

    updated = False
    for tbl in Table.query.all():
        if tbl.status == TABLE_MAINTENANCE:
            continue
        if tbl.id in desired_by_table:
            target_status = desired_by_table[tbl.id][1]
            if tbl.status != target_status:
                tbl.status = target_status
                updated = True

    if updated:
        db.session.commit()


def _select_best_booking(bookings: list[Booking]) -> dict[int, Booking]:
    """Choose the single highest-priority active booking per table_id."""
    chosen: dict[int, Booking] = {}
    for b in bookings:
        prev = chosen.get(b.table_id)
        if prev is None:
            chosen[b.table_id] = b
            continue
        prev_key = (_BOOKING_PRIORITY.get(prev.booking_status, 0), -(prev.id or 0))
        curr_key = (_BOOKING_PRIORITY.get(b.booking_status, 0), -(b.id or 0))
        if curr_key > prev_key:
            chosen[b.table_id] = b
    return chosen


def build_table_floor_payload(date_filter: str = "", slot_filter: str = "", sync: bool = True) -> dict:
    """
    Build synchronized floor-plan payload where every table's visual status matches
    real bookings for (effective_date, effective_slot) or live VN current slot.
    """
    if sync:
        sync_tables_with_bookings()

    today_str = vn_today_str()
    current_slot = get_current_vn_slot(STANDARD_TIME_SLOTS)

    clean_date = (date_filter or "").strip()
    clean_slot = (slot_filter or "").strip()
    target_date = clean_date or today_str

    query = Booking.query.filter(
        Booking.booking_date == target_date,
        Booking.booking_status.in_(ACTIVE_BOOKING_STATUSES),
    )

    if clean_slot:
        query = query.filter(Booking.time_slot == clean_slot)
    elif not clean_date:
        # Default "Khung giờ hiện tại" view: only live OCCUPIED or current VN slot bookings
        if current_slot:
            query = query.filter(
                db.or_(
                    Booking.booking_status == STATUS_OCCUPIED,
                    Booking.time_slot == current_slot,
                )
            )
        else:
            query = query.filter(Booking.booking_status == STATUS_OCCUPIED)

    matched_bookings = query.order_by(Booking.time_slot.asc(), Booking.id.asc()).all()
    booking_map = _select_best_booking(matched_bookings)

    summary = {
        "available": 0,
        "holding": 0,
        "reserved": 0,
        "occupied": 0,
        "maintenance": 0,
        "total": 0,
    }

    tables_data = []
    for tbl in Table.query.order_by(Table.area.desc(), Table.table_number.asc()).all():
        item = tbl.to_dict()
        active_b = booking_map.get(tbl.id)

        if tbl.status == TABLE_MAINTENANCE:
            effective_status = TABLE_MAINTENANCE
        elif active_b is not None:
            effective_status = _BOOKING_TO_TABLE_STATUS.get(active_b.booking_status, TABLE_AVAILABLE)
        elif not clean_date and not clean_slot and tbl.status in (TABLE_OCCUPIED, TABLE_RESERVED, TABLE_HOLDING):
            effective_status = tbl.status
        else:
            effective_status = TABLE_AVAILABLE

        item["db_status"] = tbl.status
        item["status"] = effective_status
        item["slot_effective_status"] = effective_status

        if active_b is not None and effective_status != TABLE_MAINTENANCE:
            item["current_booking_id"] = active_b.id
            item["current_booking_code"] = active_b.booking_code
            item["current_customer_name"] = active_b.customer_name
            item["current_customer_phone"] = active_b.customer_phone
            item["current_party_size"] = active_b.party_size
            item["current_time_slot"] = active_b.time_slot
            item["current_booking_date"] = active_b.booking_date
            item["current_booking_status"] = active_b.booking_status
            item["current_payment_status"] = active_b.payment_status
        else:
            item["current_booking_id"] = None
            item["current_booking_code"] = None
            item["current_customer_name"] = ""
            item["current_customer_phone"] = ""
            item["current_party_size"] = 0
            item["current_time_slot"] = ""
            item["current_booking_date"] = ""
            item["current_booking_status"] = ""
            item["current_payment_status"] = ""

        key = effective_status.lower()
        if key in summary:
            summary[key] += 1
        summary["total"] += 1
        tables_data.append(item)

    return {
        "tables": tables_data,
        "summary": summary,
        "meta": {
            "effective_date": target_date,
            "effective_slot": clean_slot or current_slot,
            "current_slot": current_slot,
            "timezone": "Asia/Ho_Chi_Minh",
        },
    }
