"""Customer Portal Controller for Cơm Niêu An Nam."""

from backend.core.config.server_config import serve_spa_index
from backend.system.middleware.hold_middleware import release_expired_holds


class ClientController:
    @staticmethod
    def _serve_spa():
        return serve_spa_index()

    @staticmethod
    def index(subpath=None):
        """Customer Portal: Serves unified React SPA bundle."""
        release_expired_holds()
        return ClientController._serve_spa()

    @staticmethod
    def booking_page(subpath=None):
        """Customer 5-Step Journey Page handled by React Router."""
        release_expired_holds()
        return ClientController._serve_spa()

    @staticmethod
    def booking_payment_page(booking_code):
        """Step 4: VietQR Payment handled by React Router."""
        release_expired_holds()
        return ClientController._serve_spa()

    @staticmethod
    def booking_confirmed_page(booking_code):
        """Step 5: Confirmation Voucher handled by React Router."""
        release_expired_holds()
        return ClientController._serve_spa()

    @staticmethod
    def lookup():
        """Customer lookup page handled by React Router."""
        release_expired_holds()
        return ClientController._serve_spa()

    @staticmethod
    def full_menu():
        """Browse complete digital menu handled by React Router."""
        return ClientController._serve_spa()
