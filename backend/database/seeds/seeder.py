"""Database Seeding Service for Cơm Niêu An Nam Reservation System.

Initializes 17 2D restaurant tables, authentic menu catalog, RBAC users, and demo bookings.
"""

import os
import sys

# Ensure repository root and .venv dependencies are on sys.path
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

_venv_site = os.path.join(BASE_DIR, ".venv", "Lib", "site-packages")
if os.path.isdir(_venv_site) and _venv_site not in sys.path:
    sys.path.insert(0, _venv_site)

import json
import re
from datetime import datetime, timedelta

from backend.database.connection import db
from backend.database.migrations.migration_manager import run_migrations
from backend.database.seeds.raw_loader import RAW_DATA_DIR, LEGACY_DISH_NAME_MAP, reset_and_seed_from_raw_json
from backend.database.seeds.seed_data import (
    FALLBACK_MENU_ITEMS,
    SAMPLE_TABLES,
    load_canonical_menu_items,
)
from backend.system.middleware.hold_middleware import sync_tables_with_bookings
from backend.system.models import User, Table, MenuItem, Booking, BookingItem, SystemLog, PaymentTransaction, Review
from backend.system.utils.time_utils import vn_now_naive


def clean_price(price_str):
    if isinstance(price_str, (int, float)):
        return float(price_str)
    s = str(price_str).lower().strip()
    s = s.replace('đ', '').replace('vnd', '').replace('vnđ', '').strip()
    if 'k' in s:
        num_part = re.sub(r'[^\d\.]', '', s.replace('k', ''))
        return float(num_part) * 1000 if num_part else 0.0
    cleaned = re.sub(r'[^\d]', '', s)
    return float(cleaned) if cleaned else 0.0


def crawl_annamquan_menu():
    """Return canonical menu items loaded directly from raw_data/menu_items.json."""
    return load_canonical_menu_items() or list(FALLBACK_MENU_ITEMS)


def _seed_tables():
    if Table.query.count() == 0:
        print(f"[Seeder] Seeding {len(SAMPLE_TABLES)} canonical restaurant tables across Main Hall, Garden & VIP...")
        for t_data in SAMPLE_TABLES:
            db.session.add(Table(**t_data))
        db.session.commit()
        print(f"[Seeder] Seeded {len(SAMPLE_TABLES)} tables successfully.")
    else:
        print(f"[Seeder] Tables already exist ({Table.query.count()} tables).")


def _sync_menu_catalog_if_needed():
    """Idempotently sync stale/legacy menu_items rows to the canonical 67-item /menu/* catalog."""
    catalog = crawl_annamquan_menu()
    if not catalog:
        return

    existing = MenuItem.query.order_by(MenuItem.id.asc()).all()
    if not existing:
        return

    first_img = (existing[0].image_url or "") if existing else ""
    has_legacy_urls = any(
        ("/images/" in (m.image_url or "")) or ("pancake.vn" in (m.image_url or ""))
        for m in existing
    )
    if not has_legacy_urls and len(existing) <= len(catalog) and first_img.startswith("/menu/"):
        return

    catalog_by_id = {int(d["id"]): d for d in catalog if d.get("id") is not None}
    catalog_by_name = {d["name"]: int(d["id"]) for d in catalog if d.get("id") is not None}
    fallback_id = 49 if 49 in catalog_by_id else min(catalog_by_id.keys())

    # Remap any BookingItem pointing to legacy/removed menu_item_id values into canonical IDs 1..67
    old_id_to_new_id = {}
    for m in existing:
        if m.id in catalog_by_id:
            old_id_to_new_id[m.id] = m.id
        else:
            mapped_name = LEGACY_DISH_NAME_MAP.get(m.name, m.name)
            old_id_to_new_id[m.id] = catalog_by_name.get(mapped_name, fallback_id)

    for bi in BookingItem.query.all():
        target_id = old_id_to_new_id.get(bi.menu_item_id)
        if target_id and target_id != bi.menu_item_id:
            bi.menu_item_id = target_id

    existing_by_id = {m.id: m for m in existing}
    for cid, d in catalog_by_id.items():
        if cid in existing_by_id:
            row = existing_by_id[cid]
            row.name = d["name"]
            row.category = d["category"]
            row.price = clean_price(d["price"])
            row.image_url = d.get("image_url", "")
            row.description = d.get("description", "")
            row.is_available = bool(d.get("is_available", True))
        else:
            db.session.add(MenuItem(
                id=cid,
                name=d["name"],
                category=d["category"],
                price=clean_price(d["price"]),
                image_url=d.get("image_url", ""),
                description=d.get("description", ""),
                is_available=bool(d.get("is_available", True)),
            ))

    db.session.flush()
    for m in existing:
        if m.id not in catalog_by_id:
            db.session.delete(m)

    db.session.commit()
    print(f"[Seeder] Synced menu_items catalog cleanly to {len(catalog_by_id)} canonical items.")


def _seed_menu_items():
    if MenuItem.query.count() == 0:
        print("[Seeder] Seeding canonical 67-item menu for An Nam Quán...")
        dishes = crawl_annamquan_menu()
        for d in dishes:
            kwargs = {
                "name": d["name"],
                "category": d["category"],
                "price": clean_price(d["price"]),
                "image_url": d.get("image_url", ""),
                "description": d.get("description", ""),
                "is_available": bool(d.get("is_available", True)),
            }
            if d.get("id") is not None:
                kwargs["id"] = int(d["id"])
            db.session.add(MenuItem(**kwargs))
        db.session.commit()
        print(f"[Seeder] Seeded {len(dishes)} menu items successfully.")
    else:
        _sync_menu_catalog_if_needed()
        print(f"[Seeder] Menu items ready ({MenuItem.query.count()} items).")


def _seed_users():
    if User.query.count() == 0:
        print("[Seeder] Seeding RBAC users: Admin & Staff...")
        admin = User(
            username="admin",
            email="admin@annamquan.info",
            full_name="Quản Lý Nhà Hàng An Nam",
            role="ADMIN",
        )
        admin.set_password("Admin@123")
        db.session.add(admin)

        staff = User(
            username="staff",
            email="staff@annamquan.info",
            full_name="Thu Ngân / Phục Vụ An Nam",
            role="STAFF",
        )
        staff.set_password("Staff@123")
        db.session.add(staff)
        db.session.commit()
        print("[Seeder] Seeded admin (`admin` / `Admin@123`) & staff (`staff` / `Staff@123`).")
    else:
        print(f"[Seeder] Users already exist ({User.query.count()} users).")


def _seed_demo_bookings():
    if Booking.query.count() != 0:
        return
    print("[Seeder] Seeding demonstration bookings...")
    t1 = Table.query.filter_by(table_number="T02").first() or Table.query.filter_by(table_number="T01").first()
    vip1 = Table.query.filter_by(table_number="VIP-01").first()
    now_vn = vn_now_naive()
    demo_date_str = (now_vn + timedelta(days=3)).strftime("%Y-%m-%d")

    if t1:
        b1 = Booking(
            booking_code="AN91823A",
            customer_name="Trần Văn Minh",
            customer_phone="0912345678",
            customer_email="minh.tran@gmail.com",
            table_id=t1.id,
            booking_date=demo_date_str,
            time_slot="12:00-14:00",
            party_size=4,
            total_menu_amount=450000,
            deposit_amount=190000,
            payment_status="PAID",
            booking_status="CONFIRMED",
            created_at=now_vn - timedelta(hours=2),
            notes="Cần bàn gần cửa sổ thoáng mát.",
        )
        db.session.add(b1)
        db.session.flush()

        m1 = MenuItem.query.filter_by(name="Set Cơm Niêu Sum Họp 2 Người").first() or MenuItem.query.first()
        m2 = MenuItem.query.filter_by(name="Cá Bống Sông Trà Kho Tộ").first() or MenuItem.query.offset(1).first() or m1
        if m1:
            db.session.add(BookingItem(booking_id=b1.id, menu_item_id=m1.id, quantity=2, unit_price=m1.price, subtotal=m1.price * 2))
        if m2:
            db.session.add(BookingItem(booking_id=b1.id, menu_item_id=m2.id, quantity=1, unit_price=m2.price, subtotal=m2.price))
        db.session.add(PaymentTransaction(
            booking_id=b1.id,
            transaction_code=f"ANNAM_{b1.booking_code}",
            provider="VIETQR",
            amount=b1.deposit_amount,
            paid_amount=b1.deposit_amount,
            status="VERIFIED",
            bank_reference="SEED_VCB_001",
            verified_at=now_vn - timedelta(hours=2),
        ))
        db.session.add(SystemLog(booking_id=b1.id, action="BOOKING_CONFIRMED", details="Khách thanh toán cọc VietQR thành công."))

    if vip1:
        b2 = Booking(
            booking_code="AN77120B",
            customer_name="Nguyễn Thị Kim Dung",
            customer_phone="0988776655",
            customer_email="kimdung@corporate.vn",
            table_id=vip1.id,
            booking_date=demo_date_str,
            time_slot="18:00-20:00",
            party_size=8,
            total_menu_amount=1300000,
            deposit_amount=360000,
            payment_status="PAID",
            booking_status="CONFIRMED",
            created_at=now_vn - timedelta(hours=1),
            notes="Tiếp đối tác quan trọng, chuẩn bị phòng VIP chu đáo.",
        )
        db.session.add(b2)
        db.session.flush()
        db.session.add(PaymentTransaction(
            booking_id=b2.id,
            transaction_code=f"ANNAM_{b2.booking_code}",
            provider="VIETQR",
            amount=b2.deposit_amount,
            paid_amount=b2.deposit_amount,
            status="VERIFIED",
            bank_reference="SEED_VCB_002",
            verified_at=now_vn - timedelta(hours=1),
        ))
        db.session.add(SystemLog(booking_id=b2.id, action="BOOKING_CONFIRMED", details="Khách VIP thanh toán cọc VietQR."))

    db.session.commit()
    print("[Seeder] Seeded sample confirmed bookings.")


def _seed_reviews():
    if Review.query.count() != 0:
        return
    raw_reviews_path = os.path.join(RAW_DATA_DIR, "reviews.json")
    seeded = 0
    if os.path.isfile(raw_reviews_path):
        try:
            with open(raw_reviews_path, "r", encoding="utf-8") as fh:
                rows = json.load(fh)
            for row in rows[:20]:
                created_dt = vn_now_naive()
                if row.get("review_date"):
                    try:
                        created_dt = datetime.strptime(row["review_date"], "%Y-%m-%d")
                    except ValueError:
                        pass
                db.session.add(Review(
                    booking_code=row.get("booking_code"),
                    customer_name=row.get("customer_name", "Thực khách"),
                    rating=int(row.get("rating", 5)),
                    comment=row.get("comment", ""),
                    area=row.get("area"),
                    favorite_dish=row.get("favorite_dish"),
                    is_verified=True,
                    created_at=created_dt,
                ))
                seeded += 1
        except Exception:
            seeded = 0

    if seeded == 0:
        defaults = [
            ("Trần Minh Đức", 5, "Cơm niêu ở đây cháy giòn rụm mà không hề bị cứng, cá bống kho tộ nước sánh sệt ăn đưa cơm cực kỳ.", "Sân vườn", "Cá Bống Sông Trà Kho Tộ"),
            ("Lê Thu Hà", 5, "Đặt bàn online thanh toán cọc VietQR siêu nhanh, đến nơi nhân viên đã chuẩn bị sẵn bàn và dọn đồ ăn nóng hổi.", "Sảnh chính", "Set Cơm Niêu Sum Họp 2 Người"),
            ("Nguyễn Hoàng Nam", 5, "Phòng VIP tiếp khách rất lịch sự, món ăn đậm vị truyền thống. Sẽ quay lại nhiều lần.", "Phòng VIP", "Sườn Non Rim Mặn Ngọt"),
        ]
        for name, rating, comment, area, dish in defaults:
            db.session.add(Review(
                customer_name=name,
                rating=rating,
                comment=comment,
                area=area,
                favorite_dish=dish,
                is_verified=True,
            ))

    db.session.commit()


def seed_database(app):
    """Seed database from raw_data when empty (production) or lightweight defaults (testing)."""
    run_migrations(app)
    use_lightweight = bool(
        app.config.get("USE_LIGHTWEIGHT_SEED")
        or os.environ.get("USE_LIGHTWEIGHT_SEED", "").strip() == "1"
    )
    has_raw_files = (
        os.path.isdir(RAW_DATA_DIR)
        and os.path.isfile(os.path.join(RAW_DATA_DIR, "tables.json"))
        and os.path.isfile(os.path.join(RAW_DATA_DIR, "bookings.json"))
    )

    with app.app_context():
        is_empty = Table.query.count() == 0 and Booking.query.count() == 0
        if is_empty and has_raw_files and not use_lightweight:
            print(f"[Seeder] Database is empty — loading 100% real data from {RAW_DATA_DIR}...")
            summary = reset_and_seed_from_raw_json(app, RAW_DATA_DIR)
            print(f"[Seeder] Loaded raw_data successfully: {summary}")
            sync_tables_with_bookings()
            return

        _seed_tables()
        _seed_menu_items()
        _seed_users()
        _seed_demo_bookings()
        _seed_reviews()
        sync_tables_with_bookings()


if __name__ == "__main__":
    from flask import Flask
    from backend.database.config.db_config import DATABASE_CONFIG
    app = Flask(__name__)
    app.config['SQLALCHEMY_DATABASE_URI'] = DATABASE_CONFIG['SQLALCHEMY_DATABASE_URI']
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    db.init_app(app)
    if "--from-raw" in sys.argv:
        summary = reset_and_seed_from_raw_json(app, RAW_DATA_DIR)
        print(f"[Seeder] Reset & seeded from raw_data successfully: {summary}")
    else:
        seed_database(app)
        print("[Seeder] Direct seeding script completed successfully!")
