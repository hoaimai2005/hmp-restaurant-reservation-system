# Triển khai Local (`python main.py`)

Bản Local chạy trực tiếp Flask Server kết hợp `frontend/dist`, cơ sở dữ liệu SQLite `restaurant.db` tại thư mục gốc và bộ quét lịch nhắc hẹn Gmail tự động (`APScheduler`).

## 1. Chuẩn bị môi trường
1. Sao chép `.env.example` thành `.env` và điền thông tin:
   - `SECRET_KEY`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` (Gmail App Password), `EMAIL_FROM`
   - `PAYMENT_WEBHOOK_SECRET`, `PAYMENT_VERIFY_API_URL`, `PAYMENT_VERIFY_API_TOKEN`
2. Cài đặt thư viện (nếu chưa có `.venv`):
   ```bash
   pip install -r requirements.txt
   ```
3. Build Frontend (nếu có chỉnh sửa giao diện trong `frontend/src`):
   ```bash
   cd frontend
   npm install
   npm run build
   cd ..
   ```

## 2. Khởi động hệ thống
```bash
python main.py
```
- Nếu `restaurant.db` chưa có hoặc trống, hệ thống tự động nạp đầy đủ dữ liệu thật từ `backend/database/seeds/raw_data/`.
- Truy cập:
  - Khách hàng: `http://127.0.0.1:5000/`
  - Quản trị / Nhân viên: `http://127.0.0.1:5000/admin/login`
  - Sơ đồ bàn Staff: `http://127.0.0.1:5000/staff/floor-map`

## 3. Khôi phục dữ liệu gốc từ `raw_data` (nếu cần reset DB)
```bash
python backend/database/seeds/seeder.py --from-raw
```

