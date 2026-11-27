"""Client Configuration for Cơm Niêu An Nam."""

import os

CLIENT_CONFIG = {
    # Concurrency Lock & Deposit Policy
    "concurrency_hold_minutes": int(os.environ.get("HOLD_DURATION_MINUTES", "15")),
    "deposit_percentage": float(os.environ.get("DEPOSIT_PERCENTAGE", "0.20")),
    "min_deposit_amount": float(os.environ.get("MIN_DEPOSIT_AMOUNT", "100000")),

    # ACB SePay Bank Settlement & Webhook Verification Settings
    "bank": {
        "bank_code": os.environ.get("BANK_CODE", "ACB"),
        "bank_name": "ACB (Ngân hàng TMCP Á Châu)",
        "bin": os.environ.get("BANK_BIN", "970416"),
        "account_number": os.environ.get("BANK_ACCOUNT_NUMBER", ""),
        "account_name": os.environ.get("BANK_ACCOUNT_NAME", "Cơm Niêu An Nam"),
        "qr_image_url": "/QR.jpg",
        "vietqr_base_url": "https://qr.sepay.vn/img",
        "vietqr_template": os.environ.get("VIETQR_TEMPLATE", "compact2"),
        "transfer_prefix": "ANNAM_",
    },
    "payment_provider": os.environ.get("PAYMENT_PROVIDER", "SEPAY"),
    "payment_webhook_secret": os.environ.get("PAYMENT_WEBHOOK_SECRET", ""),
    "payment_verify_api_url": os.environ.get("PAYMENT_VERIFY_API_URL", ""),
    "payment_verify_api_token": os.environ.get("PAYMENT_VERIFY_API_TOKEN", ""),

    # Customer Portal Featured Categories
    "featured_categories": [
        "Món đặc sắc",
        "Cơm niêu",
        "Món mặn",
        "Canh/Rau",
        "Đồ uống",
        "Tráng miệng"
    ]
}
