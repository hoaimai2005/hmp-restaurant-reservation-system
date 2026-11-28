"""Consolidated test suite for Cơm Niêu An Nam Reservation System.

Runs exclusively against an isolated in-memory SQLite database (`sqlite:///:memory:`)
so real `restaurant.db` data is never modified or polluted during tests.
"""

import hashlib
import hmac
import json
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

# Force isolated in-memory database and testing flags BEFORE importing app modules
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["FLASK_ENV"] = "testing"
os.environ["USE_LIGHTWEIGHT_SEED"] = "1"
os.environ["PAYMENT_WEBHOOK_SECRET"] = "test-webhook-secret-xyz"

_TESTS_DIR = os.path.dirname(os.path.abspath(__file__))
_BASE_DIR = os.path.dirname(_TESTS_DIR)
if _BASE_DIR not in sys.path:
    sys.path.insert(0, _BASE_DIR)

_venv_site = os.path.join(_BASE_DIR, ".venv", "Lib", "site-packages")
if os.path.isdir(_venv_site) and _venv_site not in sys.path:
    sys.path.insert(0, _venv_site)

from backend.core.app import create_app
from backend.database.connection import db
from backend.database.migrations.migration_manager import sync_canonical_23_tables
from backend.database.seeds.seeder import seed_database
from backend.modules.admin.backend.services.admin_service import AdminService
from backend.modules.ai.services.occupancy_service import OccupancyPredictorService
from backend.modules.ai.services.seating_service import SeatingRecommenderService
from backend.modules.staff.backend.services.kitchen_service import KitchenStaffService
from backend.system.middleware.hold_middleware import release_expired_holds, sync_tables_with_bookings
from backend.system.utils.time_utils import VN_TZ, vn_now_naive, vn_today_str
from backend.system.models import (
    Booking,
    ContactMessage,
    MenuItem,
    PaymentTransaction,
    SystemLog,
    Table,
    User,
)
from backend.system.utils.email_service import email_service
from backend.system.utils.reminder_scheduler import (
    apply_booking_reminder_policy,
    scan_and_send_booking_reminders,
)


class TestRestaurantApp(unittest.TestCase):
    """End-to-end commercial verification on isolated sqlite:///:memory:."""

    def setUp(self):
        os.environ["DATABASE_URL"] = "sqlite:///:memory:"
        os.environ["USE_LIGHTWEIGHT_SEED"] = "1"
        os.environ["PAYMENT_WEBHOOK_SECRET"] = "test-webhook-secret-xyz"

        self.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite:///:memory:",
                "USE_LIGHTWEIGHT_SEED": True,
            }
        )
        self.assertEqual(
            self.app.config["SQLALCHEMY_DATABASE_URI"],
            "sqlite:///:memory:",
            "Tests MUST run strictly in-memory without touching restaurant.db",
        )
        self.client = self.app.test_client()

        with self.app.app_context():
            db.drop_all()
            db.create_all()
            seed_database(self.app)

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()

    def test_database_and_models_in_memory(self):
        """Verify canonical 23 tables, capacities across 3 areas, 67 menu items, and RBAC users."""
        with self.app.app_context():
            self.assertEqual(Table.query.count(), 23)
            vip_caps = sorted(t.capacity for t in Table.query.filter_by(area="Phòng VIP").all())
            sc_caps = sorted(t.capacity for t in Table.query.filter_by(area="Sảnh chính").all())
            sv_caps = sorted(t.capacity for t in Table.query.filter_by(area="Sân vườn").all())
            self.assertEqual(vip_caps, [8, 14, 16])
            self.assertEqual(sc_caps, [4, 4, 6, 6, 8, 8, 10, 10, 12, 12])
            self.assertEqual(sv_caps, [4, 4, 4, 6, 8, 8, 8, 10, 10, 12])
            sv06 = Table.query.filter_by(table_number="SV-06").first()
            self.assertIsNotNone(sv06)
            self.assertEqual(sv06.to_dict().get("capacity_label"), "2 - 8 người")
            self.assertEqual(MenuItem.query.count(), 67)
            self.assertTrue((MenuItem.query.get(1).image_url or "").startswith("/menu/"))
            self.assertEqual(User.query.count(), 2)

            admin = User.query.filter_by(username="admin").first()
            self.assertIsNotNone(admin)
            self.assertTrue(admin.check_password("Admin@123"))
            self.assertEqual(admin.role, "ADMIN")

            staff = User.query.filter_by(username="staff").first()
            self.assertIsNotNone(staff)
            self.assertTrue(staff.check_password("Staff@123"))
            self.assertEqual(staff.role, "STAFF")

    def test_client_pages_and_public_apis(self):
        """Verify customer-facing SPA routes and public query APIs."""
        import re

        for route in ["/", "/booking", "/dat-ban", "/menu", "/thuc-don", "/lookup", "/tra-cuu"]:
            resp = self.client.get(route)
            self.assertEqual(resp.status_code, 200, f"Route {route} failed")
            self.assertIn("no-store", resp.headers.get("Cache-Control", ""))
            if route == "/":
                html = resp.get_data(as_text=True)
                bundle_paths = re.findall(r"/assets/index-[a-zA-Z0-9_-]+\.(?:js|css)", html)
                self.assertGreaterEqual(len(bundle_paths), 2)
                for asset_path in bundle_paths:
                    r_asset = self.client.get(asset_path)
                    self.assertEqual(r_asset.status_code, 200, f"Bundle {asset_path} returned 404")
                    r_asset.close()
            resp.close()

        resp_tables = self.client.get("/api/tables?date=2026-11-15&slot=12:00-14:00")
        self.assertEqual(resp_tables.status_code, 200)
        self.assertTrue(resp_tables.get_json()["success"])
        self.assertGreater(len(resp_tables.get_json()["tables"]), 0)

        # Verify stale static table.status (e.g. OCCUPIED) does NOT mark a free slot busy
        with self.app.app_context():
            t2 = Table.query.filter_by(table_number="SV-02").first()
            t2.status = "OCCUPIED"
            db.session.commit()

        resp_dyn = self.client.get("/api/client/tables?date=2027-01-20&slot=14:00-16:00")
        self.assertEqual(resp_dyn.status_code, 200)
        self.assertEqual(len(resp_dyn.get_json()["tables"]), 23)
        sv02 = next(t for t in resp_dyn.get_json()["tables"] if t["table_number"] == "SV-02")
        self.assertEqual(sv02["status"], "AVAILABLE")

        # Verify visual floor plan static images are served cleanly
        for img_path in ["/table_list/T.jpg", "/table_list/SV.jpg", "/table_list/VIP.jpg"]:
            r_img = self.client.get(img_path)
            self.assertEqual(r_img.status_code, 200, f"Floor plan image {img_path} failed")
            r_img.close()

        # Verify auto table recommendation returns 200 with best_table and no 500 error
        resp_rec = self.client.post(
            "/api/client/tables/recommend",
            json={"booking_date": "2027-01-20", "time_slot": "14:00-16:00", "guest_count": 4, "preferred_zone": "Sảnh chính"},
        )
        self.assertEqual(resp_rec.status_code, 200)
        rec_json = resp_rec.get_json()
        self.assertTrue(rec_json["success"])
        self.assertIn("best_table", rec_json)
        self.assertIsNotNone(rec_json["best_table"].get("table_number"))
        self.assertGreater(len(rec_json["recommendations"]), 0)
        self.assertIn("table", rec_json["recommendations"][0])

        resp_menu = self.client.get("/api/menu")
        self.assertEqual(resp_menu.status_code, 200)
        self.assertTrue(resp_menu.get_json()["success"])
        self.assertGreater(len(resp_menu.get_json()["menu"]), 0)

    def test_booking_hold_concurrency_and_real_payment_verification(self):
        """Verify hold validation, NULL notes, 409 lock, simulate-pay removal, and HMAC webhook."""
        r_sim = self.client.post("/api/client/payments/simulate-pay", json={"booking_code": "ANY"})
        self.assertEqual(r_sim.status_code, 404, "simulate-pay backdoor must stay disabled")

        r_bad = self.client.post(
            "/api/client/bookings",
            json={"customer_name": "", "customer_phone": "123", "guest_count": 0},
        )
        self.assertEqual(r_bad.status_code, 400)

        with self.app.app_context():
            tbl = Table.query.filter_by(table_number="SV-01").first()
            m1 = MenuItem.query.first()
            table_id, menu_id, menu_price = tbl.id, m1.id, m1.price

        vn_tz = timezone(timedelta(hours=7))
        future_dt = (datetime.now(vn_tz) + timedelta(days=2)).strftime("%Y-%m-%d")
        payload = {
            "table_id": table_id,
            "booking_date": future_dt,
            "time_slot": "18:00-20:00",
            "party_size": 2,
            "customer_name": "Lê Hoàng Nam",
            "customer_phone": "0901234567",
            "customer_email": "nam.le@example.com",
            "notes": "   ",
            "items": [{"menu_item_id": menu_id, "quantity": 2}],
        }

        resp = self.client.post("/api/client/bookings", json=payload)
        self.assertEqual(resp.status_code, 201)
        data = resp.get_json()
        booking_code = data["booking"]["booking_code"]
        expected_menu_total = menu_price * 2
        expected_menu_deposit = round(expected_menu_total * 0.20, -3)
        expected_deposit = 100000 + expected_menu_deposit
        deposit_amt = data["booking"]["deposit_amount"]
        self.assertEqual(data["booking"]["base_table_deposit"], 100000)
        self.assertEqual(data["booking"]["menu_deposit_amount"], expected_menu_deposit)
        self.assertEqual(deposit_amt, expected_deposit)
        self.assertEqual(data["payment"]["base_table_deposit"], 100000)
        self.assertEqual(data["payment"]["menu_deposit_amount"], expected_menu_deposit)
        self.assertIn("https://qr.sepay.vn/img", data["payment"]["vietqr_url"])
        self.assertEqual(data["payment"]["bank_code"], os.environ.get("BANK_CODE", "ACB"))

        # Verify table-only booking (no items) deposits exactly 100,000đ
        with self.app.app_context():
            tbl_no_menu = Table.query.filter_by(table_number="T01").first()
            tbl_no_menu_id = tbl_no_menu.id
        resp_no_menu = self.client.post(
            "/api/client/bookings",
            json={
                "table_id": tbl_no_menu_id,
                "booking_date": future_dt,
                "time_slot": "16:00-18:00",
                "party_size": 2,
                "customer_name": "Nguyễn Không Món",
                "customer_phone": "0901234568",
                "customer_email": "nomenu@example.com",
                "items": [],
            },
        )
        self.assertEqual(resp_no_menu.status_code, 201)
        no_menu_bkg = resp_no_menu.get_json()["booking"]
        self.assertEqual(no_menu_bkg["total_menu_amount"], 0.0)
        self.assertEqual(no_menu_bkg["base_table_deposit"], 100000)
        self.assertEqual(no_menu_bkg["menu_deposit_amount"], 0)
        self.assertEqual(no_menu_bkg["deposit_amount"], 100000.0)

        with self.app.app_context():
            b_obj = Booking.query.filter_by(booking_code=booking_code).first()
            self.assertIsNone(b_obj.notes, "Whitespace notes must store clean NULL")
            tx_init = PaymentTransaction.query.filter_by(booking_id=b_obj.id).first()
            self.assertIsNotNone(tx_init)
            self.assertEqual(tx_init.status, "PENDING")

        # Duplicate hold on same table & slot -> 409 Conflict
        conflict_resp = self.client.post("/api/client/bookings", json=payload)
        self.assertEqual(conflict_resp.status_code, 409)

        # /payments/verify must NOT self-confirm an unpaid PENDING booking
        verify_unpaid = self.client.post("/api/client/payments/verify", json={"booking_code": booking_code})
        self.assertEqual(verify_unpaid.status_code, 200)
        self.assertFalse(verify_unpaid.get_json()["paid"])
        self.assertEqual(verify_unpaid.get_json()["booking_status"], "HOLDING")

        # Webhook security checks: 401 bad secret, ignore transferType='out', 400 underpayment, 200 Apikey + idempotent replay
        wh_no_auth = self.client.post(
            "/api/payments/sepay-webhook",
            json={"content": f"ANNAM_{booking_code}", "transferAmount": deposit_amt, "transferType": "in"},
        )
        self.assertEqual(wh_no_auth.status_code, 401)

        wh_out = self.client.post(
            "/api/payments/sepay-webhook",
            json={"content": f"ANNAM_{booking_code}", "transferAmount": deposit_amt, "transferType": "out", "id": 90001},
            headers={"Authorization": "Apikey test-webhook-secret-xyz"},
        )
        self.assertEqual(wh_out.status_code, 200)
        self.assertTrue(wh_out.get_json()["ignored"])

        under_body = json.dumps(
            {"content": f"ANNAM_{booking_code}", "amount": deposit_amt - 1000, "referenceCode": "UNDER01"}
        ).encode()
        under_sig = hmac.new(b"test-webhook-secret-xyz", under_body, hashlib.sha256).hexdigest()
        wh_under = self.client.post(
            "/api/client/payments/webhook",
            data=under_body,
            content_type="application/json",
            headers={"X-Webhook-Signature": under_sig},
        )
        self.assertEqual(wh_under.status_code, 400)

        wh_ok = self.client.post(
            "/api/payments/sepay-webhook",
            json={
                "id": 90002,
                "gateway": "ACB",
                "transferType": "in",
                "content": f"ANNAM_{booking_code}",
                "transferAmount": deposit_amt,
                "referenceCode": "FT2026OK01",
            },
            headers={"Authorization": "Apikey test-webhook-secret-xyz"},
        )
        self.assertEqual(wh_ok.status_code, 200)

        # SePay retry with same referenceCode must be idempotent (200 duplicate=True)
        wh_replay = self.client.post(
            "/api/payments/sepay-webhook",
            json={
                "id": 90002,
                "gateway": "ACB",
                "transferType": "in",
                "content": f"ANNAM_{booking_code}",
                "transferAmount": deposit_amt,
                "referenceCode": "FT2026OK01",
            },
            headers={"Authorization": "Apikey test-webhook-secret-xyz"},
        )
        self.assertEqual(wh_replay.status_code, 200)
        self.assertTrue(wh_replay.get_json().get("duplicate"))

        verify_paid = self.client.post("/api/client/payments/verify", json={"booking_code": booking_code})
        self.assertTrue(verify_paid.get_json()["paid"])
        self.assertEqual(verify_paid.get_json()["booking"]["booking_status"], "CONFIRMED")
        self.assertIn("no-store", verify_paid.headers.get("Cache-Control", ""))

        status_resp = self.client.get(f"/api/bookings/{booking_code}/payment-status")
        self.assertEqual(status_resp.status_code, 200)
        self.assertTrue(status_resp.get_json()["is_paid"])
        self.assertIn("no-store", status_resp.headers.get("Cache-Control", ""))

        # Verify concatenated memo format without underscore (e.g. Vietcombank NAPAS stripping '_')
        with self.app.app_context():
            b_obj = Booking.query.filter_by(booking_code=booking_code).first()
            tx = PaymentTransaction.query.filter_by(booking_id=b_obj.id).first()
            self.assertEqual(tx.status, "VERIFIED")
            self.assertEqual(tx.bank_reference, "FT2026OK01")
            tbl2 = Table.query.filter_by(table_number="T04").first()
            b2 = Booking(
                booking_code="AN8F3A1B",
                customer_name="Lê Bank Memo",
                customer_phone="0905123456",
                customer_email="memo@example.com",
                table_id=tbl2.id,
                booking_date=future_dt,
                time_slot="20:00-22:00",
                party_size=2,
                deposit_amount=100000,
                booking_status="HOLDING",
                payment_status="PENDING",
                hold_expires_at=vn_now_naive() + timedelta(minutes=15),
            )
            db.session.add(b2)
            db.session.flush()
            db.session.add(
                PaymentTransaction(
                    booking_id=b2.id,
                    transaction_code="ANNAM_AN8F3A1B_OLD",
                    provider="VIETQR",
                    amount=100000,
                    status="EXPIRED",
                )
            )
            db.session.commit()

        concat_body = json.dumps(
            {"content": "MBVCB.ANNAMAN8F3A1B.CT", "transferAmount": 100000, "referenceCode": "FTCONCAT02"}
        ).encode()
        concat_sig = hmac.new(b"test-webhook-secret-xyz", concat_body, hashlib.sha256).hexdigest()
        wh_concat = self.client.post(
            "/api/client/payments/webhook",
            data=concat_body,
            content_type="application/json",
            headers={"X-Webhook-Signature": concat_sig},
        )
        self.assertEqual(wh_concat.status_code, 200)
        self.assertEqual(wh_concat.get_json()["booking_code"], "AN8F3A1B")

        status_concat = self.client.get("/api/client/bookings/AN8F3A1B/status")
        self.assertTrue(status_concat.get_json()["is_paid"])
        self.assertEqual(status_concat.get_json()["payment_status"], "PAID")

    def test_auto_release_expired_holds(self):
        """Verify expired 15-minute holds release tables and expire transactions."""
        with self.app.app_context():
            tbl = Table.query.filter_by(table_number="VIP-01").first()
            tbl.status = "HOLDING"
            booking = Booking(
                booking_code="EXPIRED01",
                customer_name="Trần Hết Hạn",
                customer_phone="0988776655",
                customer_email="expired@example.com",
                table_id=tbl.id,
                party_size=4,
                booking_date=vn_today_str(),
                time_slot="12:00-14:00",
                deposit_amount=100000,
                booking_status="HOLDING",
                payment_status="PENDING",
                hold_expires_at=vn_now_naive() - timedelta(minutes=5),
            )
            db.session.add(booking)
            db.session.flush()
            db.session.add(
                PaymentTransaction(
                    booking_id=booking.id,
                    transaction_code="ANNAM_EXPIRED01",
                    provider="VIETQR",
                    amount=100000,
                    paid_amount=0.0,
                    status="PENDING",
                )
            )
            db.session.commit()

            released = release_expired_holds()
            self.assertGreaterEqual(released, 1)
            db.session.refresh(tbl)
            db.session.refresh(booking)
            self.assertEqual(tbl.status, "AVAILABLE")
            self.assertEqual(booking.booking_status, "CANCELLED")
            tx = PaymentTransaction.query.filter_by(booking_id=booking.id).first()
            self.assertEqual(tx.status, "EXPIRED")

    def test_reminder_scheduler_two_hour_window_and_idempotency(self):
        """Verify 2-hour & 5-minute reminders, close-booking 30m 2h-skip/5m-keep, and urgent skip."""
        vn_tz = timezone(timedelta(hours=7))
        future_dt = (datetime.now(vn_tz) + timedelta(days=3)).strftime("%Y-%m-%d")
        target_start = datetime.strptime(f"{future_dt} 18:00", "%Y-%m-%d %H:%M").replace(tzinfo=vn_tz)

        with self.app.app_context():
            tbl1 = Table.query.filter_by(table_number="T01").first()
            tbl2 = Table.query.filter_by(table_number="T02").first()
            tbl3 = Table.query.filter_by(table_number="T03").first()

            b_normal = Booking(
                booking_code="REMIND01",
                customer_name="Phạm Nhắc Hẹn",
                customer_phone="0909888777",
                customer_email="remind@example.com",
                table_id=tbl1.id,
                booking_date=future_dt,
                time_slot="18:00-20:00",
                party_size=4,
                deposit_amount=100000,
                payment_status="PAID",
                booking_status="CONFIRMED",
            )
            apply_booking_reminder_policy(b_normal, reference_time_vn=target_start - timedelta(hours=5))

            b_close = Booking(
                booking_code="REMIND30M",
                customer_name="Nguyễn Sát Giờ",
                customer_phone="0909888778",
                customer_email="close@example.com",
                table_id=tbl2.id,
                booking_date=future_dt,
                time_slot="18:00-20:00",
                party_size=2,
                deposit_amount=100000,
                payment_status="PAID",
                booking_status="CONFIRMED",
            )
            apply_booking_reminder_policy(b_close, reference_time_vn=target_start - timedelta(minutes=30))

            b_urgent = Booking(
                booking_code="REMIND03M",
                customer_name="Trần Đặt Gấp",
                customer_phone="0909888779",
                customer_email="urgent@example.com",
                table_id=tbl3.id,
                booking_date=future_dt,
                time_slot="18:00-20:00",
                party_size=2,
                deposit_amount=100000,
                payment_status="PAID",
                booking_status="CONFIRMED",
            )
            apply_booking_reminder_policy(b_urgent, reference_time_vn=target_start - timedelta(minutes=3))

            self.assertEqual(b_normal.reminder_2h_status, "PENDING")
            self.assertEqual(b_normal.reminder_15m_status, "PENDING")
            self.assertEqual(b_close.reminder_2h_status, "SKIPPED")
            self.assertEqual(b_close.reminder_15m_status, "PENDING")
            self.assertEqual(b_urgent.reminder_2h_status, "SKIPPED")
            self.assertEqual(b_urgent.reminder_15m_status, "SKIPPED")

            db.session.add_all([b_normal, b_close, b_urgent])
            db.session.commit()

            # Verify 5-minute HTML template copy uses "5 phút"
            rendered_5m_html = email_service._build_reminder_html(
                b_normal,
                subtitle="Bàn và món ăn của Quý khách đã sẵn sàng trong 5 phút nữa",
                badge_text="NHẮC HẸN TRƯỚC 5 PHÚT",
                intro_text="Chỉ còn khoảng <strong>5 phút nữa</strong> là đến giờ nhận bàn.",
            )
            self.assertIn("5 phút", rendered_5m_html)

        sent_calls = []

        def fake_send(*args, **kwargs):
            code = args[0].booking_code if args and hasattr(args[0], "booking_code") else kwargs.get("booking_code")
            rtype = kwargs.get("reminder_type", "2H")
            sent_calls.append((code, rtype))
            return True

        with patch("backend.system.utils.reminder_scheduler.email_service.send_booking_reminder", side_effect=fake_send):
            # 3 hours out: nothing sent
            early = scan_and_send_booking_reminders(self.app, now_override=target_start - timedelta(hours=3))
            self.assertEqual(early, 0)
            self.assertEqual(len(sent_calls), 0)

            # 90 minutes out: only REMIND01 gets 2H reminder; REMIND30M skipped 2H, REMIND03M skipped both
            hit_2h = scan_and_send_booking_reminders(self.app, now_override=target_start - timedelta(minutes=90))
            self.assertGreaterEqual(hit_2h, 1)
            self.assertIn(("REMIND01", "2H"), sent_calls)
            self.assertNotIn(("REMIND30M", "2H"), sent_calls)
            self.assertNotIn(("REMIND03M", "2H"), sent_calls)

            # 80 minutes out: idempotent (no duplicate 2H)
            prev = len(sent_calls)
            dup_2h = scan_and_send_booking_reminders(self.app, now_override=target_start - timedelta(minutes=80))
            self.assertEqual(dup_2h, 0)
            self.assertEqual(len(sent_calls), prev)

            # 12 minutes out: outside 5-minute window -> nothing sent
            mid_12 = scan_and_send_booking_reminders(self.app, now_override=target_start - timedelta(minutes=12))
            self.assertEqual(mid_12, 0)

            # 4 minutes out: REMIND01 and REMIND30M receive 5M reminder; REMIND03M receives nothing
            hit_5m = scan_and_send_booking_reminders(self.app, now_override=target_start - timedelta(minutes=4))
            self.assertGreaterEqual(hit_5m, 2)
            self.assertIn(("REMIND01", "5M"), sent_calls)
            self.assertIn(("REMIND30M", "5M"), sent_calls)
            self.assertNotIn(("REMIND03M", "5M"), sent_calls)

            # 2 minutes out: idempotent (no duplicate 5M)
            prev_5 = len(sent_calls)
            dup_5m = scan_and_send_booking_reminders(self.app, now_override=target_start - timedelta(minutes=2))
            self.assertEqual(dup_5m, 0)
            self.assertEqual(len(sent_calls), prev_5)

        with self.app.app_context():
            b1 = Booking.query.filter_by(booking_code="REMIND01").first()
            b2 = Booking.query.filter_by(booking_code="REMIND30M").first()
            b3 = Booking.query.filter_by(booking_code="REMIND03M").first()
            self.assertTrue(b1.reminder_sent)
            self.assertEqual(b1.reminder_2h_status, "SENT")
            self.assertTrue(b1.reminder_15m_sent)
            self.assertEqual(b1.reminder_15m_status, "SENT")
            self.assertFalse(b2.reminder_sent)
            self.assertEqual(b2.reminder_2h_status, "SKIPPED")
            self.assertTrue(b2.reminder_15m_sent)
            self.assertEqual(b2.reminder_15m_status, "SENT")
            self.assertFalse(b3.reminder_sent)
            self.assertEqual(b3.reminder_2h_status, "SKIPPED")
            self.assertFalse(b3.reminder_15m_sent)
            self.assertEqual(b3.reminder_15m_status, "SKIPPED")

    def test_reviews_contact_reschedule_and_cancel(self):
        """Verify client review verification, NULL contact optional fields, reschedule, and cancel."""
        with self.app.app_context():
            b = Booking.query.filter_by(booking_status="CONFIRMED").first()
            b.reminder_sent = True
            db.session.commit()
            b_code, b_phone, expected_area = b.booking_code, b.customer_phone, b.table.area

        r_rev = self.client.post(
            "/api/client/reviews",
            json={
                "customer_name": "Khách Test Review",
                "booking_code": b_code,
                "rating": 5,
                "comment": "Cơm niêu cháy giòn ngon tuyệt vời!",
            },
        )
        self.assertEqual(r_rev.status_code, 201)
        rev = r_rev.get_json()["review"]
        self.assertTrue(rev["is_verified"])
        self.assertEqual(rev["area"], expected_area)

        r_msg = self.client.post(
            "/api/client/contact",
            json={
                "name": "Trần Thị Liên Hệ",
                "phone": "0912345678",
                "email": "",
                "topic": "Đặt tiệc đoàn",
                "message": "   ",
            },
        )
        self.assertEqual(r_msg.status_code, 201)
        with self.app.app_context():
            cm = ContactMessage.query.filter_by(phone="0912345678").first()
            self.assertIsNone(cm.email)
            self.assertIsNone(cm.message)

        vn_tz = timezone(timedelta(hours=7))
        new_date = (datetime.now(vn_tz) + timedelta(days=4)).strftime("%Y-%m-%d")
        r_resched = self.client.patch(
            f"/api/client/bookings/{b_code}/reschedule",
            json={"phone": b_phone, "booking_date": new_date, "time_slot": "20:00-22:00"},
        )
        self.assertEqual(r_resched.status_code, 200)
        with self.app.app_context():
            b_refreshed = Booking.query.filter_by(booking_code=b_code).first()
            self.assertFalse(b_refreshed.reminder_sent)

        r_cancel = self.client.post(f"/api/client/bookings/{b_code}/cancel", json={"phone": b_phone})
        self.assertEqual(r_cancel.status_code, 200)
        self.assertEqual(r_cancel.get_json()["booking"]["booking_status"], "CANCELLED")

    def test_rbac_and_staff_operations(self):
        """Verify strict Staff vs Admin RBAC and staff operational flow."""
        self.client.post("/admin/login", data={"username": "staff", "password": "Staff@123"}, follow_redirects=True)
        for url in ["/admin/bookings", "/admin/floor-map", "/admin/preorders", "/admin/menu", "/admin/statistics"]:
            resp = self.client.get(url)
            self.assertEqual(resp.status_code, 200)
            resp.close()

        logs_resp = self.client.get("/admin/logs", follow_redirects=False)
        self.assertEqual(logs_resp.status_code, 302)

        # STAFF can READ menu & tables, but MUST get 403 on menu CRUD/toggle, table CRUD, analytics, logs, users, contacts
        self.assertEqual(self.client.get("/api/admin/menu").status_code, 200)
        self.assertEqual(self.client.get("/api/staff/menu").status_code, 200)
        self.assertEqual(self.client.get("/api/staff/tables").status_code, 200)

        with self.app.app_context():
            first_menu_id = MenuItem.query.first().id
            first_table_id = Table.query.first().id
            tbl = Table.query.filter_by(table_number="T03").first()

        self.assertEqual(
            self.client.post("/api/admin/menu", json={"name": "Hack Món", "category": "Món cá", "price": 50000}).status_code,
            403,
        )
        self.assertEqual(
            self.client.put(f"/api/admin/menu/{first_menu_id}", json={"price": 1}).status_code,
            403,
        )
        self.assertEqual(self.client.delete(f"/api/admin/menu/{first_menu_id}").status_code, 403)
        self.assertEqual(self.client.post(f"/api/admin/menu/{first_menu_id}/toggle").status_code, 403)
        self.assertEqual(
            self.client.post("/admin/menu/add", data={"name": "Hack", "price": "1000"}, follow_redirects=False).status_code,
            302,
        )
        self.assertEqual(
            self.client.post(f"/admin/menu/{first_menu_id}/toggle", follow_redirects=False).status_code,
            302,
        )

        self.assertEqual(
            self.client.post("/api/admin/tables", json={"table_number": "NEW99", "area": "Sảnh chính", "capacity": 4}).status_code,
            403,
        )
        self.assertEqual(
            self.client.put(f"/api/admin/tables/{first_table_id}", json={"capacity": 20}).status_code,
            403,
        )
        self.assertEqual(self.client.delete(f"/api/admin/tables/{first_table_id}").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/statistics").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/logs").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/users").status_code, 403)
        self.assertEqual(self.client.get("/api/admin/contacts").status_code, 403)

        with self.app.app_context():
            tbl = Table.query.filter_by(table_number="T03").first()
            booking = Booking(
                booking_code="OPTEST01",
                customer_name="Võ Văn Thao",
                customer_phone="0912345678",
                customer_email="thao.vo@example.com",
                table_id=tbl.id,
                party_size=4,
                booking_date=vn_today_str(),
                time_slot="18:00-20:00",
                deposit_amount=150000,
                booking_status="HOLDING",
                payment_status="PENDING",
                hold_expires_at=vn_now_naive() + timedelta(minutes=15),
            )
            db.session.add(booking)
            db.session.commit()
            booking_id = booking.id

        self.client.post(f"/admin/bookings/{booking_id}/confirm-deposit", follow_redirects=True)
        captured_notes = []
        orig_manual = email_service.send_manual_booking_reminder

        def spy_manual(bkg, custom_note=None, staff_name="Nhân viên"):
            captured_notes.append((bkg.booking_code, custom_note, staff_name))
            return orig_manual(bkg, custom_note=custom_note, staff_name=staff_name)

        with patch.object(email_service, "send_manual_booking_reminder", side_effect=spy_manual):
            r_remind = self.client.post(
                f"/api/staff/bookings/{booking_id}/remind",
                json={"note": "Bàn đã chuẩn bị sẵn, quý khách vui lòng đến đúng giờ."},
            )
        self.assertEqual(r_remind.status_code, 200)
        rem_json = r_remind.get_json()
        self.assertTrue(rem_json["success"])
        self.assertTrue(bool(rem_json.get("reminded_at")))
        self.assertEqual(len(captured_notes), 1)
        self.assertIn("chuẩn bị sẵn", captured_notes[0][1])

        # Anti-spam: second click within 60 seconds MUST return 429
        r_remind_spam = self.client.post(f"/api/staff/bookings/{booking_id}/remind", json={"note": "Spam"})
        self.assertEqual(r_remind_spam.status_code, 429)

        with self.app.app_context():
            manual_log = SystemLog.query.filter_by(booking_id=booking_id, action="MANUAL_REMINDER_SENT").first()
            self.assertIsNotNone(manual_log)
            self.assertIn("chuẩn bị sẵn", manual_log.details)

        self.client.post(f"/admin/bookings/{booking_id}/checkin", follow_redirects=True)
        self.client.post(f"/admin/bookings/{booking_id}/complete", follow_redirects=True)

        with self.app.app_context():
            b = db.session.get(Booking, booking_id)
            self.assertEqual(b.payment_status, "PAID")
            self.assertEqual(b.booking_status, "COMPLETED")
            self.assertEqual(b.table.status, "AVAILABLE")
            dishes, count = KitchenStaffService.get_preorders_summary(vn_today_str())
            self.assertIsInstance(dishes, list)
            self.assertIsInstance(count, int)

        self.client.get("/admin/logout")
        self.client.post("/admin/login", data={"username": "admin", "password": "Admin@123"}, follow_redirects=True)
        adm_logs = self.client.get("/admin/logs")
        self.assertEqual(adm_logs.status_code, 200)
        adm_logs.close()
        self.assertEqual(self.client.get("/api/admin/statistics").status_code, 200)

        with self.app.app_context():
            self.assertGreater(SystemLog.query.count(), 0)

    def test_ai_services_and_admin_crud_analytics(self):
        """Verify AI recommender/predictor and Admin table/booking/menu/analytics APIs."""
        login_res = self.client.post("/api/admin/login", json={"username": "admin", "password": "Admin@123"})
        self.assertEqual(login_res.status_code, 200)

        with self.app.app_context():
            tables = [t.to_dict() for t in Table.query.all()]
            recs = SeatingRecommenderService.recommend(tables, guest_count=4, preferred_zone="Sảnh chính")
            self.assertTrue(len(recs) > 0)
            forecast = OccupancyPredictorService.predict_day("2026-11-20", len(tables), [])
            self.assertTrue(len(forecast["hourly_forecast"]) > 0)
            stats = AdminService.get_statistics()
            self.assertIn("occupancy_rate", stats)
            used_table_id = Table.query.filter_by(table_number="T02").first().id

        # Table CRUD + 409 guard
        r_tbl = self.client.post("/api/admin/tables", json={"table_number": "TST99", "area": "Sân thượng", "capacity": 8})
        self.assertEqual(r_tbl.status_code, 201)
        new_tbl_id = r_tbl.get_json()["table"]["id"]

        r_upd = self.client.put(f"/api/admin/tables/{new_tbl_id}", json={"capacity": 10, "zone": "Ban công"})
        self.assertEqual(r_upd.status_code, 200)
        self.assertEqual(r_upd.get_json()["table"]["area"], "Ban công")

        r_del = self.client.delete(f"/api/admin/tables/{new_tbl_id}")
        self.assertEqual(r_del.status_code, 200)

        r_del_used = self.client.delete(f"/api/admin/tables/{used_table_id}")
        self.assertEqual(r_del_used.status_code, 409)

        # Admin Menu Item & Analytics endpoints
        r_menu = self.client.post("/api/admin/menu", json={"name": "Canh Chua Cá Lóc Test", "category": "Món Canh", "price": 85000})
        self.assertEqual(r_menu.status_code, 201)

        r_stats = self.client.get("/api/admin/statistics?period=30d")
        self.assertEqual(r_stats.status_code, 200)
        st = r_stats.get_json()["statistics"]
        self.assertIn("daily_series", st)
        self.assertIn("weekly_rows", st)
        self.assertIn("conversion_rate", st)

    def test_vn_timezone_table_sync_past_cleanup_and_cache_headers(self):
        """Verify VN timezone table sync, past-day auto-cleanup, maintenance lock, and cache headers."""
        login_res = self.client.post("/api/admin/login", json={"username": "admin", "password": "Admin@123"})
        self.assertEqual(login_res.status_code, 200)

        with self.app.app_context():
            # Simulate drifted static Table.status + an overdue past-day OCCUPIED booking
            drifted = Table.query.filter_by(table_number="T01").first()
            drifted.status = "OCCUPIED"
            past_date = (datetime.now(VN_TZ).date() - timedelta(days=2)).strftime("%Y-%m-%d")
            past_booking = Booking(
                booking_code="PAST9901",
                customer_name="Khách Quá Ngày",
                customer_phone="0909111222",
                customer_email="past@example.com",
                table_id=drifted.id,
                party_size=2,
                booking_date=past_date,
                time_slot="18:00-20:00",
                deposit_amount=100000,
                booking_status="OCCUPIED",
                payment_status="PAID",
            )
            maint_tbl = Table.query.filter_by(table_number="T02").first()
            maint_tbl.status = "MAINTENANCE"

            # Future booking on T04 should NOT flip Table.status when viewing live "Khung giờ hiện tại"
            future_tbl = Table.query.filter_by(table_number="T04").first()
            future_date = (datetime.now(VN_TZ).date() + timedelta(days=5)).strftime("%Y-%m-%d")
            future_booking = Booking(
                booking_code="FUT5501",
                customer_name="Khách Tương Lai",
                customer_phone="0909333444",
                customer_email="future@example.com",
                table_id=future_tbl.id,
                party_size=2,
                booking_date=future_date,
                time_slot="18:00-20:00",
                deposit_amount=100000,
                booking_status="CONFIRMED",
                payment_status="PAID",
            )
            db.session.add_all([past_booking, future_booking])
            db.session.commit()

        # Default /api/admin/tables call (no date/slot) must close past booking, free T01, keep T02 MAINTENANCE,
        # and ensure every RESERVED/OCCUPIED card has matching booking metadata
        r_live = self.client.get("/api/admin/tables")
        self.assertEqual(r_live.status_code, 200)
        payload = r_live.get_json()
        self.assertEqual(payload["meta"]["timezone"], "Asia/Ho_Chi_Minh")
        self.assertEqual(payload["meta"]["effective_date"], vn_today_str())

        by_num = {t["table_number"]: t for t in payload["tables"]}
        self.assertEqual(by_num["T01"]["slot_effective_status"], "AVAILABLE")
        self.assertEqual(by_num["T02"]["slot_effective_status"], "MAINTENANCE")
        self.assertEqual(by_num["T04"]["slot_effective_status"], "AVAILABLE")
        for t in payload["tables"]:
            if t["slot_effective_status"] in ("RESERVED", "HOLDING", "OCCUPIED"):
                self.assertTrue(bool(t["current_booking_code"]))
            else:
                self.assertFalse(bool(t["current_booking_code"]))

        with self.app.app_context():
            closed_past = Booking.query.filter_by(booking_code="PAST9901").first()
            self.assertEqual(closed_past.booking_status, "COMPLETED")
            # Reset T02 back to AVAILABLE so cleanup doesn't affect other callers
            Table.query.filter_by(table_number="T02").first().status = "AVAILABLE"
            db.session.commit()

        # Staff manual table status update must persist and reflect in both /api/staff/tables and /api/admin/tables
        with self.app.app_context():
            t05_id = Table.query.filter_by(table_number="T05").first().id
        r_staff_upd = self.client.patch(f"/api/staff/tables/{t05_id}/status", json={"status": "OCCUPIED"})
        self.assertEqual(r_staff_upd.status_code, 200)
        staff_tbls = {t["table_number"]: t for t in self.client.get("/api/staff/tables").get_json()["tables"]}
        admin_tbls = {t["table_number"]: t for t in self.client.get("/api/admin/tables").get_json()["tables"]}
        self.assertEqual(staff_tbls["T05"]["status"], "OCCUPIED")
        self.assertEqual(admin_tbls["T05"]["slot_effective_status"], "OCCUPIED")
        self.client.patch(f"/api/staff/tables/{t05_id}/status", json={"status": "AVAILABLE"})

        # Querying the explicit future date + slot MUST show T04 as RESERVED with FUT5501
        r_future = self.client.get(f"/api/admin/tables?date={future_date}&slot=18:00-20:00")
        self.assertEqual(r_future.status_code, 200)
        fut_map = {t["table_number"]: t for t in r_future.get_json()["tables"]}
        self.assertEqual(fut_map["T04"]["slot_effective_status"], "RESERVED")
        self.assertEqual(fut_map["T04"]["current_booking_code"], "FUT5501")

        # Static image caching header check (Cache-Control: public, max-age=86400)
        r_qr = self.client.get("/QR.jpg")
        self.assertEqual(r_qr.status_code, 200)
        self.assertIn("max-age=86400", r_qr.headers.get("Cache-Control", ""))
        self.assertIn("public", r_qr.headers.get("Cache-Control", ""))
        r_qr.close()

    def test_canonical_23_table_migration_remaps_legacy_bookings(self):
        """Verify idempotent migration remaps legacy SC-09/VIP-05 bookings without FK loss."""
        with self.app.app_context():
            old_sc9 = Table(table_number="SC-09", area="Sảnh chính", capacity=8, shape="rect", status="AVAILABLE")
            old_vip5 = Table(table_number="VIP-05", area="Phòng VIP", capacity=12, shape="rect", status="AVAILABLE")
            db.session.add_all([old_sc9, old_vip5])
            db.session.flush()

            b_sc9 = Booking(
                booking_code="MIGSC09",
                customer_name="Khách Cũ SC-09",
                customer_phone="0911000909",
                customer_email="sc09@example.com",
                table_id=old_sc9.id,
                booking_date="2025-05-01",
                time_slot="12:00-14:00",
                party_size=6,
                deposit_amount=100000,
                booking_status="COMPLETED",
                payment_status="PAID",
            )
            b_vip5 = Booking(
                booking_code="MIGVIP05",
                customer_name="Khách Cũ VIP-05",
                customer_phone="0911000505",
                customer_email="vip05@example.com",
                table_id=old_vip5.id,
                booking_date="2027-02-15",
                time_slot="18:00-20:00",
                party_size=10,
                deposit_amount=100000,
                booking_status="CONFIRMED",
                payment_status="PAID",
            )
            db.session.add_all([b_sc9, b_vip5])
            db.session.commit()

            res1 = sync_canonical_23_tables(self.app, create_backup=False)
            self.assertTrue(res1["changed"])
            self.assertEqual(res1["removed_tables"], 2)
            self.assertEqual(res1["remapped_bookings"], 2)
            self.assertEqual(Table.query.count(), 23)
            self.assertIsNone(Table.query.filter_by(table_number="SC-09").first())
            self.assertIsNone(Table.query.filter_by(table_number="VIP-05").first())

            migrated_sc9 = Booking.query.filter_by(booking_code="MIGSC09").first()
            migrated_vip5 = Booking.query.filter_by(booking_code="MIGVIP05").first()
            self.assertEqual(migrated_sc9.table.table_number, "T05")
            self.assertEqual(migrated_vip5.table.table_number, "VIP-02")

            # Second run must be idempotent
            res2 = sync_canonical_23_tables(self.app, create_backup=False)
            self.assertFalse(res2["changed"])

    def test_sepay_webhook_auth_variants_and_acb_content_extraction(self):
        """Verify SePay webhook header auth variants and real ACB payload parsing."""
        secret = os.environ["PAYMENT_WEBHOOK_SECRET"]
        future_dt = (datetime.now(VN_TZ) + timedelta(days=2)).strftime("%Y-%m-%d")

        with self.app.app_context():
            tbl = Table.query.filter_by(table_number="T01").first()
            booking = Booking(
                booking_code="AN401603",
                customer_name="Lê ACB SePay",
                customer_phone="0911223344",
                customer_email="acb@example.com",
                table_id=tbl.id,
                booking_date=future_dt,
                time_slot="18:00-20:00",
                party_size=2,
                deposit_amount=100000,
                booking_status="HOLDING",
                payment_status="PENDING",
                hold_expires_at=vn_now_naive() + timedelta(minutes=15),
            )
            db.session.add(booking)
            db.session.commit()

        # Invalid secret returns 401
        r_401 = self.client.post(
            "/api/payments/sepay-webhook",
            json={"content": "ANNAMAN401603", "transferAmount": 100000, "transferType": "in"},
            headers={"Authorization": "Apikey wrong-key"},
        )
        self.assertEqual(r_401.status_code, 401)

        # Valid auth variants across both endpoints (with idempotent duplicate checks)
        header_variants = [
            ("/api/payments/sepay-webhook", {"Authorization": f"Apikey {secret}"}),
            ("/api/client/payments/sepay-webhook", {"Authorization": f"ApiKey {secret}"}),
            ("/api/payments/sepay-webhook", {"Authorization": f"Bearer {secret}"}),
            ("/api/client/payments/sepay-webhook", {"Authorization": secret}),
            ("/api/payments/sepay-webhook", {"X-Api-Key": secret}),
            ("/api/client/payments/sepay-webhook", {"X-Webhook-Secret": secret}),
            ("/api/payments/sepay-webhook", {"X-Signature": secret}),
        ]
        acb_payload = {
            "id": 998877,
            "gateway": "ACB",
            "transferType": "in",
            "transferAmount": 100000,
            "referenceCode": "6321MSCBDLB79A4D",
            "content": "ANNAMAN401603 GD 6321MSCBDLB79A4D 171126-23:04:17",
        }
        for endpoint, hdrs in header_variants:
            res = self.client.post(endpoint, json=acb_payload, headers=hdrs)
            self.assertEqual(res.status_code, 200, f"Failed for {endpoint} with {hdrs}")
            self.assertTrue(res.get_json()["success"])

        with self.app.app_context():
            b = Booking.query.filter_by(booking_code="AN401603").first()
            self.assertEqual(b.payment_status, "PAID")
            self.assertEqual(b.booking_status, "CONFIRMED")

            # Also verify ACB "QR - ANNAMAN56CA27 ..." prefix format with 4,000d deposit
            tbl2 = Table.query.filter_by(table_number="T02").first()
            b2 = Booking(
                booking_code="AN56CA27",
                customer_name="Lê ACB QR Prefix",
                customer_phone="0911223355",
                customer_email="acbqr@example.com",
                table_id=tbl2.id,
                booking_date=future_dt,
                time_slot="20:00-22:00",
                party_size=2,
                deposit_amount=4000,
                booking_status="HOLDING",
                payment_status="PENDING",
                hold_expires_at=vn_now_naive() + timedelta(minutes=15),
            )
            db.session.add(b2)
            db.session.commit()

        qr_prefix_payload = {
            "id": 998888,
            "gateway": "ACB",
            "transferType": "in",
            "transferAmount": 4000,
            "referenceCode": "6328ICBVC2UA3HUW",
            "content": "QR - ANNAMAN56CA27 GD 6328ICBVC2UA3HUW 241126-23:59:05",
        }
        r_qr_acb = self.client.post(
            "/api/payments/sepay-webhook",
            json=qr_prefix_payload,
            headers={"Authorization": f"Apikey {secret}"},
        )
        self.assertEqual(r_qr_acb.status_code, 200)
        self.assertEqual(r_qr_acb.get_json()["booking_code"], "AN56CA27")
        with self.app.app_context():
            b2_done = Booking.query.filter_by(booking_code="AN56CA27").first()
            self.assertEqual(b2_done.payment_status, "PAID")
            self.assertEqual(b2_done.booking_status, "CONFIRMED")

    def test_09_time_slots_and_top10_menu_items(self):
        """Verify standardized non-overlapping time slots and Top 10 pre-ordered dishes API."""
        from backend.system.config.system_constants import STANDARD_TIME_SLOTS
        from backend.system.models.base_models import Booking, BookingItem, MenuItem, Table

        self.assertEqual(
            STANDARD_TIME_SLOTS,
            [
                "08:00-10:00",
                "10:00-12:00",
                "12:00-14:00",
                "14:00-16:00",
                "16:00-18:00",
                "18:00-20:00",
                "20:00-22:00",
            ],
        )

        future_dt = (vn_now_naive() + timedelta(days=5)).strftime("%Y-%m-%d")
        with self.app.app_context():
            tbl = Table.query.first()
            tbl_id = tbl.id
            menus = MenuItem.query.limit(11).all()
            self.assertGreaterEqual(len(menus), 6)

            # Reject legacy overlapping slot 11:00-13:00
            r_bad_slot = self.client.post(
                "/api/client/bookings",
                json={
                    "table_id": tbl_id,
                    "booking_date": future_dt,
                    "time_slot": "11:00-13:00",
                    "party_size": 2,
                    "customer_name": "Test Slot",
                    "customer_phone": "0909998877",
                    "customer_email": "slot@example.com",
                    "items": [],
                },
            )
            self.assertEqual(r_bad_slot.status_code, 400)

            # Seed CONFIRMED booking vs CANCELLED booking for Top 10 stats
            b_ok = Booking(
                booking_code="TOP10OK1",
                customer_name="Khách Hợp Lệ",
                customer_phone="0901112233",
                customer_email="valid@example.com",
                table_id=tbl_id,
                booking_date=future_dt,
                time_slot="12:00-14:00",
                party_size=4,
                deposit_amount=200000,
                booking_status="CONFIRMED",
                payment_status="PAID",
            )
            b_cancel = Booking(
                booking_code="TOP10CN1",
                customer_name="Khách Đã Hủy",
                customer_phone="0901112244",
                customer_email="cancel@example.com",
                table_id=tbl_id,
                booking_date=future_dt,
                time_slot="14:00-16:00",
                party_size=4,
                deposit_amount=200000,
                booking_status="CANCELLED",
                payment_status="REFUNDED",
            )
            db.session.add_all([b_ok, b_cancel])
            db.session.flush()

            for idx, m in enumerate(menus):
                db.session.add(
                    BookingItem(
                        booking_id=b_ok.id,
                        menu_item_id=m.id,
                        quantity=12 - idx,
                        unit_price=m.price,
                        subtotal=m.price * (12 - idx),
                    )
                )
            # Huge quantity on CANCELLED booking must NOT pollute Top 10
            db.session.add(
                BookingItem(
                    booking_id=b_cancel.id,
                    menu_item_id=menus[-1].id,
                    quantity=999,
                    unit_price=menus[-1].price,
                    subtotal=menus[-1].price * 999,
                )
            )
            db.session.commit()

        # Login as admin and check /api/admin/statistics
        self.client.post("/admin/login", data={"username": "admin", "password": "Admin@123"}, follow_redirects=True)
        r_stats = self.client.get("/api/admin/statistics")
        self.assertEqual(r_stats.status_code, 200)
        stats_json = r_stats.get_json()
        self.assertTrue(stats_json["success"])
        stats_payload = stats_json.get("statistics") or stats_json.get("stats")
        top_items = stats_payload["top_items"]
        self.assertLessEqual(len(top_items), 10)
        self.assertGreater(len(top_items), 0)
        self.assertIn("rank", top_items[0])
        self.assertIn("category", top_items[0])
        self.assertIn("total_qty", top_items[0])
        self.assertIn("total_amount", top_items[0])
        self.assertEqual(top_items[0]["rank"], 1)
        # Ensure cancelled booking's 999 qty didn't push menus[-1] to rank 1
        self.assertLess(top_items[0]["total_qty"], 999)


if __name__ == "__main__":
    unittest.main()

