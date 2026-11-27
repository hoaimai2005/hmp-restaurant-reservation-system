# GEMINI.md — Quy tắc Dự án `hmp-restaurant-reservation-system`

Mọi tác vụ bảo trì, chỉnh sửa mã nguồn và triển khai trong repository này phải tuân thủ đầy đủ SOP tại `.agent/rules/project-maintenance-and-deploy.md`:

1. **Kiến trúc MVC & Code Sạch:**
   - Tuân thủ đúng cấu trúc `backend/core`, `backend/database`, `backend/modules` (Controller → Service → Repository/Model), `backend/system` và `frontend`.
   - Không tạo file test rời hay script tạm ở thư mục gốc. Mọi test tự động chỉ đặt trong `tests/test_app.py` và chạy trên `sqlite:///:memory:`.
   - Không khôi phục hoặc mở lại bất kỳ endpoint/button thanh toán giả lập (`simulatePayment` / `simulate-pay`) nào.

2. **Quy tắc Frontend (`frontend/`):**
   - Mọi chỉnh sửa trong `frontend/src/` đều bắt buộc chạy `npm run build` (`tsc --noEmit && vite build`) trong `frontend/` để cập nhật `frontend/dist/` trước khi hoàn tất.
   - Form UI giữ đúng chuẩn DB schema: trường `NOT NULL` gắn dấu sao đỏ (`*`) và validate; trường `NULL` không gắn sao và gửi `null` sạch.

3. **An toàn Database & `raw_data`:**
   - Không xóa hoặc ghi đè dữ liệu thật trong `restaurant.db` và `backend/database/seeds/raw_data/`.
   - Mọi thay đổi schema trong `backend/system/models/base_models.py` phải có migration idempotent trong `backend/database/migrations/migration_manager.py` và tạo bản sao lưu `.bak` trước khi chạy lên DB thật.

4. **Kiểm thử & Đồng bộ 3 Môi trường Triển khai:**
   - Sau mỗi lần sửa code, luôn chạy `.\.venv\Scripts\python.exe -m unittest tests/test_app.py`.
   - Luôn nhắc rõ các lệnh cập nhật tương ứng cho 3 môi trường trong báo cáo kết thúc:
     - **Local:** `.\.venv\Scripts\python.exe main.py`
     - **Gradio (test từ xa):** `.\.venv\Scripts\python.exe demo_gradio.py`
     - **Modal.com (cloud production):** `modal deploy modal_app.py` (cập nhật Secret `restaurant-env` trên Modal nếu thêm/sửa biến trong `.env`).

