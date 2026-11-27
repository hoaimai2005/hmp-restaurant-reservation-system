# Cơm Niêu An Nam — Hệ thống Quản lý & Đặt bàn Trực tuyến

Hệ thống đặt bàn trực tuyến, đặt món trước và quản trị vận hành nhà hàng **Cơm Niêu An Nam (Đà Nẵng)**, xây dựng theo kiến trúc **Modular MVC (`Controller → Service → Repository/Model`)** với **Python Flask**, **SQLAlchemy ORM (SQLite)**, **React + TypeScript + Vite SPA**, **APScheduler / Modal Cron** và xác thực thanh toán **VietQR qua SePay Webhook**.

---

## 1. Tổng quan dự án

### Bài toán & Kiến trúc hệ thống
Hệ thống giải quyết trọn vẹn quy trình đặt bàn nhà hàng từ khâu khách hàng chọn bàn trực quan theo khung giờ thực tế, đặt món trước, giữ chỗ chống trùng (`15 phút`), thanh toán tiền cọc tự động qua VietQR cho đến vận hành tại quầy/bếp và quản trị thống kê.

- **Backend:** Python 3.11+, Flask, Flask-SQLAlchemy, Flask-Login, APScheduler, Pillow.
- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, Lucide Icons.
- **Database & Storage:** SQLite (local `restaurant.db` với WAL mode hoặc persistent `modal.Volume` `/data/restaurant.db` trên cloud).
- **Cloud Serverless:** Modal.com (`@modal.wsgi_app` + `@app.function(schedule=modal.Period(minutes=3))`).

### Tính năng nổi bật
- **Sơ đồ bàn trực quan tương tác trên ảnh thật (`InteractiveTableMap`):** Hiển thị trực tiếp **23 bàn** trên ảnh chụp thực tế của 3 khu vực (`T.jpg`, `SV.jpg`, `VIP.jpg`) với trạng thái màu sắc theo thời gian thực:
  - **Sảnh chính (`T.jpg` — 10 bàn):** `T01`–`T10` (2–12 khách).
  - **Sân vườn (`SV.jpg` — 10 bàn):** `SV-01`–`SV-10` (2–12 khách).
  - **Phòng VIP (`VIP.jpg` — 3 phòng):** `VIP-01` (6–8 khách), `VIP-02` (10–14 khách), `VIP-03` (12–16 khách).
- **Thực đơn 67 món đặt trước & Công thức tính cọc minh bạch:**
  - Tổng tiền cọc = `MIN_DEPOSIT_AMOUNT` (`100.000đ` cọc giữ bàn cố định) + `20%` tổng giá trị món đặt trước (làm tròn hàng nghìn).
- **Thanh toán tự động VietQR (ACB) & SePay Webhook:**
  - Sinh mã VietQR động kèm nội dung `ANNAM_<MÃ_BOOKING>`, giữ chỗ độc quyền 15 phút (`409 Conflict` nếu trùng bàn/khung giờ).
  - Xác thực Webhook bảo mật qua `X-Webhook-Secret`, `Authorization: Bearer/Apikey`, hoặc HMAC-SHA256 `X-Signature`; tự động chuyển đơn sang `CONFIRMED`, ghi nhận `PaymentTransaction` (`VERIFIED`) và gửi email xác nhận cho khách.
- **Hệ thống nhắc hẹn tự động & thủ công qua Gmail SMTP:**
  - Quét định kỳ gửi email nhắc lịch **trước 2 giờ** và **trước 5 phút** trước giờ dùng bữa (hỗ trợ cả APScheduler ở Local và Modal Cron ở Production).
  - Cho phép Staff/Admin gửi email nhắc lịch thủ công (`/remind`) kèm lời nhắn tùy chọn và chống spam 60 giây.
- **Phân quyền RBAC 3 cổng rõ ràng:**
  - **Khách hàng (`/`):** Đặt bàn trực quan (`/booking`), Thực đơn (`/menu`), Tra cứu & Đổi/Hủy lịch (`/lookup`), Giới thiệu (`/about`), Đánh giá (`/reviews`), Liên hệ (`/contact`).
  - **Nhân viên vận hành (`/staff/floor-map`):** Sơ đồ bàn trực quan, Check-in / Hoàn tất / Xác nhận cọc, Màn hình Bếp (`/staff/preorders`), Thực đơn chỉ đọc (`/staff/menu`).
  - **Quản trị viên (`/admin`):** Toàn quyền Quản lý Booking, Tình trạng bàn, Thực đơn (CRUD), Món đặt trước, Thống kê & Báo cáo, Quản lý Nhân sự & Phân quyền, Nhật ký Audit Trail.

---

## 2. Cấu trúc thư mục dự án

```text
hmp-restaurant-reservation-system/
├── .agent/rules/
│   └── project-maintenance-and-deploy.md   # Bộ quy tắc bảo trì & triển khai (SOP)
├── GEMINI.md                               # Quy tắc workspace
├── backend/
│   ├── core/                               # Khởi tạo Flask app (app.py), routes gốc, static assets
│   ├── database/
│   │   ├── config/db_config.py             # Cấu hình kết nối SQLite / env / in-memory
│   │   ├── migrations/migration_manager.py # Migration idempotent + sao lưu .bak an toàn
│   │   └── seeds/                          # seeder.py, seed_data.py, raw_loader.py & raw_data/
│   ├── modules/
│   │   ├── client/                         # API & nghiệp vụ đặt bàn, thanh toán, tra cứu khách hàng
│   │   ├── staff/                          # API & nghiệp vụ quầy lễ tân, bếp, nhắc lịch
│   │   ├── admin/                          # API & nghiệp vụ quản trị toàn hệ thống (RBAC ADMIN)
│   │   └── ai/                             # Gợi ý chọn bàn thông minh & dự báo công suất
│   └── system/
│       ├── config/system_constants.py      # Danh sách 23 bàn chuẩn, trạng thái, công thức cọc
│       ├── middleware/hold_middleware.py   # Tự động giải phóng bàn giữ chỗ quá hạn 15 phút
│       ├── models/base_models.py           # SQLAlchemy ORM Models
│       └── utils/                          # Email service, reminder scheduler, time_utils, formatters
├── frontend/
│   ├── public/
│   │   ├── table_list/                     # 3 ảnh sơ đồ thực tế: T.jpg, SV.jpg, VIP.jpg
│   │   └── menu/                           # Ảnh món ăn thực đơn
│   ├── src/
│   │   ├── components/common/              # InteractiveTableMap, Header, Footer, Modal, PaginationBar...
│   │   ├── pages/                          # client/, staff/, admin/
│   │   ├── services/api.ts                 # HTTP client gọi REST API
│   │   ├── styles/                         # client.css, portal.css
│   │   └── types/index.ts                  # TypeScript interfaces
│   ├── package.json
│   └── vite.config.ts
├── tests/
│   └── test_app.py                         # Unit & Integration test chạy trên sqlite:///:memory:
├── deploy/                                 # Hướng dẫn chi tiết theo từng môi trường
├── main.py                                 # Entrypoint Local (Flask + APScheduler)
├── demo_gradio.py                          # Entrypoint Demo từ xa với Gradio
├── modal_app.py                            # Entrypoint Serverless Production trên Modal.com
├── requirements.txt                        # Dependencies Python
└── .env.example                            # Mẫu biến môi trường (không chứa bí mật thật)
```

---

## 3. Hướng dẫn cài đặt môi trường từ đầu

### Yêu cầu hệ thống
- **Python** `3.11` trở lên
- **Node.js** `18` trở lên (kèm `npm`)
- **Git**

### Bước 1: Tạo môi trường ảo Python & cài đặt thư viện
```powershell
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

*(Trên Linux/macOS: dùng `source .venv/bin/activate`)*

### Bước 2: Cài đặt & build Frontend
```powershell
cd frontend
npm install
npm run build
cd ..
```

### Bước 3: Cấu hình biến môi trường (`.env`)
Sao chép `.env.example` thành `.env` tại thư mục gốc:
```powershell
Copy-Item .env.example .env
```

Mở `.env` và điền các thông số thực tế của bạn:
- `SECRET_KEY`: Chuỗi bí mật ngẫu nhiên dùng ký Flask session.
- `BANK_CODE`, `BANK_ACCOUNT_NUMBER`, `BANK_ACCOUNT_NAME`, `BANK_BIN`: Thông tin tài khoản ngân hàng nhận VietQR.
- `PAYMENT_WEBHOOK_SECRET`: Khóa bí mật cấu hình trùng khớp với SePay Webhook.
- `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: Email Gmail và **App Password** (16 ký tự từ Google Account Security) dùng gửi xác nhận đặt bàn & nhắc lịch.

> **Lưu ý bảo mật:** Tuyệt đối không commit file `.env`, `*.db`, `*.bak`, hoặc `.secrets/` lên Git.

---

## 4. Hướng dẫn Build & Chạy trên 3 môi trường

### Môi trường 1: Local (`http://127.0.0.1:5000`)
Khởi chạy Flask server kèm APScheduler tự động nhắc lịch & giải phóng bàn giữ chỗ quá hạn:
```powershell
.\.venv\Scripts\python.exe main.py
```

### Môi trường 2: Demo từ xa với Gradio
Tạo public tunnel chia sẻ nhanh để kiểm thử từ xa:
```powershell
.\.venv\Scripts\python.exe demo_gradio.py
```

### Môi trường 3: Cloud Production trên Modal.com
1. Build lại giao diện frontend mới nhất:
   ```powershell
   npm --prefix frontend run build
   ```
2. Tạo/cập nhật Secret `restaurant-env` trên Modal (chỉ cần chạy khi mới thiết lập hoặc khi thay đổi `.env`):
   ```powershell
   modal secret create restaurant-env --from-dotenv .env --force
   ```
3. Triển khai ứng dụng WSGI và Cron job lên Modal.com:
   ```powershell
   modal deploy modal_app.py
   ```

---

## 5. Hướng dẫn kiểm thử (Testing)

Toàn bộ kiểm thử tự động nằm tại `tests/test_app.py` và chạy hoàn toàn trên **`sqlite:///:memory:`** (`USE_LIGHTWEIGHT_SEED=1`), đảm bảo không ảnh hưởng tới `restaurant.db` thật:

```powershell
.\.venv\Scripts\python.exe -m unittest tests/test_app.py -v
```

---

## 6. Quy trình quản lý nhánh Git (Git Workflow thương mại)

Dự án sử dụng mô hình **3 nhánh chuẩn thương mại**:

| Nhánh | Vai trò | Quy tắc sử dụng |
| :--- | :--- | :--- |
| **`develop`** | Nhánh tích hợp & phát triển chính | Mọi tính năng mới, chỉnh sửa UI/API được phát triển và kiểm thử tại đây trước khi release. |
| **`main`** | Nhánh mã nguồn chuẩn ổn định (Release) | Chỉ nhận merge từ `develop` sau khi đã pass toàn bộ `tests/test_app.py` và build frontend sạch. |
| **`operate`** | Nhánh vận hành thương mại (Production) | Nhánh đóng băng tương ứng bản chạy thực tế trên Modal.com (`modal deploy modal_app.py`), chỉ merge từ `main` hoặc nhận hotfix khẩn cấp rồi đồng bộ ngược lại `main` và `develop`. |

### Luồng thao tác chuẩn
```bash
# 1. Phát triển & kiểm thử trên develop
git checkout develop
# ... code, build & chạy test ...
git add .
git commit -m "feat: mô tả thay đổi"

# 2. Khi ổn định -> merge sang main (Release)
git checkout main
git merge --no-ff develop

# 3. Đưa bản Release sang nhánh vận hành thực tế operate & deploy Modal
git checkout operate
git merge --no-ff main
modal deploy modal_app.py
```
