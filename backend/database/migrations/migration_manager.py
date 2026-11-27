"""Database Schema & Migration Management for Cơm Niêu An Nam."""

import os
import shutil
from datetime import datetime
from sqlalchemy import inspect, text

from backend.database.connection import db
from backend.system.config.system_constants import (
    ACTIVE_BOOKING_STATUSES,
    CANONICAL_TABLES,
    LEGACY_TABLE_REMAP,
    TABLE_MAINTENANCE,
)
from backend.system.utils.time_utils import vn_now_naive


def _resolve_sqlite_path(uri: str):
    """Return filesystem path for file-backed SQLite URI, else None."""
    if not uri or not uri.startswith('sqlite:///'):
        return None
    raw_path = uri[len('sqlite:///'):]
    if not raw_path or raw_path == ':memory:':
        return None
    return os.path.abspath(raw_path)


def backup_sqlite_database(app) -> str | None:
    """Create a .bak backup of the SQLite database file before schema alterations."""
    uri = app.config.get('SQLALCHEMY_DATABASE_URI', '')
    db_path = _resolve_sqlite_path(uri)
    if not db_path or not os.path.isfile(db_path):
        return None

    bak_path = f"{db_path}.bak"
    shutil.copy2(db_path, bak_path)
    return bak_path


def run_migrations(app):
    """Run idempotent schema migrations and safely backup SQLite before ALTER TABLE."""
    with app.app_context():
        inspector = inspect(db.engine)
        existing_tables = set(inspector.get_table_names())

        alter_statements = []
        if 'bookings' in existing_tables:
            booking_cols = {col['name'] for col in inspector.get_columns('bookings')}
            if 'reminder_sent' not in booking_cols:
                alter_statements.append(
                    "ALTER TABLE bookings ADD COLUMN reminder_sent BOOLEAN NOT NULL DEFAULT 0"
                )
            if 'reminder_sent_at' not in booking_cols:
                alter_statements.append(
                    "ALTER TABLE bookings ADD COLUMN reminder_sent_at DATETIME"
                )
            if 'reminder_2h_status' not in booking_cols:
                alter_statements.append(
                    "ALTER TABLE bookings ADD COLUMN reminder_2h_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'"
                )
            if 'reminder_15m_sent' not in booking_cols:
                alter_statements.append(
                    "ALTER TABLE bookings ADD COLUMN reminder_15m_sent BOOLEAN NOT NULL DEFAULT 0"
                )
            if 'reminder_15m_sent_at' not in booking_cols:
                alter_statements.append(
                    "ALTER TABLE bookings ADD COLUMN reminder_15m_sent_at DATETIME"
                )
            if 'reminder_15m_status' not in booking_cols:
                alter_statements.append(
                    "ALTER TABLE bookings ADD COLUMN reminder_15m_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'"
                )

        needs_new_tables = not {'payment_transactions', 'reviews', 'contact_messages'}.issubset(existing_tables)
        if alter_statements or (existing_tables and needs_new_tables):
            bak_path = backup_sqlite_database(app)
            if bak_path:
                print(f"[Migration] Created SQLite safety backup at: {bak_path}")

        if alter_statements:
            with db.engine.begin() as conn:
                for stmt in alter_statements:
                    conn.execute(text(stmt))
                conn.execute(
                    text(
                        "UPDATE bookings SET reminder_2h_status = 'SENT' "
                        "WHERE reminder_sent = 1 AND reminder_2h_status = 'PENDING'"
                    )
                )
            print(f"[Migration] Executed {len(alter_statements)} column migration(s) on bookings.")

        db.create_all()

        # Backfill verified transaction rows for legacy PAID bookings that predate payment_transactions
        from backend.system.models import Booking, PaymentTransaction
        legacy_paid = Booking.query.filter_by(payment_status='PAID').all()
        created_tx = 0
        for b in legacy_paid:
            if b.transactions.count() == 0:
                db.session.add(PaymentTransaction(
                    booking_id=b.id,
                    transaction_code=f"ANNAM_{b.booking_code}",
                    provider='VIETQR',
                    amount=float(b.deposit_amount or 0.0),
                    paid_amount=float(b.deposit_amount or 0.0),
                    status='VERIFIED',
                    bank_reference=f"LEGACY_{b.booking_code}",
                    verified_at=b.created_at or vn_now_naive(),
                ))
                created_tx += 1
        if created_tx:
            db.session.commit()

        sync_canonical_23_tables(app)


def sync_canonical_23_tables(app, create_backup: bool = True) -> dict:
    """
    Idempotently migrate `tables` to the canonical 23-table layout (10 T, 10 SV, 3 VIP)
    while safely remapping any historical/active bookings pointing to retired table IDs.
    """
    from backend.system.models import Booking, Table

    with app.app_context():
        existing_rows = Table.query.order_by(Table.id.asc()).all()
        if not existing_rows:
            return {"changed": False, "remapped_bookings": 0, "removed_tables": 0}

        canonical_by_num = {t["table_number"]: t for t in CANONICAL_TABLES}
        existing_by_num = {t.table_number: t for t in existing_rows}

        has_retired = any(t.table_number in LEGACY_TABLE_REMAP for t in existing_rows)
        missing_canonical = any(num not in existing_by_num for num in canonical_by_num)
        mismatch_canonical = any(
            existing_by_num[num].capacity != spec["capacity"]
            or existing_by_num[num].area != spec["area"]
            or existing_by_num[num].shape != spec["shape"]
            or existing_by_num[num].pos_x != spec["pos_x"]
            or existing_by_num[num].pos_y != spec["pos_y"]
            for num, spec in canonical_by_num.items()
            if num in existing_by_num
        )

        if not (has_retired or missing_canonical or mismatch_canonical):
            return {"changed": False, "remapped_bookings": 0, "removed_tables": 0}

        if create_backup:
            bak_path = backup_sqlite_database(app)
            if bak_path:
                print(f"[Migration] Created SQLite safety backup at: {bak_path}")

        # 1. Upsert all 23 canonical tables first so target IDs exist before FK remapping
        for spec in CANONICAL_TABLES:
            num = spec["table_number"]
            row = existing_by_num.get(num)
            if row:
                row.area = spec["area"]
                row.capacity = spec["capacity"]
                row.shape = spec["shape"]
                row.pos_x = spec["pos_x"]
                row.pos_y = spec["pos_y"]
                row.width = spec["width"]
                row.height = spec["height"]
                if row.status != TABLE_MAINTENANCE:
                    row.status = spec["status"]
            else:
                row = Table(**spec)
                db.session.add(row)
                existing_by_num[num] = row

        db.session.flush()

        canonical_objs = {
            t.table_number: t
            for t in Table.query.filter(Table.table_number.in_(list(canonical_by_num.keys()))).all()
        }

        # 2. Remap bookings from retired tables (SC-01..10, VIP-04..06, T-01..10) to canonical tables
        remapped_bookings = 0
        removed_tables = 0
        retired_tables = [t for t in existing_rows if t.table_number in LEGACY_TABLE_REMAP]

        for old_tbl in retired_tables:
            primary_target_num = LEGACY_TABLE_REMAP[old_tbl.table_number]
            primary_target = canonical_objs.get(primary_target_num)
            if not primary_target:
                continue

            area_candidates = sorted(
                [t for t in canonical_objs.values() if t.area == primary_target.area],
                key=lambda t: (t.capacity, t.table_number),
            )

            for booking in Booking.query.filter_by(table_id=old_tbl.id).all():
                chosen_id = primary_target.id
                if booking.booking_status in ACTIVE_BOOKING_STATUSES:
                    conflict = Booking.query.filter(
                        Booking.id != booking.id,
                        Booking.table_id == chosen_id,
                        Booking.booking_date == booking.booking_date,
                        Booking.time_slot == booking.time_slot,
                        Booking.booking_status.in_(ACTIVE_BOOKING_STATUSES),
                    ).first()
                    if conflict:
                        for cand in area_candidates:
                            if cand.capacity < (booking.party_size or 1):
                                continue
                            cand_conflict = Booking.query.filter(
                                Booking.id != booking.id,
                                Booking.table_id == cand.id,
                                Booking.booking_date == booking.booking_date,
                                Booking.time_slot == booking.time_slot,
                                Booking.booking_status.in_(ACTIVE_BOOKING_STATUSES),
                            ).first()
                            if not cand_conflict:
                                chosen_id = cand.id
                                break

                booking.table_id = chosen_id
                remapped_bookings += 1

            db.session.flush()
            db.session.delete(old_tbl)
            removed_tables += 1

        db.session.commit()
        print(
            f"[Migration] Synced canonical 23 tables "
            f"(remapped {remapped_bookings} booking(s), removed {removed_tables} legacy table(s))."
        )
        return {
            "changed": True,
            "remapped_bookings": remapped_bookings,
            "removed_tables": removed_tables,
        }


# Backwards-compatible alias for any callers importing the previous symbol name
sync_canonical_19_tables = sync_canonical_23_tables


def init_database(app):
    """Ensure all SQLAlchemy tables and migrations are applied."""
    run_migrations(app)
