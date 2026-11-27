# Triển khai Cloud trên Modal.com (`modal_app.py`)

Cấu hình triển khai serverless trên **Modal.com** đã được thiết lập sẵn tại [`modal_app.py`](../../modal_app.py):
- **Image (`modal.Image`)**: Cài đặt đầy đủ `requirements.txt`, đóng gói `backend` (bao gồm `backend/database/seeds/raw_data`) và `frontend/dist`.
- **Dữ liệu bền vững (`modal.Volume`)**: Gắn Volume tên `restaurant-data-vol` tại `/data/restaurant.db`. Lần khởi động đầu tiên nếu chưa có DB sẽ tự động nạp 100% dữ liệu từ `raw_data` và lưu vĩnh viễn trên cloud volume; mọi thao tác `POST`/`PUT`/`PATCH`/`DELETE` đều tự động gọi `commit()` giữ dữ liệu an toàn qua các lần restart container.
- **Biến môi trường (`modal.Secret`)**: Đọc từ Secret tên `restaurant-env`.

## 1. Cài đặt & đăng nhập Modal CLI
```bash
pip install modal
modal setup
```

## 2. Tạo Modal Secret `restaurant-env`
Thay giá trị thực của bạn trước khi chạy lệnh sau:
```bash
modal secret create restaurant-env \
  SECRET_KEY="chuoi-bi-mat-flask-cua-ban" \
  PAYMENT_WEBHOOK_SECRET="khoa-webhook-sepay-hoac-payos" \
  PAYMENT_VERIFY_API_URL="" \
  PAYMENT_VERIFY_API_TOKEN="" \
  SMTP_HOST="smtp.gmail.com" \
  SMTP_PORT="587" \
  SMTP_USER="email-cua-ban@gmail.com" \
  SMTP_PASSWORD="gmail-app-password-16-ky-tu" \
  EMAIL_FROM="Cơm Niêu An Nam <email-cua-ban@gmail.com>" \
  BANK_CODE="VCB" \
  BANK_NAME="Vietcombank" \
  BANK_ACCOUNT_NUMBER="0071001234567" \
  BANK_ACCOUNT_NAME="COM NIEU AN NAM"
```

## 3. Chạy thử nghiệm (Live Preview)
```bash
modal serve modal_app.py
```
Modal sẽ tạo một URL tạm thời `https://<workspace>--com-nieu-an-nam-flask-app-dev.modal.run` tự cập nhật khi sửa mã nguồn.

## 4. Deploy chính thức lên Cloud (Production)
```bash
modal deploy modal_app.py
```
Sau khi deploy xong, dùng URL HTTPS cố định do Modal cấp (ví dụ `https://<workspace>--com-nieu-an-nam-flask-app.modal.run`) để cấu hình làm Webhook URL nhận tiền cọc ngân hàng (`/api/client/payments/webhook`).

