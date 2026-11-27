"""System Constants for Cơm Niêu An Nam Reservation System."""

# User Roles
ROLE_ADMIN = 'ADMIN'
ROLE_STAFF = 'STAFF'
ROLE_CLIENT = 'CLIENT'
ALL_ROLES = [ROLE_ADMIN, ROLE_STAFF, ROLE_CLIENT]

# Booking Statuses
STATUS_HOLDING = 'HOLDING'
STATUS_CONFIRMED = 'CONFIRMED'
STATUS_OCCUPIED = 'OCCUPIED'
STATUS_COMPLETED = 'COMPLETED'
STATUS_CANCELLED = 'CANCELLED'
ALL_BOOKING_STATUSES = [
    STATUS_HOLDING,
    STATUS_CONFIRMED,
    STATUS_OCCUPIED,
    STATUS_COMPLETED,
    STATUS_CANCELLED
]
ACTIVE_BOOKING_STATUSES = [
    STATUS_HOLDING,
    STATUS_CONFIRMED,
    STATUS_OCCUPIED
]

# Payment Statuses
PAYMENT_PENDING = 'PENDING'
PAYMENT_PAID = 'PAID'
PAYMENT_FAILED = 'FAILED'
PAYMENT_REFUNDED = 'REFUNDED'
ALL_PAYMENT_STATUSES = [
    PAYMENT_PENDING,
    PAYMENT_PAID,
    PAYMENT_FAILED,
    PAYMENT_REFUNDED
]

# Payment Transaction Reconciliation Statuses
TX_PENDING = 'PENDING'
TX_PAID = 'PAID'
TX_VERIFIED = 'VERIFIED'
TX_FAILED = 'FAILED'
TX_EXPIRED = 'EXPIRED'
ALL_TX_STATUSES = [
    TX_PENDING,
    TX_PAID,
    TX_VERIFIED,
    TX_FAILED,
    TX_EXPIRED
]
VERIFIED_TX_STATUSES = [TX_PAID, TX_VERIFIED]

# Table Statuses
TABLE_AVAILABLE = 'AVAILABLE'
TABLE_HOLDING = 'HOLDING'
TABLE_RESERVED = 'RESERVED'
TABLE_OCCUPIED = 'OCCUPIED'
TABLE_MAINTENANCE = 'MAINTENANCE'
ALL_TABLE_STATUSES = [
    TABLE_AVAILABLE,
    TABLE_HOLDING,
    TABLE_RESERVED,
    TABLE_OCCUPIED,
    TABLE_MAINTENANCE
]

# Dining Areas
AREA_GARDEN = 'Sân vườn'
AREA_MAIN_HALL = 'Sảnh chính'
AREA_VIP = 'Phòng VIP'
ALL_AREAS = [AREA_GARDEN, AREA_MAIN_HALL, AREA_VIP]

# Operating Time Slots (08:00 - 22:00 continuous service)
OPENING_HOURS_LABEL = '08:00 – 22:00'
STANDARD_TIME_SLOTS = [
    '08:00-10:00',
    '10:00-12:00',
    '11:00-13:00',
    '13:00-15:00',
    '15:00-17:00',
    '18:00-20:00',
    '20:00-22:00'
]

# Standard party capacities
STANDARD_PARTY_SIZES = [2, 4, 6, 8, 10, 12, 14, 16]

# Canonical 23-table restaurant floor plan across 3 visual areas (matching T.jpg, SV.jpg, VIP.jpg)
# - Sảnh chính (10 bàn T01..T10): 4, 6, 8, 10, 12, 6, 8, 10, 4, 12
# - Sân vườn (10 bàn SV-01..SV-10): 4, 6, 8, 10, 4, 8, 8, 10, 12, 4
# - Phòng VIP (3 phòng VIP-01..VIP-03): 8, 14, 16
CANONICAL_TABLES = [
    {"table_number": "T01", "area": AREA_MAIN_HALL, "capacity": 4, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 50, "pos_y": 71, "width": 90, "height": 90},
    {"table_number": "T02", "area": AREA_MAIN_HALL, "capacity": 6, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 86, "pos_y": 61, "width": 100, "height": 100},
    {"table_number": "T03", "area": AREA_MAIN_HALL, "capacity": 8, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 19, "pos_y": 57, "width": 110, "height": 110},
    {"table_number": "T04", "area": AREA_MAIN_HALL, "capacity": 10, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 50, "pos_y": 52, "width": 115, "height": 115},
    {"table_number": "T05", "area": AREA_MAIN_HALL, "capacity": 12, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 75, "pos_y": 48, "width": 120, "height": 120},
    {"table_number": "T06", "area": AREA_MAIN_HALL, "capacity": 6, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 30, "pos_y": 47, "width": 100, "height": 100},
    {"table_number": "T07", "area": AREA_MAIN_HALL, "capacity": 8, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 43, "pos_y": 44, "width": 110, "height": 110},
    {"table_number": "T08", "area": AREA_MAIN_HALL, "capacity": 10, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 60, "pos_y": 44, "width": 115, "height": 115},
    {"table_number": "T09", "area": AREA_MAIN_HALL, "capacity": 4, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 90, "pos_y": 44, "width": 90, "height": 90},
    {"table_number": "T10", "area": AREA_MAIN_HALL, "capacity": 12, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 12, "pos_y": 44, "width": 120, "height": 120},
    {"table_number": "SV-01", "area": AREA_GARDEN, "capacity": 4, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 31, "pos_y": 70, "width": 90, "height": 90},
    {"table_number": "SV-02", "area": AREA_GARDEN, "capacity": 6, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 75, "pos_y": 67, "width": 100, "height": 100},
    {"table_number": "SV-03", "area": AREA_GARDEN, "capacity": 8, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 47, "pos_y": 55, "width": 110, "height": 95},
    {"table_number": "SV-04", "area": AREA_GARDEN, "capacity": 10, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 13, "pos_y": 54, "width": 125, "height": 95},
    {"table_number": "SV-05", "area": AREA_GARDEN, "capacity": 4, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 17, "pos_y": 43, "width": 90, "height": 90},
    {"table_number": "SV-06", "area": AREA_GARDEN, "capacity": 8, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 31, "pos_y": 45, "width": 110, "height": 95},
    {"table_number": "SV-07", "area": AREA_GARDEN, "capacity": 8, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 42, "pos_y": 42, "width": 110, "height": 95},
    {"table_number": "SV-08", "area": AREA_GARDEN, "capacity": 10, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 54, "pos_y": 44, "width": 120, "height": 95},
    {"table_number": "SV-09", "area": AREA_GARDEN, "capacity": 12, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 72, "pos_y": 48, "width": 135, "height": 95},
    {"table_number": "SV-10", "area": AREA_GARDEN, "capacity": 4, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 93, "pos_y": 48, "width": 90, "height": 90},
    {"table_number": "VIP-01", "area": AREA_VIP, "capacity": 8, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 17, "pos_y": 64, "width": 120, "height": 120},
    {"table_number": "VIP-02", "area": AREA_VIP, "capacity": 14, "shape": "round", "status": TABLE_AVAILABLE, "pos_x": 50, "pos_y": 64, "width": 145, "height": 145},
    {"table_number": "VIP-03", "area": AREA_VIP, "capacity": 16, "shape": "rect", "status": TABLE_AVAILABLE, "pos_x": 84, "pos_y": 64, "width": 160, "height": 100},
]

TABLE_CAPACITY_LABELS = {
    "T01": "2 - 4 người",
    "T02": "4 - 6 người",
    "T03": "6 - 8 người",
    "T04": "8 - 10 người",
    "T05": "10 - 12 người",
    "T06": "4 - 6 người",
    "T07": "6 - 8 người",
    "T08": "8 - 10 người",
    "T09": "2 - 4 người",
    "T10": "10 - 12 người",
    "SV-01": "2 - 4 người",
    "SV-02": "4 - 6 người",
    "SV-03": "6 - 8 người",
    "SV-04": "8 - 10 người",
    "SV-05": "2 - 4 người",
    "SV-06": "2 - 8 người",
    "SV-07": "6 - 8 người",
    "SV-08": "8 - 10 người",
    "SV-09": "10 - 12 người",
    "SV-10": "2 - 4 người",
    "VIP-01": "6 - 8 người",
    "VIP-02": "10 - 14 người",
    "VIP-03": "12 - 16 người",
}

# Deterministic mapping from retired legacy table codes to canonical 23-table codes
LEGACY_TABLE_REMAP = {
    "SC-01": "T01",
    "SC-02": "T09",
    "SC-03": "T02",
    "SC-04": "T06",
    "SC-05": "T03",
    "SC-06": "T07",
    "SC-07": "T04",
    "SC-08": "T08",
    "SC-09": "T05",
    "SC-10": "T10",
    "VIP-04": "VIP-02",
    "VIP-05": "VIP-02",
    "VIP-06": "VIP-03",
    "T-01": "T01",
    "T-02": "T02",
    "T-03": "T03",
    "T-04": "T04",
    "T-05": "T05",
    "T-06": "T06",
    "T-07": "T07",
    "T-08": "T08",
    "T-09": "T09",
    "T-10": "T10",
}


BASE_TABLE_DEPOSIT = 100000
MENU_DEPOSIT_RATE = 0.20


def format_vnd(val) -> str:
    """Format numeric values to Vietnamese Dong (e.g. 105.000 đ) without package cycle."""
    try:
        return f"{int(val):,} đ".replace(',', '.')
    except (ValueError, TypeError):
        return "0 đ"


def calculate_deposit_breakdown(
    total_menu_amount: float,
    base_deposit: float | None = None,
    deposit_rate: float | None = None,
) -> dict:
    """
    Compute canonical deposit breakdown:
      deposit_amount = 100000 + round(total_menu_amount * 0.20, -3)
    """
    base = float(base_deposit if base_deposit is not None else BASE_TABLE_DEPOSIT)
    rate = float(deposit_rate if deposit_rate is not None else MENU_DEPOSIT_RATE)
    menu_amt = max(0.0, float(total_menu_amount or 0.0))
    menu_deposit = round(menu_amt * rate, -3) if menu_amt > 0 else 0.0
    total_deposit = base + menu_deposit
    return {
        "base_table_deposit": int(round(base)),
        "menu_deposit_amount": int(round(menu_deposit)),
        "deposit_amount": float(total_deposit),
    }

