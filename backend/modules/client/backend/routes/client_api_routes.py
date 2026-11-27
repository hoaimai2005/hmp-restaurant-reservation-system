"""Client REST API Routes for Cơm Niêu An Nam."""

from flask import Blueprint
from backend.modules.client.backend.controllers.client_api_controller import ClientApiController


def _bind_client_api_rules(bp: Blueprint):
    bp.add_url_rule('/tables', 'get_tables', ClientApiController.get_tables, methods=['GET'])
    bp.add_url_rule('/tables/recommend', 'recommend_tables', ClientApiController.recommend_tables, methods=['POST'])
    bp.add_url_rule('/menu', 'get_menu', ClientApiController.get_menu, methods=['GET'])
    bp.add_url_rule('/bookings', 'create_booking_hold', ClientApiController.create_booking_hold, methods=['POST'])
    bp.add_url_rule('/bookings/<code_or_id>/status', 'get_booking_status', ClientApiController.get_booking_status, methods=['GET'])
    bp.add_url_rule('/bookings/<code_or_id>/payment-status', 'get_booking_payment_status', ClientApiController.get_booking_status, methods=['GET'])
    bp.add_url_rule('/bookings/<code_or_id>/cancel', 'cancel_booking', ClientApiController.cancel_booking, methods=['POST'])
    bp.add_url_rule('/bookings/<code_or_id>/reschedule', 'reschedule_booking', ClientApiController.reschedule_booking, methods=['PATCH'])
    bp.add_url_rule('/bookings/search', 'search_bookings', ClientApiController.search_bookings, methods=['GET'])
    bp.add_url_rule('/payments/webhook', 'payment_webhook', ClientApiController.payment_webhook, methods=['POST'])
    bp.add_url_rule('/payments/sepay-webhook', 'sepay_webhook', ClientApiController.payment_webhook, methods=['POST'])
    bp.add_url_rule('/payments/verify', 'verify_payment', ClientApiController.verify_payment, methods=['POST'])
    bp.add_url_rule('/reviews', 'list_reviews', ClientApiController.list_reviews, methods=['GET'])
    bp.add_url_rule('/reviews', 'create_review', ClientApiController.create_review, methods=['POST'])
    bp.add_url_rule('/contact', 'create_contact', ClientApiController.create_contact, methods=['POST'])


# Standardized Role-based API prefix (/api/client/*)
client_api_bp = Blueprint('client_api', __name__, url_prefix='/api/client')
_bind_client_api_rules(client_api_bp)

# Backward-compatible API prefix (/api/*) for existing tests and integrations
client_legacy_api_bp = Blueprint('client_legacy_api', __name__, url_prefix='/api')
_bind_client_api_rules(client_legacy_api_bp)
