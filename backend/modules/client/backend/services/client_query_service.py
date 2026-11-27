"""Client Read-Only & Public Inquiry Query Service (Tables, Menu Catalog, Lookup, Reviews, Contact)."""

import re

from backend.database.connection import db
from backend.system.models import Table, MenuItem, Booking, Review, ContactMessage, PaymentTransaction
from backend.system.config.system_constants import (
    STATUS_HOLDING,
    STATUS_CONFIRMED,
    STATUS_OCCUPIED,
    STATUS_COMPLETED,
    STATUS_CANCELLED,
    PAYMENT_PAID,
    TABLE_MAINTENANCE,
    TABLE_RESERVED,
    STANDARD_TIME_SLOTS,
)
from backend.system.middleware.hold_middleware import release_expired_holds
from backend.system.utils.time_utils import vn_now_naive, vn_today_str
from backend.modules.ai.services.seating_service import SeatingRecommenderService

VN_PHONE_REGEX = re.compile(r'^(0|\+84)[0-9]{9,10}$')
EMAIL_REGEX = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')


def normalize_phone(phone: str) -> str:
    return re.sub(r'[\s\-\.]', '', (phone or '').strip())


class ClientQueryService:
    """Service providing read-only slot availability, digital menu, and lookup queries."""

    @staticmethod
    def get_slot_tables(booking_date: str, time_slot: str):
        """Get table list with real-time status mapped to requested date & slot."""
        release_expired_holds()
        target_date = (booking_date or vn_today_str()).strip()
        target_slot = (time_slot or STANDARD_TIME_SLOTS[0]).strip()
        tables = Table.query.order_by(Table.id.asc()).all()

        active_bookings = Booking.query.filter(
            Booking.booking_date == target_date,
            Booking.time_slot == target_slot,
            Booking.booking_status.in_([STATUS_HOLDING, STATUS_CONFIRMED, STATUS_OCCUPIED]),
        ).all()

        slot_status_map = {}
        for booking in active_bookings:
            if booking.booking_status == STATUS_HOLDING:
                if not booking.is_hold_expired():
                    slot_status_map[booking.table_id] = {
                        'status': STATUS_HOLDING,
                        'booking_code': booking.booking_code,
                        'customer_name': (booking.customer_name or '?')[:1] + "***",
                    }
            elif booking.booking_status in [STATUS_CONFIRMED, STATUS_OCCUPIED]:
                slot_status_map[booking.table_id] = {
                    'status': STATUS_OCCUPIED if booking.booking_status == STATUS_OCCUPIED else TABLE_RESERVED,
                    'booking_code': booking.booking_code,
                    'customer_name': booking.customer_name,
                }

        results = []
        for table in tables:
            t_dict = table.to_dict()
            if table.id in slot_status_map:
                t_dict['status'] = slot_status_map[table.id]['status']
                t_dict['current_booking'] = slot_status_map[table.id]
            else:
                # Slot availability depends strictly on bookings/holds for (date, time_slot),
                # never stale static OCCUPIED/RESERVED/HOLDING values on the Table row.
                t_dict['status'] = TABLE_MAINTENANCE if table.status == TABLE_MAINTENANCE else 'AVAILABLE'
                t_dict['current_booking'] = None
            results.append(t_dict)
        return results

    @staticmethod
    def get_available_menu():
        """Retrieve available menu items serialized and grouped by category."""
        items = MenuItem.query.filter_by(is_available=True).order_by(
            MenuItem.category.asc(), MenuItem.price.asc()
        ).all()
        menu = [item.to_dict() for item in items]
        grouped = {}
        for item_dict in menu:
            grouped.setdefault(item_dict['category'], []).append(item_dict)
        return menu, grouped

    @staticmethod
    def get_booking_status(code_or_id):
        """Check payment, verification, and hold expiration status for VietQR polling."""
        release_expired_holds()
        if str(code_or_id).isdigit():
            booking = db.session.get(Booking, int(code_or_id))
        else:
            booking = Booking.query.filter_by(booking_code=str(code_or_id).strip().upper()).first()

        if not booking:
            return {'success': False, 'message': 'Không tìm thấy thông tin đặt bàn!'}, 404

        remaining_seconds = 0
        if booking.hold_expires_at:
            diff = (booking.hold_expires_at - vn_now_naive()).total_seconds()
            remaining_seconds = max(0, int(diff))

        tx_query = booking.transactions.order_by(
            PaymentTransaction.created_at.desc(),
            PaymentTransaction.id.desc(),
        )
        all_txs = tx_query.all() if booking.transactions else []
        latest_tx = all_txs[0] if all_txs else None
        has_verified_tx = any(tx.is_verified() for tx in all_txs) if all_txs else (booking.payment_status == PAYMENT_PAID)
        is_confirmed_state = booking.booking_status in (STATUS_CONFIRMED, STATUS_OCCUPIED, STATUS_COMPLETED)
        is_paid = (booking.payment_status == PAYMENT_PAID) and (has_verified_tx or is_confirmed_state) and is_confirmed_state

        return {
            'success': True,
            'booking_code': booking.booking_code,
            'payment_status': booking.payment_status,
            'booking_status': booking.booking_status,
            'is_paid': is_paid,
            'is_verified': has_verified_tx or is_confirmed_state,
            'is_expired': (booking.booking_status == STATUS_CANCELLED or (not is_paid and remaining_seconds <= 0)),
            'remaining_seconds': remaining_seconds,
            'transaction': latest_tx.to_dict() if latest_tx else None,
            'booking': booking.to_dict(),
        }, 200

    @staticmethod
    def search_bookings(query_text: str):
        """Search bookings by booking_code or customer_phone."""
        release_expired_holds()
        cleaned = (query_text or '').strip()
        if not cleaned:
            return None, 'Vui lòng cung cấp mã hoặc số điện thoại', 400

        bookings = Booking.query.filter(
            (Booking.booking_code.ilike(f"%{cleaned}%"))
            | (Booking.customer_phone.ilike(f"%{cleaned}%"))
        ).order_by(Booking.created_at.desc()).limit(50).all()
        return [b.to_dict() for b in bookings], None, 200

    @staticmethod
    def recommend_tables(data):
        """Recommend best available tables for date/slot and party size."""
        data = data if isinstance(data, dict) else {}
        booking_date = str(data.get('booking_date') or vn_today_str()).strip()
        time_slot = str(data.get('time_slot') or STANDARD_TIME_SLOTS[0]).strip()
        try:
            guest_count = int(data.get('guest_count') or data.get('party_size') or 2)
        except (TypeError, ValueError):
            return {'success': False, 'message': 'Số lượng khách không hợp lệ!'}, 400

        if guest_count < 1:
            return {'success': False, 'message': 'Số lượng khách phải lớn hơn 0!'}, 400

        preferred_zone = str(data.get('preferred_zone') or '').strip() or None
        if preferred_zone == 'ALL':
            preferred_zone = None
        preferences = data.get('preferences') or []
        if not isinstance(preferences, list):
            preferences = []

        all_tables = ClientQueryService.get_slot_tables(booking_date, time_slot)
        available = [t for t in all_tables if t.get('status') == 'AVAILABLE']
        if not available:
            return {
                'success': False,
                'message': 'Hiện không còn bàn trống nào trong khung giờ này. Vui lòng thử khung giờ khác!',
                'recommendations': [],
            }, 200

        candidate_tables = available
        zone_fallback_note = None
        if preferred_zone:
            zone_tables = [
                t for t in available
                if preferred_zone.lower() in str(t.get('area') or t.get('zone') or '').lower()
            ]
            zone_recs = SeatingRecommenderService.recommend(
                available_tables=zone_tables,
                guest_count=guest_count,
                preferences=preferences,
                preferred_zone=preferred_zone,
                top_k=3,
            ) if zone_tables else []
            if zone_recs:
                candidate_tables = zone_tables
            else:
                zone_fallback_note = f"Khu vực {preferred_zone} đã hết bàn phù hợp {guest_count} khách, hệ thống gợi ý bàn trống tối ưu ở khu vực khác."

        recommendations = SeatingRecommenderService.recommend(
            available_tables=candidate_tables,
            guest_count=guest_count,
            preferences=preferences,
            preferred_zone=preferred_zone,
            top_k=3,
        )
        if not recommendations:
            return {
                'success': False,
                'message': f'Không có bàn đơn nào còn trống đủ chỗ cho {guest_count} khách trong khung giờ này. Quý khách vui lòng chọn khung giờ khác hoặc liên hệ hotline để ghép bàn.',
                'recommendations': [],
            }, 200

        table_by_id = {t['id']: t for t in available}
        enriched_recs = []
        for rec in recommendations:
            tbl = table_by_id.get(rec.get('table_id'))
            if not tbl:
                continue
            reasons = [str(r) for r in (rec.get('reasons') or []) if r]
            if zone_fallback_note:
                reasons.insert(0, zone_fallback_note)
            enriched_recs.append({
                **rec,
                'table': tbl,
                'reason': ' · '.join(reasons) if reasons else f"Bàn {tbl['table_number']} ({tbl['capacity']} chỗ) phù hợp nhất.",
            })

        if not enriched_recs:
            return {
                'success': False,
                'message': 'Không tìm thấy bàn trống phù hợp trong khung giờ này.',
                'recommendations': [],
            }, 200

        return {
            'success': True,
            'recommendations': enriched_recs,
            'best_table': enriched_recs[0]['table'],
        }, 200

    @staticmethod
    def list_reviews():
        """Return persisted customer reviews ordered newest first with aggregate summary."""
        reviews = Review.query.order_by(Review.created_at.desc(), Review.id.desc()).all()
        total = len(reviews)
        avg_rating = round(sum(r.rating for r in reviews) / total, 1) if total > 0 else 5.0
        return {
            'success': True,
            'total': total,
            'avg_rating': avg_rating,
            'reviews': [r.to_dict() for r in reviews],
        }, 200

    @staticmethod
    def create_review(data):
        """Validate and persist a customer review; verify against booking_code if provided."""
        customer_name = (data.get('customer_name') or '').strip()
        comment = (data.get('comment') or '').strip()
        booking_code = (data.get('booking_code') or '').strip().upper() or None
        area = (data.get('area') or '').strip() or None
        favorite_dish = (data.get('favorite_dish') or '').strip() or None

        try:
            rating = int(data.get('rating'))
        except (TypeError, ValueError):
            rating = 0

        if not customer_name:
            return {'success': False, 'message': 'Vui lòng nhập họ và tên!'}, 400
        if rating < 1 or rating > 5:
            return {'success': False, 'message': 'Vui lòng chọn số sao đánh giá từ 1 đến 5!'}, 400
        if len(comment) < 5:
            return {'success': False, 'message': 'Nội dung đánh giá cần tối thiểu 5 ký tự!'}, 400

        booking_id = None
        is_verified = False
        if booking_code:
            booking = Booking.query.filter_by(booking_code=booking_code).first()
            if booking:
                booking_id = booking.id
                if booking.booking_status in (STATUS_CONFIRMED, STATUS_OCCUPIED, STATUS_COMPLETED):
                    is_verified = True
                if not area and booking.table:
                    area = booking.table.area

        review = Review(
            booking_id=booking_id,
            booking_code=booking_code,
            customer_name=customer_name,
            rating=rating,
            comment=comment,
            area=area,
            favorite_dish=favorite_dish,
            is_verified=is_verified,
        )
        db.session.add(review)
        db.session.commit()
        return {
            'success': True,
            'message': 'Cảm ơn quý khách đã gửi đánh giá cho Cơm Niêu An Nam!',
            'review': review.to_dict(),
        }, 201

    @staticmethod
    def create_contact_message(data):
        """Validate and persist customer contact/party inquiry."""
        name = (data.get('name') or '').strip()
        phone = normalize_phone(data.get('phone') or '')
        email = (data.get('email') or '').strip() or None
        topic = (data.get('topic') or '').strip()
        message = (data.get('message') or '').strip() or None

        if not name:
            return {'success': False, 'message': 'Vui lòng nhập họ và tên!'}, 400
        if not phone or not VN_PHONE_REGEX.match(phone):
            return {'success': False, 'message': 'Số điện thoại không đúng định dạng Việt Nam (10-11 số)!'}, 400
        if email and not EMAIL_REGEX.match(email):
            return {'success': False, 'message': 'Địa chỉ email không đúng định dạng!'}, 400
        if not topic:
            return {'success': False, 'message': 'Vui lòng chọn chủ đề liên hệ!'}, 400

        contact = ContactMessage(
            name=name,
            phone=phone,
            email=email,
            topic=topic,
            message=message,
            status='NEW',
        )
        db.session.add(contact)
        db.session.commit()
        return {
            'success': True,
            'message': 'Đã ghi nhận yêu cầu liên hệ! Bộ phận CSKH An Nam sẽ liên hệ lại với quý khách sớm nhất.',
            'contact': contact.to_dict(),
        }, 201

