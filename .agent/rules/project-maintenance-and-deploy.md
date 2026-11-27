---
trigger: always_on
---

# Quy tắc Bảo trì, Sửa đổi Mã nguồn & Triển khai (SOP) — `hmp-restaurant-reservation-system`

Mọi thay đổi đối với mã nguồn, cơ sở dữ liệu, giao diện hoặc cấu hình triển khai của dự án **`hmp-restaurant-reservation-system`** đều bắt buộc tuân thủ nghiêm ngặt 4 nhóm quy tắc dưới đây.

---

## 1. Giữ vững Kiến trúc MVC & Code Sạch

- **Tuân thủ cấu trúc thư mục gốc:** Giữ nguyên và triển khai mọi tính năng mới theo đúng ranh giới kiến trúc:
  - `backend/core/`: Khởi tạo Flask app, config, bảo mật, scheduler.
  - `backend/database/`: `config/db_config.py`, `migrations/migration_manager.py`, `seeds/seeder.py`, `seeds/raw_loader.py`, `seeds/raw_data/`.
  - `backend/modules/` (`client`, `admin`, `staff`, `ai`): Tách bạch **Controller (Routes/API) → Service (Business Logic) → Repository/Model**.
  - `backend/system/`: ORM models (`models/base_models.py`), dịch vụ nền (email, thanh toán/webhook, audit).
  - `frontend/`: Ứng dụng React + TypeScript + Vite (`frontend/src/` → build ra `frontend/dist/`).
- **Quản lý Test tập trung & Sạch sẽ:**
  - Tuyệt đối **không** tạo file test rời, script kiểm tra tạm hoặc file dữ liệu nháp ở thư mục gốc hay trong `backend/`. Nếu buộc phải chạy kiểm tra tạm bằng script, phải xóa sạch ngay sau khi xác minh xong.
  - Toàn bộ kiểm thử tự động **chỉ được viết trong `tests/test_app.py`** và phải chạy hoàn toàn trên **`sqlite:///:memory:`** (`DATABASE_URL=sqlite:///:memory:` + `USE_LIGHTWEIGHT_SEED=1`) để không bao giờ ghi đè `restaurant.db`.
- **Cấm hoàn toàn cửa hậu thanh toán giả lập:**
  - Tuyệt đối **không** khôi phục, thêm mới hoặc mở lại bất kỳ API, route hay nút bấm nào cho phép giả lập thanh toán (`simulatePayment` / `simulate-pay`).
  - Đơn đặt bàn chỉ được phép chuyển sang `CONFIRMED` và giao dịch sang `VERIFIED`/`PAID` thông qua Webhook ngân hàng xác thực chữ ký/secret hợp lệ hoặc đối soát giao dịch thực tế / thao tác xác nhận có kiểm soát quyền Admin/Staff ở Backend.

---

## 2. Quy tắc Bắt buộc khi Sửa Frontend (`frontend/`)

- **Bắt buộc Rebuild `frontend/dist/`:** Sau bất kỳ thay đổi nào trong `frontend/src/` (hoặc `frontend/index.html`, cấu hình Vite/Tailwind), **bắt buộc** chạy lệnh sau trong thư mục `frontend/` trước khi kết thúc tác vụ:
  ```powershell
  npm run build
  ```
  *(Lệnh chạy `tsc --noEmit && vite build` để kiểm tra kiểu TypeScript và cập nhật `frontend/dist/` cho cả Flask Local, Gradio và Modal).*
- **Chuẩn hiển thị & Validate Form khớp Schema Database:**
  - Các trường tương ứng cột **`NOT NULL`** trong database **bắt buộc** gắn dấu sao đỏ (`*`) trên UI và validate rõ ràng ở cả Frontend lẫn Backend.
  - Các trường tương ứng cột **`NULL` (tùy chọn)** tuyệt đối **không** gắn dấu sao đỏ (`*`), cho phép bỏ trống và khi không nhập phải chuẩn hóa gửi `null` sạch về API (không gửi chuỗi rỗng rác nếu cột nullable).

---

## 3. Quy tắc An toàn Database & Dữ liệu gốc (`raw_data`)

- **Bảo vệ tuyệt đối dữ liệu thật:**
  - Tuyệt đối **không** xóa, cắt bớt hoặc ghi đè bằng dữ liệu demo/test lên [restaurant.db](../../restaurant.db) và thư mục `backend/database/seeds/raw_data/`.
  - Chỉ sử dụng `USE_LIGHTWEIGHT_SEED=1` cho môi trường kiểm thử in-memory (`tests/test_app.py`).
- **Quy trình Migration an toàn cho thay đổi Schema:**
  - Nếu có thay đổi bảng hoặc cột trong `backend/system/models/base_models.py`, **bắt buộc** viết migration an toàn dạng **idempotent** (`ALTER TABLE` có kiểm tra cột/bảng tồn tại) trong `backend/database/migrations/migration_manager.py`.
  - Trước khi chạy migration làm thay đổi cấu trúc `restaurant.db` thật, **bắt buộc** tạo bản sao lưu `.bak` (ví dụ `restaurant.db.bak`) trước khi thực thi.

---

## 4. Quy trình Kiểm thử & Đồng bộ 3 Môi trường Triển khai sau khi sửa code

- **Bước kiểm thử bắt buộc trước khi bàn giao:**
  Sau mọi lần chỉnh sửa code Backend hoặc Frontend, luôn chạy lại toàn bộ test suite trên SQLite in-memory:
  ```powershell
  .\.venv\Scripts\python.exe -m unittest tests/test_app.py
  ```
  Chỉ xác nhận hoàn tất khi toàn bộ test case đều đạt (`OK`, exit code `0`) và `restaurant.db` không bị biến đổi ngoài ý muốn.
- **Nhắc nhở đồng bộ 3 môi trường triển khai trong báo cáo kết thúc:**
  Sau khi hoàn tất chỉnh sửa và kiểm thử, luôn hướng dẫn/nhắc rõ cho người dùng lệnh cập nhật tương ứng cho 3 môi trường:
  1. **Local (Flask + APScheduler):**
     ```powershell
     .\.venv\Scripts\python.exe main.py
     ```
  2. **Gradio (Demo / Test từ xa qua public tunnel):**
     ```powershell
     .\.venv\Scripts\python.exe demo_gradio.py
     ```
  3. **Modal.com (Cloud Production):**
     ```powershell
     modal deploy modal_app.py
     ```
     *(Lưu ý: Nếu có thêm hoặc sửa biến môi trường trong `.env`, bắt buộc cập nhật lại Secret `restaurant-env` trên Modal trước hoặc ngay sau khi deploy).*

