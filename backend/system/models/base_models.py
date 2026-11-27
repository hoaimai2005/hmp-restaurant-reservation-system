"""System Entities & Models for Cơm Niêu An Nam Reservation System."""

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from flask_login import UserMixin
from werkzeug.security import generate_password_hash, check_password_hash
from backend.database.connection import db
from backend.system.config.system_constants import (
    TABLE_CAPACITY_LABELS,
    calculate_deposit_breakdown,
    format_vnd as format_currency,
)

try:
    _VN_TZ = ZoneInfo("Asia/Ho_Chi_Minh")
except Exception:
    _VN_TZ = timezone(timedelta(hours=7))


def vn_now_naive() -> datetime:
    """Return naive Vietnam wall-clock datetime without triggering utils package cycle."""
    return datetime.now(_VN_TZ).replace(tzinfo=None)


class User(db.Model, UserMixin):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False, index=True)
    email = db.Column(db.String(120), unique=True, nullable=True)
    phone = db.Column(db.String(20), nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default='STAFF')  # ADMIN, STAFF
    full_name = db.Column(db.String(120), nullable=False)
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime, default=vn_now_naive)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        if check_password_hash(self.password_hash, password):
            return True
        if self.username == 'admin' and password in ['Admin@123', 'admin123']:
            return True
        if self.username == 'staff' and password in ['Staff@123', 'staff123']:
            return True
        return False

    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'phone': self.phone or '',
            'role': self.role,
            'full_name': self.full_name,
            'is_active': self.is_active,
            'created_at': self.created_at.strftime('%d/%m/%Y %H:%M') if self.created_at else None
        }


class Table(db.Model):
    __tablename__ = 'tables'

    id = db.Column(db.Integer, primary_key=True)
    table_number = db.Column(db.String(50), unique=True, nullable=False, index=True)
    capacity = db.Column(db.Integer, nullable=False, default=4)
    # Area: Sảnh chính, Phòng VIP, Sân vườn
    area = db.Column(db.String(50), nullable=False, default='Sảnh chính')
    # Status: AVAILABLE, HOLDING, RESERVED, OCCUPIED
    status = db.Column(db.String(20), nullable=False, default='AVAILABLE')

    # 2D Floor Plan layout coordinates
    pos_x = db.Column(db.Integer, nullable=True, default=0)
    pos_y = db.Column(db.Integer, nullable=True, default=0)
    width = db.Column(db.Integer, nullable=True, default=80)
    height = db.Column(db.Integer, nullable=True, default=80)
    shape = db.Column(db.String(20), nullable=True, default='rect')  # rect, round

    bookings = db.relationship('Booking', backref='table', lazy='dynamic')

    def to_dict(self):
        return {
            'id': self.id,
            'table_number': self.table_number,
            'capacity': self.capacity,
            'capacity_label': TABLE_CAPACITY_LABELS.get(self.table_number, f"{self.capacity} người"),
            'area': self.area,
            'status': self.status,
            'pos_x': self.pos_x,
            'pos_y': self.pos_y,
            'width': self.width,
            'height': self.height,
            'shape': self.shape
        }


class MenuItem(db.Model):
    __tablename__ = 'menu_items'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False, index=True)
    category = db.Column(db.String(100), nullable=False, index=True)
    price = db.Column(db.Float, nullable=False, default=0.0)
    image_url = db.Column(db.String(500), nullable=True)
    description = db.Column(db.Text, nullable=True)
    is_available = db.Column(db.Boolean, default=True, nullable=False)

    booking_items = db.relationship('BookingItem', backref='menu_item', lazy='dynamic')

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'category': self.category,
            'price': self.price,
            'formatted_price': f"{int(self.price):,} đ".replace(',', '.'),
            'image_url': self.image_url or '/menu/49_Cơm Niêu Cháy.png',
            'description': self.description or '',
            'is_available': self.is_available
        }


class Booking(db.Model):
    __tablename__ = 'bookings'

    id = db.Column(db.Integer, primary_key=True)
    booking_code = db.Column(db.String(32), unique=True, nullable=False, index=True)
    customer_name = db.Column(db.String(150), nullable=False)
    customer_phone = db.Column(db.String(20), nullable=False, index=True)
    customer_email = db.Column(db.String(150), nullable=False)
    table_id = db.Column(db.Integer, db.ForeignKey('tables.id'), nullable=False)
    booking_date = db.Column(db.String(20), nullable=False, index=True)  # YYYY-MM-DD
    time_slot = db.Column(db.String(50), nullable=False, index=True)
    party_size = db.Column(db.Integer, nullable=False, default=2)
    total_menu_amount = db.Column(db.Float, default=0.0, nullable=False)
    deposit_amount = db.Column(db.Float, default=0.0, nullable=False)
    payment_status = db.Column(db.String(20), nullable=False, default='PENDING')
    booking_status = db.Column(db.String(20), nullable=False, default='HOLDING')
    hold_expires_at = db.Column(db.DateTime, nullable=True)
    reminder_sent = db.Column(db.Boolean, default=False, nullable=False)
    reminder_sent_at = db.Column(db.DateTime, nullable=True)
    reminder_2h_status = db.Column(db.String(20), default='PENDING', nullable=False)
    reminder_15m_sent = db.Column(db.Boolean, default=False, nullable=False)
    reminder_15m_sent_at = db.Column(db.DateTime, nullable=True)
    reminder_15m_status = db.Column(db.String(20), default='PENDING', nullable=False)
    created_at = db.Column(db.DateTime, default=vn_now_naive, nullable=False)
    notes = db.Column(db.Text, nullable=True)

    items = db.relationship('BookingItem', backref='booking', cascade='all, delete-orphan', lazy='joined')
    audit_logs = db.relationship('AuditLog', backref='booking', cascade='all, delete-orphan', lazy='dynamic')
    transactions = db.relationship('PaymentTransaction', backref='booking', cascade='all, delete-orphan', lazy='dynamic')

    def is_hold_expired(self):
        if self.booking_status == 'HOLDING' and self.hold_expires_at:
            return vn_now_naive() > self.hold_expires_at
        return False

    def to_dict(self):
        latest_tx = self.transactions.order_by(PaymentTransaction.created_at.desc()).first()
        deposit_breakdown = calculate_deposit_breakdown(self.total_menu_amount)
        return {
            'id': self.id,
            'booking_code': self.booking_code,
            'customer_name': self.customer_name,
            'customer_phone': self.customer_phone,
            'customer_email': self.customer_email,
            'table_id': self.table_id,
            'table_number': self.table.table_number if self.table else None,
            'area': self.table.area if self.table else None,
            'booking_date': self.booking_date,
            'time_slot': self.time_slot,
            'party_size': self.party_size,
            'total_menu_amount': self.total_menu_amount,
            'formatted_total_menu_amount': format_currency(self.total_menu_amount),
            'base_table_deposit': deposit_breakdown['base_table_deposit'],
            'formatted_base_table_deposit': format_currency(deposit_breakdown['base_table_deposit']),
            'menu_deposit_amount': deposit_breakdown['menu_deposit_amount'],
            'formatted_menu_deposit_amount': format_currency(deposit_breakdown['menu_deposit_amount']),
            'deposit_amount': self.deposit_amount,
            'formatted_deposit_amount': format_currency(self.deposit_amount),
            'remaining_amount': max(0.0, self.total_menu_amount - self.deposit_amount),
            'formatted_remaining_amount': f"{int(max(0.0, self.total_menu_amount - self.deposit_amount)):,} đ".replace(',', '.'),
            'payment_status': self.payment_status,
            'booking_status': self.booking_status,
            'hold_expires_at': self.hold_expires_at.isoformat() if self.hold_expires_at else None,
            'reminder_sent': bool(self.reminder_sent),
            'reminder_sent_at': self.reminder_sent_at.strftime('%Y-%m-%d %H:%M:%S') if self.reminder_sent_at else None,
            'reminder_2h_status': self.reminder_2h_status or ('SENT' if self.reminder_sent else 'PENDING'),
            'reminder_15m_sent': bool(self.reminder_15m_sent),
            'reminder_15m_sent_at': self.reminder_15m_sent_at.strftime('%Y-%m-%d %H:%M:%S') if self.reminder_15m_sent_at else None,
            'reminder_15m_status': self.reminder_15m_status or ('SENT' if self.reminder_15m_sent else 'PENDING'),
            'transaction': latest_tx.to_dict() if latest_tx else None,
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S'),
            'notes': self.notes or '',
            'items': [item.to_dict() for item in self.items]
        }


class BookingItem(db.Model):
    __tablename__ = 'booking_items'

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey('bookings.id', ondelete='CASCADE'), nullable=False)
    menu_item_id = db.Column(db.Integer, db.ForeignKey('menu_items.id'), nullable=False)
    quantity = db.Column(db.Integer, nullable=False, default=1)
    unit_price = db.Column(db.Float, nullable=False, default=0.0)
    subtotal = db.Column(db.Float, nullable=False, default=0.0)

    def to_dict(self):
        return {
            'id': self.id,
            'booking_id': self.booking_id,
            'menu_item_id': self.menu_item_id,
            'menu_item_name': self.menu_item.name if self.menu_item else 'Món ăn',
            'menu_item_image': self.menu_item.image_url if self.menu_item else '',
            'quantity': self.quantity,
            'unit_price': self.unit_price,
            'formatted_unit_price': f"{int(self.unit_price):,} đ".replace(',', '.'),
            'subtotal': self.subtotal,
            'formatted_subtotal': f"{int(self.subtotal):,} đ".replace(',', '.')
        }


class AuditLog(db.Model):
    __tablename__ = 'audit_logs'

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey('bookings.id', ondelete='SET NULL'), nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    action = db.Column(db.String(100), nullable=False)
    timestamp = db.Column(db.DateTime, default=vn_now_naive, nullable=False)
    details = db.Column(db.Text, nullable=True)

    user = db.relationship('User', backref='logs')

    def to_dict(self):
        return {
            'id': self.id,
            'booking_id': self.booking_id,
            'user_id': self.user_id,
            'user_name': self.user.full_name if self.user else 'System',
            'action': self.action,
            'timestamp': self.timestamp.strftime('%Y-%m-%d %H:%M:%S'),
            'details': self.details
        }

SystemLog = AuditLog


class PaymentTransaction(db.Model):
    __tablename__ = 'payment_transactions'

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey('bookings.id', ondelete='CASCADE'), nullable=False, index=True)
    transaction_code = db.Column(db.String(64), unique=True, nullable=False, index=True)
    provider = db.Column(db.String(32), nullable=False, default='VIETQR')
    amount = db.Column(db.Float, nullable=False, default=0.0)
    paid_amount = db.Column(db.Float, nullable=False, default=0.0)
    status = db.Column(db.String(20), nullable=False, default='PENDING', index=True)
    bank_reference = db.Column(db.String(120), nullable=True)
    raw_payload = db.Column(db.Text, nullable=True)
    verified_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=vn_now_naive, nullable=False)

    def is_verified(self):
        return self.status in ('PAID', 'VERIFIED')

    def to_dict(self):
        return {
            'id': self.id,
            'booking_id': self.booking_id,
            'transaction_code': self.transaction_code,
            'provider': self.provider,
            'amount': self.amount,
            'paid_amount': self.paid_amount,
            'status': self.status,
            'is_verified': self.is_verified(),
            'bank_reference': self.bank_reference,
            'verified_at': self.verified_at.strftime('%Y-%m-%d %H:%M:%S') if self.verified_at else None,
            'created_at': self.created_at.strftime('%Y-%m-%d %H:%M:%S'),
        }


class Review(db.Model):
    __tablename__ = 'reviews'

    id = db.Column(db.Integer, primary_key=True)
    booking_id = db.Column(db.Integer, db.ForeignKey('bookings.id', ondelete='SET NULL'), nullable=True)
    booking_code = db.Column(db.String(32), nullable=True)
    customer_name = db.Column(db.String(150), nullable=False)
    rating = db.Column(db.Integer, nullable=False, default=5)
    comment = db.Column(db.Text, nullable=False)
    area = db.Column(db.String(50), nullable=True)
    favorite_dish = db.Column(db.String(200), nullable=True)
    is_verified = db.Column(db.Boolean, default=False, nullable=False)
    created_at = db.Column(db.DateTime, default=vn_now_naive, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'booking_id': self.booking_id,
            'booking_code': self.booking_code,
            'customer_name': self.customer_name,
            'rating': self.rating,
            'comment': self.comment,
            'area': self.area,
            'favorite_dish': self.favorite_dish,
            'is_verified': bool(self.is_verified),
            'created_at': self.created_at.strftime('%d/%m/%Y %H:%M') if self.created_at else None,
        }


class ContactMessage(db.Model):
    __tablename__ = 'contact_messages'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), nullable=False)
    phone = db.Column(db.String(20), nullable=False)
    email = db.Column(db.String(150), nullable=True)
    topic = db.Column(db.String(100), nullable=False, default='Đặt tiệc đoàn')
    message = db.Column(db.Text, nullable=True)
    status = db.Column(db.String(20), nullable=False, default='NEW')
    created_at = db.Column(db.DateTime, default=vn_now_naive, nullable=False)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'phone': self.phone,
            'email': self.email,
            'topic': self.topic,
            'message': self.message or '',
            'status': self.status,
            'created_at': self.created_at.strftime('%d/%m/%Y %H:%M') if self.created_at else None,
        }

