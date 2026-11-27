"""Admin Menu Catalog Service for Cơm Niêu An Nam."""

from backend.database.connection import db
from backend.system.models import MenuItem


class AdminMenuService:
    """Service handling CRUD operations on MenuItem entities."""

    @staticmethod
    def list_menu():
        """Return all menu items ordered by category/price and distinct category list."""
        items = MenuItem.query.order_by(MenuItem.category.asc(), MenuItem.price.asc()).all()
        return [item.to_dict() for item in items], sorted({item.category for item in items})

    @staticmethod
    def create_item(name: str, category: str, price: float, description: str = "", image_url: str = "", is_available: bool = True):
        """Validate and create a new menu dish."""
        clean_name = (name or '').strip()
        if not clean_name or price <= 0:
            return None, 'Vui lòng nhập tên và giá món ăn hợp lệ!'

        new_item = MenuItem(
            name=clean_name,
            category=(category or 'Món mặn').strip(),
            price=float(price),
            description=(description or '').strip(),
            image_url=(image_url or '').strip() or '/menu/49_Cơm Niêu Cháy.png',
            is_available=bool(is_available),
        )
        db.session.add(new_item)
        db.session.commit()
        return new_item, None

    @staticmethod
    def update_item(item_id: int, data: dict):
        """Update an existing menu dish by ID."""
        item = db.session.get(MenuItem, item_id)
        if not item:
            return None, 'Không tìm thấy món ăn!', 404

        if 'name' in data and str(data['name']).strip():
            item.name = str(data['name']).strip()
        if 'category' in data and str(data['category']).strip():
            item.category = str(data['category']).strip()
        if 'price' in data and data['price'] not in ('', None):
            item.price = float(data['price'])
        if 'description' in data:
            item.description = str(data['description']).strip()
        if 'image_url' in data and str(data['image_url']).strip():
            item.image_url = str(data['image_url']).strip()
        if 'is_available' in data:
            item.is_available = bool(data['is_available'])

        db.session.commit()
        return item, None, 200

    @staticmethod
    def delete_item(item_id: int):
        """Delete a menu item by ID."""
        item = db.session.get(MenuItem, item_id)
        if not item:
            return False, 'Không tìm thấy món ăn!', 404
        db.session.delete(item)
        db.session.commit()
        return True, 'Đã xóa món ăn!', 200

