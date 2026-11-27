"""Customer Web Page Routes for Cơm Niêu An Nam."""

from flask import Blueprint
from backend.modules.client.backend.controllers.client_controller import ClientController

client_bp = Blueprint('client', __name__)

# Unified React SPA Customer Journey Pages
client_bp.add_url_rule('/', 'index', ClientController.index)
client_bp.add_url_rule('/booking', 'booking_redirect', ClientController.booking_page)
client_bp.add_url_rule('/booking/<path:subpath>', 'booking_sub', ClientController.booking_page)
client_bp.add_url_rule('/dat-ban', 'dat_ban', ClientController.index)
client_bp.add_url_rule('/dat-ban/<path:subpath>', 'dat_ban_sub', ClientController.index)
client_bp.add_url_rule('/menu', 'full_menu', ClientController.full_menu)
client_bp.add_url_rule('/thuc-don', 'thuc_don', ClientController.index)
client_bp.add_url_rule('/xac-nhan', 'xac_nhan', ClientController.index)
client_bp.add_url_rule('/thanh-toan', 'thanh_toan', ClientController.index)
client_bp.add_url_rule('/ket-qua', 'ket_qua', ClientController.index)
client_bp.add_url_rule('/gioi-thieu', 'gioi_thieu', ClientController.index)
client_bp.add_url_rule('/about', 'about', ClientController.index)
client_bp.add_url_rule('/danh-gia', 'danh_gia', ClientController.index)
client_bp.add_url_rule('/reviews', 'reviews', ClientController.index)
client_bp.add_url_rule('/lien-he', 'lien_he', ClientController.index)
client_bp.add_url_rule('/contact', 'contact', ClientController.index)

# Lookup & legacy URL paths handled by React Router
client_bp.add_url_rule('/classic-booking', 'booking_page', ClientController.booking_page)
client_bp.add_url_rule('/booking/payment/<booking_code>', 'booking_payment_page', ClientController.booking_payment_page)
client_bp.add_url_rule('/booking/confirmed/<booking_code>', 'booking_confirmed_page', ClientController.booking_confirmed_page)
client_bp.add_url_rule('/lookup', 'lookup', ClientController.lookup, methods=['GET', 'POST'])
client_bp.add_url_rule('/tra-cuu', 'tra_cuu', ClientController.lookup, methods=['GET', 'POST'])
