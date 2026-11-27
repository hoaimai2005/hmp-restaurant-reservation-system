"""Staff & Kitchen Operations Configuration."""

STAFF_CONFIG = {
    "kds_refresh_interval_seconds": 15,
    "kitchen_categories_priority": [
        "Món đặc sắc",
        "Cơm niêu",
        "Món mặn",
        "Canh/Rau",
        "Đồ uống",
        "Tráng miệng"
    ],
    "table_transitions": {
        "AVAILABLE": ["HOLDING", "RESERVED", "OCCUPIED"],
        "HOLDING": ["AVAILABLE", "RESERVED", "CANCELLED"],
        "RESERVED": ["OCCUPIED", "CANCELLED"],
        "OCCUPIED": ["AVAILABLE", "COMPLETED"],
    }
}

