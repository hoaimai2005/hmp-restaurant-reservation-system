"""Static seed catalog and floor plan layout data for Cơm Niêu An Nam."""

import json
import os

from backend.system.config.system_constants import CANONICAL_TABLES

_RAW_MENU_JSON_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "raw_data", "menu_items.json")


def load_canonical_menu_items():
    """Load the canonical 67-item menu catalog from backend/database/seeds/raw_data/menu_items.json."""
    if os.path.isfile(_RAW_MENU_JSON_PATH):
        with open(_RAW_MENU_JSON_PATH, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        if isinstance(data, list) and data:
            return data
    return [
        {
            "id": 49,
            "name": "Cơm Niêu Cháy",
            "category": "Cơm niêu",
            "price": 35000.0,
            "description": "Cơm niêu đất nung có lớp cháy vàng giòn (Claypot Rice with Crispy Crust)",
            "image_url": "/menu/49_Cơm Niêu Cháy.png",
            "is_available": True,
        }
    ]


FALLBACK_MENU_ITEMS = load_canonical_menu_items()

SAMPLE_TABLES = [dict(t) for t in CANONICAL_TABLES]

