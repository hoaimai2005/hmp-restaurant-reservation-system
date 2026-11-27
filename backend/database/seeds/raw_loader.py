"""Raw JSON / CSV Seed Loader with Full Database Reset & Foreign-Key Ordering."""

import csv
import json
import os
from datetime import datetime

from backend.database.connection import db
from backend.system.config.system_constants import LEGACY_TABLE_REMAP, TABLE_AVAILABLE, TABLE_MAINTENANCE
from backend.system.middleware.hold_middleware import sync_tables_with_bookings
from backend.system.models import User, Table, MenuItem, Booking, BookingItem, AuditLog, PaymentTransaction, Review
from backend.system.utils.time_utils import vn_now_naive

RAW_DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "raw_data")


def _parse_datetime(value):
    """Parse ISO-8601 or 'YYYY-MM-DD HH:MM:SS' datetime strings."""
    if not value or isinstance(value, datetime):
        return value
    raw = str(value).strip().replace("Z", "+00:00")
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%d/%m/%Y %H:%M", "%Y-%m-%d"):
        try:
            return datetime.strptime(raw, fmt)
        except ValueError:
            pass
    return datetime.fromisoformat(raw).replace(tzinfo=None)


def _read_raw_rows(raw_dir: str, json_filename: str, csv_filename: str | None = None):
    """Load list of records from raw_dir/json_filename (or CSV fallback if present)."""
    json_path = os.path.join(raw_dir, json_filename)
    if os.path.isfile(json_path):
        with open(json_path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, list) else data.get("records", [])

    if csv_filename:
        csv_path = os.path.join(raw_dir, csv_filename)
        if os.path.isfile(csv_path):
            with open(csv_path, "r", encoding="utf-8-sig", newline="") as fh:
                return list(csv.DictReader(fh))
    return []


def _load_users(rows):
    for row in rows:
        user = User(
            id=row.get("id"),
            username=row["username"],
            email=row.get("email"),
            phone=row.get("phone"),
            password_hash=row.get("password_hash") or "",
            role=row.get("role", "STAFF"),
            full_name=row["full_name"],
            is_active=bool(row.get("is_active", True)),
            created_at=_parse_datetime(row.get("created_at")) or vn_now_naive(),
        )
        if row.get("password"):
            user.set_password(row["password"])
        elif not user.password_hash:
            user.set_password("AnNam@123")
        db.session.add(user)
    db.session.commit()


def _load_tables(rows):
    for row in rows:
        raw_status = str(row.get("status") or TABLE_AVAILABLE).strip().upper()
        initial_status = TABLE_MAINTENANCE if raw_status == TABLE_MAINTENANCE else TABLE_AVAILABLE
        db.session.add(Table(
            id=row.get("id"),
            table_number=row["table_number"],
            capacity=int(row.get("capacity", 4)),
            area=row.get("area", "Sảnh chính"),
            status=initial_status,
            pos_x=row.get("pos_x", 0),
            pos_y=row.get("pos_y", 0),
            width=row.get("width", 80),
            height=row.get("height", 80),
            shape=row.get("shape", "rect"),
        ))
    db.session.commit()


def _load_menu_items(rows):
    for row in rows:
        db.session.add(MenuItem(
            id=row.get("id"),
            name=row["name"],
            category=row["category"],
            price=float(row.get("price", 0.0)),
            image_url=row.get("image_url"),
            description=row.get("description"),
            is_available=bool(row.get("is_available", True)),
        ))
    db.session.commit()


def _load_bookings(rows):
    table_by_num = {t.table_number: t.id for t in Table.query.all()}
    for row in rows:
        raw_tnum = row.get("table_number")
        mapped_tnum = LEGACY_TABLE_REMAP.get(raw_tnum, raw_tnum)
        table_id = row.get("table_id") or table_by_num.get(mapped_tnum) or table_by_num.get(raw_tnum)
        if not table_id:
            raise ValueError(f"Booking '{row.get('booking_code')}' thiếu table_id/table_number hợp lệ.")
        db.session.add(Booking(
            id=row.get("id"),
            booking_code=row["booking_code"],
            customer_name=row["customer_name"],
            customer_phone=row["customer_phone"],
            customer_email=row["customer_email"],
            table_id=int(table_id),
            booking_date=row["booking_date"],
            time_slot=row["time_slot"],
            party_size=int(row.get("party_size", 2)),
            total_menu_amount=float(row.get("total_menu_amount", 0.0)),
            deposit_amount=float(row.get("deposit_amount", 0.0)),
            payment_status=row.get("payment_status", "PENDING"),
            booking_status=row.get("booking_status", "HOLDING"),
            hold_expires_at=_parse_datetime(row.get("hold_expires_at")),
            reminder_sent=bool(row.get("reminder_sent", False)),
            reminder_sent_at=_parse_datetime(row.get("reminder_sent_at")),
            created_at=_parse_datetime(row.get("created_at")) or vn_now_naive(),
            notes=row.get("notes"),
        ))
    db.session.commit()

    for b in Booking.query.all():
        if b.transactions.count() != 0:
            continue
        p_status = (b.payment_status or "PENDING").upper()
        if p_status == "PAID":
            tx_status = "VERIFIED"
            paid_amt = float(b.deposit_amount or 0.0)
            bank_ref = f"RAW_{b.booking_code}"
            verified_at = b.created_at or vn_now_naive()
        elif p_status == "FAILED":
            tx_status = "FAILED"
            paid_amt = 0.0
            bank_ref = None
            verified_at = None
        else:
            tx_status = "PENDING"
            paid_amt = 0.0
            bank_ref = None
            verified_at = None
        db.session.add(PaymentTransaction(
            booking_id=b.id,
            transaction_code=f"ANNAM_{b.booking_code}",
            provider=os.environ.get("PAYMENT_PROVIDER", "SEPAY"),
            amount=float(b.deposit_amount or 0.0),
            paid_amount=paid_amt,
            status=tx_status,
            bank_reference=bank_ref,
            verified_at=verified_at,
        ))
    db.session.commit()


# Map historical menu dish names to canonical 67-item An Nam Quán dishes
LEGACY_DISH_NAME_MAP = {
    "Cơm Niêu Cháy Giòn": "Cơm Niêu Cháy",
    "Cơm Niêu Gạo Nàng Thơm Cháy 1 Mặt": "Cơm Niêu Cháy",
    "Cơm Niêu Hạt Ngọc Phủ Chà Bông": "Cơm Niêu Đất",
    "Cá Bống Sông Trà Kho Tộ Đất Nung": "Cá Bống Kho Tộ",
    "Thịt Ba Chỉ Luộc Cà Pháo": "Ba Chỉ Luộc Dưa Giá Mắm Tôm Chua",
    "Thịt Ba Chỉ Kho Tàu Trứng Cút": "Thịt Kho Ruốc Sả",
    "Thịt Kho Tàu": "Thịt Kho Ruốc Sả",
    "Sườn Heo Nướng Ống Tre": "Sườn Non Kho Tộ",
    "Sườn Non Rim Mặn Ngọt": "Sườn Non Kho Tộ",
    "Sườn Chua Ngọt": "Sườn Non Kho Tộ",
    "Canh Cua Mồng Tơi": "Canh Cua Cà Pháo",
    "Canh Chua Cá Bớp Nam Bộ": "Canh Chua Nghêu",
    "Canh Chua Cá Bớp": "Canh Chua Nghêu",
    "Rau Muống Xào Tỏi": "Rau Muống Xào Tỏi (Luộc)",
    "Bông Bí Xào Tỏi Tươi": "Nụ Bí Non Xào Tỏi",
    "Gà Ta Kho Sả Ớt Cay Nồng": "Gà Kho Sả Ớt",
    "Tôm Sú Rim Thịt Ba Rọi Cháy Cạnh": "Tôm Sú Hấp",
    "Tôm Sú Rim Tiêu": "Tôm Sú Hấp",
    "Chả Ram Tôm Đất An Nam": "Chả Giò Giòn An Nam",
    "Đậu Hũ Lướt Ván Mỡ Hành": "Bắp Mỹ Xào Bơ",
    "Đậu Khuôn Sốt Cà": "Bắp Mỹ Xào Bơ",
    "Set Cơm Niêu An Nam 1 Người": "Cơm Niêu Đất",
    "Set Cơm Niêu Sum Họp 2 Người": "Cá Bống Kho Tộ",
    "Set Cơm Niêu Gia Đình 4 Người": "Lẩu Hải Sản (Lớn)",
    "Nước Sâm Mía Lau": "An Nam Breeze (Ly)",
    "Nước Mía Tắc Tươi Cốt Dừa": "Dừa Trái",
    "Trà Sen Long Nhãn": "An Nam Breeze (Ly)",
    "Trà Đá (Bình)": "Nước Suối (Aquafina 500ml)",
    "Chè Hạt Sen Nhãn Nhục": "Nước Ép / Nước Chanh (Chanh, Chanh Dây, Cam, Cà Rốt, Thơm, Dưa Hấu)",
    "Nước Ép Tổng Hợp": "Nước Ép / Nước Chanh (Chanh, Chanh Dây, Cam, Cà Rốt, Thơm, Dưa Hấu)",
    "Chè Bưởi An Nam Nước Cốt Dừa": "Dừa Trái",
    "Cháo Nghêu": "Canh Chua Nghêu",
}


def _load_booking_items(rows):
    booking_by_code = {b.booking_code: b.id for b in Booking.query.all()}
    menu_by_id = {m.id: m for m in MenuItem.query.all()}
    menu_by_name = {m.name: m for m in menu_by_id.values()}
    fallback_menu = menu_by_id.get(49) or next(iter(menu_by_id.values()), None)

    for row in rows:
        booking_id = row.get("booking_id") or booking_by_code.get(row.get("booking_code"))
        raw_name = row.get("menu_item_name")
        mapped_name = LEGACY_DISH_NAME_MAP.get(raw_name, raw_name)
        menu = (
            menu_by_id.get(row.get("menu_item_id"))
            or menu_by_name.get(mapped_name)
            or fallback_menu
        )
        if not booking_id or not menu:
            raise ValueError(f"BookingItem thiếu booking/menu hợp lệ: {row}")
        qty = int(row.get("quantity", 1))
        unit_price = float(row.get("unit_price") if row.get("unit_price") is not None else menu.price)
        subtotal = float(row.get("subtotal") if row.get("subtotal") is not None else unit_price * qty)
        db.session.add(BookingItem(
            id=row.get("id"),
            booking_id=int(booking_id),
            menu_item_id=int(menu.id),
            quantity=qty,
            unit_price=unit_price,
            subtotal=subtotal,
        ))
    db.session.commit()


def _load_audit_logs(rows):
    booking_by_code = {b.booking_code: b.id for b in Booking.query.all()}
    user_by_name = {u.username: u.id for u in User.query.all()}

    for row in rows:
        booking_id = row.get("booking_id") or booking_by_code.get(row.get("booking_code"))
        user_id = row.get("user_id") or user_by_name.get(row.get("username"))
        db.session.add(AuditLog(
            id=row.get("id"),
            booking_id=int(booking_id) if booking_id else None,
            user_id=int(user_id) if user_id else None,
            action=row["action"],
            timestamp=_parse_datetime(row.get("timestamp")) or vn_now_naive(),
            details=row.get("details"),
        ))
    db.session.commit()


def _load_reviews(rows):
    booking_by_code = {b.booking_code: b.id for b in Booking.query.all()}
    for row in rows:
        code = row.get("booking_code")
        db.session.add(Review(
            booking_id=row.get("booking_id") or (booking_by_code.get(code) if code else None),
            booking_code=code,
            customer_name=row.get("customer_name", "Thực khách"),
            rating=int(row.get("rating", 5)),
            comment=row.get("comment", ""),
            area=row.get("area"),
            favorite_dish=row.get("favorite_dish"),
            is_verified=bool(row.get("is_verified", True)),
            created_at=_parse_datetime(row.get("review_date") or row.get("created_at")) or vn_now_naive(),
        ))
    db.session.commit()


def reset_and_seed_from_raw_json(app, raw_dir: str = RAW_DATA_DIR):
    """Drop & recreate all tables in restaurant.db, then load raw_data JSON/CSV in FK order."""
    if not os.path.isdir(raw_dir):
        raise FileNotFoundError(f"Không tìm thấy thư mục raw_data: {raw_dir}")

    steps = [
        ("users.json", "users.csv", _load_users),
        ("tables.json", "tables.csv", _load_tables),
        ("menu_items.json", "menu_items.csv", _load_menu_items),
        ("bookings.json", "bookings.csv", _load_bookings),
        ("booking_items.json", "booking_items.csv", _load_booking_items),
        ("audit_logs.json", "audit_logs.csv", _load_audit_logs),
        ("reviews.json", "reviews.csv", _load_reviews),
    ]

    with app.app_context():
        db.session.remove()
        db.drop_all()
        db.create_all()

        counts = {}
        for json_file, csv_file, loader in steps:
            rows = _read_raw_rows(raw_dir, json_file, csv_file)
            if rows:
                loader(rows)
            counts[json_file] = len(rows)
        sync_tables_with_bookings()
        return counts

