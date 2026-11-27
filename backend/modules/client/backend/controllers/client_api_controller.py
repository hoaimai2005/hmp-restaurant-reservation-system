"""Client API Controller for Cơm Niêu An Nam."""

from flask import request, jsonify

from backend.modules.client.backend.services.client_booking_service import ClientBookingService
from backend.modules.client.backend.services.client_query_service import ClientQueryService
from backend.system.utils.time_utils import vn_today_str


class ClientApiController:
    """Thin HTTP controller delegating Client API calls to query and booking services."""

    @staticmethod
    def get_tables():
        """Retrieve tables with slot status."""
        booking_date = (request.args.get('date') or vn_today_str()).strip()
        time_slot = (request.args.get('slot') or '11:00-13:00').strip()
        tables = ClientQueryService.get_slot_tables(booking_date, time_slot)
        return jsonify({
            'success': True,
            'date': booking_date,
            'slot': time_slot,
            'total': len(tables),
            'tables': tables,
        })

    @staticmethod
    def get_menu():
        """Retrieve available menu items grouped by category."""
        menu, grouped = ClientQueryService.get_available_menu()
        return jsonify({
            'success': True,
            'count': len(menu),
            'menu': menu,
            'grouped': grouped,
        })

    @staticmethod
    def create_booking_hold():
        """Create atomic 15-minute booking hold."""
        data = request.get_json() or {}
        res, status = ClientBookingService.create_booking_hold(data)
        return jsonify(res), status

    @staticmethod
    def get_booking_status(code_or_id):
        """Poll booking status and remaining countdown."""
        res, status = ClientQueryService.get_booking_status(code_or_id)
        resp = jsonify(res)
        resp.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        return resp, status

    @staticmethod
    def search_bookings():
        """Search bookings by phone or code."""
        bookings, err, status = ClientQueryService.search_bookings(request.args.get('q', ''))
        if err:
            return jsonify({'success': False, 'message': err}), status
        return jsonify({
            'success': True,
            'count': len(bookings),
            'bookings': bookings,
        })

    @staticmethod
    def payment_webhook():
        """Handle incoming verified bank transfer webhook."""
        raw_body = request.get_data() or b""
        payload = request.get_json(silent=True) or {}
        res, status = ClientBookingService.process_webhook_payment(
            payload,
            headers=request.headers,
            raw_body=raw_body,
        )
        return jsonify(res), status

    @staticmethod
    def verify_payment():
        """Verify deposit reconciliation from verified DB/bank transaction."""
        data = request.get_json(silent=True) or {}
        booking_code = data.get('booking_code') or request.args.get('booking_code')
        res, status = ClientBookingService.verify_payment_reconciliation(booking_code)
        resp = jsonify(res)
        resp.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        return resp, status

    @staticmethod
    def recommend_tables():
        """AI/heuristic table recommendation for party size and slot."""
        data = request.get_json(silent=True) or {}
        res, status = ClientQueryService.recommend_tables(data)
        return jsonify(res), status

    @staticmethod
    def cancel_booking(code_or_id):
        """Customer booking cancellation verified by phone number."""
        data = request.get_json(silent=True) or {}
        res, status = ClientBookingService.cancel_customer_booking(code_or_id, data.get('phone', ''))
        return jsonify(res), status

    @staticmethod
    def reschedule_booking(code_or_id):
        """Customer booking reschedule verified by phone number."""
        data = request.get_json(silent=True) or {}
        res, status = ClientBookingService.reschedule_customer_booking(
            code_or_id,
            data.get('phone', ''),
            data.get('booking_date', ''),
            data.get('time_slot', ''),
        )
        return jsonify(res), status

    @staticmethod
    def list_reviews():
        """Return persisted reviews."""
        res, status = ClientQueryService.list_reviews()
        return jsonify(res), status

    @staticmethod
    def create_review():
        """Create a customer review."""
        data = request.get_json(silent=True) or {}
        res, status = ClientQueryService.create_review(data)
        return jsonify(res), status

    @staticmethod
    def create_contact():
        """Submit a contact/party inquiry."""
        data = request.get_json(silent=True) or {}
        res, status = ClientQueryService.create_contact_message(data)
        return jsonify(res), status
