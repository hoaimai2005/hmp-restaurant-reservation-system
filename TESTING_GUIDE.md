# TÀI LIỆU HƯỚNG DẪN KIỂM THỬ HỆ THỐNG
# HMP-RESTAURANT-RESERVATION-SYSTEM (CƠM NIÊU AN NAM)

Tài liệu này cung cấp hướng dẫn chi tiết dành cho Giảng viên, Hội đồng phản biện và Thành viên dự án để thực hiện kiểm thử toàn diện các tính năng của hệ thống đặt bàn và đặt món trước **Cơm Niêu An Nam**.

---

## 1. BẢNG DANH SÁCH TÀI KHOẢN KIỂM THỬ (RBAC)

Hệ thống hỗ trợ cơ chế đăng nhập nhanh 1-Click tại trang `/admin/login` hoặc đăng nhập thủ công:

| Vai Trò (Role) | Tên Đăng Nhập / Email | Mật Khẩu | Quyền Hạn Nghiệp Vụ |
| :--- | :--- | :--- | :--- |
| **Quản Trị Viên (Admin)** | `admin`<br>`admin@annamquan.info` | `Admin@123` | **Toàn quyền hệ thống:**<br>• Xem Dashboard báo cáo doanh thu cọc VietQR & tỷ lệ lấp đầy.<br>• Quản lý danh mục món ăn (thêm, sửa, đổi giá, bật/tắt còn hàng).<br>• Quản lý toàn bộ danh sách đặt bàn & Sơ đồ bàn Live 2D.<br>• Giám sát Nhật ký Audit Trail & Concurrency Lock. |
| **Nhân Viên / Thu Ngân (Staff)** | `staff`<br>`staff@annamquan.info` | `Staff@123` | **Vận hành ca trực nhà hàng:**<br>• Xem danh sách booking theo ngày và theo ca phục vụ.<br>• Xuất **Phiếu báo bếp** (Kitchen Order Ticket) cho món đặt trước.<br>• Xác nhận thanh toán tiền cọc thủ công (tiền mặt / chuyển khoản quầy).<br>• Check-in khách vào bàn (`OCCUPIED`).<br>• Hoàn tất thanh toán & dọn bàn (`COMPLETED -> AVAILABLE`).<br>• Cập nhật trực tiếp trạng thái bàn trên Live Floor Map 2D. |
| **Khách Hàng (Customer)** | *Vãng lai (Không cần đăng nhập)* | *Không yêu cầu* | • Xem thực đơn số món ngon An Nam.<br>• Chọn bàn trực quan trên Sơ đồ mặt bằng 2D.<br>• Chọn món ăn đặt trước (Cơm niêu, món kho tộ, canh rau).<br>• Nhận khóa giữ bàn tạm 15 phút (Concurrency Lock).<br>• Thanh toán cọc tự động qua mã VietQR động.<br>• Tra cứu lịch hẹn bằng SĐT hoặc Mã booking tại `/lookup`. |

*(Lưu ý: Mật khẩu cũ `admin123` và `staff123` vẫn được hệ thống hỗ trợ tương thích ngược).*

---

## 2. HƯỚNG DẪN CÀI ĐẶT & KHỞI CHẠY HỆ THỐNG (CHUẨN FULL-STACK SPA: REACT VITE + FLASK API)

Hệ thống được xây dựng theo kiến trúc **Full-stack Single Page Application (SPA)**:
- **Frontend:** 100% mã nguồn React 19 + TypeScript + Vite + Tailwind CSS v4 xuất từ 2 bản thiết kế Figma Make App (`Build An Nam Reservation System` và `Quản trị Đặt Bàn Nhà Hàng`).
- **Backend:** Python Flask REST API (`/api/tables`, `/api/menu`, `/api/bookings`, `/api/auth/login`, `/api/admin/bookings`), tích hợp khóa Concurrency Lock 15 phút, cổng VietQR và SQLite ORM.
- **Tài nguyên thương hiệu:** Logo Cơm Niêu An Nam chuẩn tại `/assets/image/logo.jpg`.

---

### Bước 2.1: Chuẩn bị môi trường Python & Cài đặt thư viện
Mở cửa sổ dòng lệnh (PowerShell) tại thư mục gốc của repository:
```powershell
# 1. Kích hoạt môi trường ảo Virtualenv
.\.venv\Scripts\activate

# 2. Cài đặt các thư viện Python
pip install -r requirements.txt
```

### Bước 2.2: Khởi tạo cơ sở dữ liệu & Cào thực đơn An Nam Quán
Chạy lệnh seeder để cào thực đơn thực tế từ `annamquan.info`, tạo sơ đồ 17 bàn 2D và nạp tài khoản RBAC:
```powershell
python crawler_seeder.py
```
> **Dữ liệu được nạp tự động:**
> - 17 bàn ăn theo mặt bằng 2D phân bổ 3 phân khu: Sân vườn (`SV-01..04`), Sảnh chính (`T-01..09`), Phòng VIP (`VIP-01..04`).
> - 23 món ăn đặc sắc kèm hình ảnh niêu đất chuẩn từ CDN Pancake An Nam Quán.
> - Tài khoản mẫu `admin` (`Admin@123`) và `staff` (`Staff@123`).

---

### Bước 2.3: Cài đặt và Build 2 ứng dụng React SPA từ thư mục Figma
*(Lưu ý: Thư mục `dist` đã được build sẵn trong repository. Bạn có thể chạy lại lệnh sau bất cứ khi nào muốn rebuild mã nguồn Frontend)*:

```powershell
# 1. Build Giao diện Khách hàng React SPA (Build An Nam Reservation System)
cd "src/frontend/Build An Nam Reservation System"
npm install
npm run build
cd ../../..

# 2. Build Giao diện Quản trị React SPA (Quản trị Đặt Bàn Nhà Hàng)
cd "src/frontend/Quản trị Đặt Bàn Nhà Hàng"
npm install
npm run build
cd ../../..
```

---

### Bước 2.4: Khởi chạy Server ứng dụng Flask
Khởi chạy Backend Flask (Tự động phục vụ cả 2 bundle React SPA):
```powershell
python run.py
```
> **Các địa chỉ truy cập:**
> - 🏠 **Giao diện Khách Hàng (React SPA 5 bước Figma):** `http://127.0.0.1:5000/`
>   + Hỗ trợ các route con: `/#/dat-ban`, `/#/thuc-don`, `/#/xac-nhan`, `/#/thanh-toan`, `/#/ket-qua`
> - 👔 **Giao diện Quản Trị / Nhân Viên (React Admin SPA Figma):** `http://127.0.0.1:5000/admin` (hoặc `http://127.0.0.1:5000/admin/spa`)
> - 🔐 **Trang Đăng Nhập Quản Trị Nhanh:** `http://127.0.0.1:5000/admin/login`
> - 👨‍🍳 **Màn Hình Bếp Gom Món (Pre-orders):** `http://127.0.0.1:5000/admin/preorders`
> - 🖼️ **Logo Nhà Hàng Tĩnh:** `http://127.0.0.1:5000/assets/image/logo.jpg`

---

### Bước 2.5: Khởi chạy Demo từ xa qua Gradio Public Tunnel (Khuyên Dùng Để Báo Cáo)
Nếu cần trình chiếu từ xa hoặc demo trên điện thoại cá nhân không chung mạng LAN:
```powershell
python demo_gradio.py
```
Terminal sẽ hiển thị đường link public có dạng:  
👉 **`https://xxxx.gradio.live`** (Truy cập trực tiếp toàn bộ giao diện mà không cần mở port modem).

---

## 3. CÁC KỊCH BẢN KIỂM THỬ NGHIỆP VỤ (TEST SCENARIOS)

---

### KỊCH BẢN 1: QUY TRÌNH KHÁCH HÀNG ĐẶT BÀN & ĐẶT MÓN (CUSTOMER JOURNEY)
**Mục tiêu:** Kiểm tra luồng 5 bước, sơ đồ bàn 2D, chọn món đặt trước, tính cọc 20%, khóa giữ bàn 15 phút và tra cứu.

* **Bước 1.1:** Mở trình duyệt, truy cập `http://127.0.0.1:5000/booking`.
* **Bước 1.2 (Sơ đồ 2D):**
  - Chọn ngày đến ăn (mặc định hôm nay hoặc chọn ngày tương lai).
  - Chọn ca phục vụ: Ví dụ `18:00 - 20:00 (Tối)`.
  - Chọn số lượng khách: `4 khách`.
  - Trên sơ đồ mặt bằng, click chọn một bàn màu xanh lá (ví dụ bàn `T-03` hoặc `SV-01`).
  - *Quan sát:* Bàn được chọn chuyển sang viền màu đỏ gạch `#9E3B28`, hiển thị tên bàn và sức chứa.
  - Điền thông tin khách hàng:
    - Họ tên: `Nguyễn Văn An`
    - Số điện thoại: `0905123456`
    - Email: `an.nguyen@example.com`
  - Bấm **"Tiếp Tục: Chọn Món Ăn"** -> Chuyển sang Bước 2.
* **Bước 1.3 (Thực đơn số):**
  - Giao diện thực đơn phân loại: Cơm niêu, Món mặn kho tộ, Canh/Rau, Đồ uống.
  - Tăng số lượng món:
    - 2 suất *Cơm Niêu Truyền Thống Đất Nung* (45.000 đ)
    - 1 suất *Cá Bống Kho Tộ Niêu Đất* (105.000 đ)
    - 1 tô *Canh Cua Đồng Rau Đay Cà Pháo* (75.000 đ)
  - *Quan sát:* Thanh tóm tắt ghim ở chân trang (*Sticky Bar*) tự động cập nhật:
    - Tổng tiền món: `270.000 đ`
    - Tiền đặt cọc bắt buộc (20%): `54.000 đ`
  - Bấm **"Tiếp Tục: Xác Nhận Đơn Đặt"** -> Chuyển sang Bước 3.
* **Bước 1.4 (Xác nhận & Khóa giữ bàn):**
  - Kiểm tra bảng kê: Thông tin khách, Bàn đã chọn, Danh sách món chi tiết.
  - Bấm **"Tiến Hành Giữ Bàn & Thanh Toán Cọc"**.
  - *Quan sát Backend:* Hệ thống kích hoạt khóa giữ bàn độc quyền trong 15 phút (`hold_expires_at = now() + 15m`). Bàn chuyển sang màu Vàng cam trên toàn hệ thống.
* **Bước 1.5 (Thanh toán VietQR):**
  - Màn hình hiển thị mã QR động VietQR với:
    - Ngân hàng MBBank, STK `0788661233`, Tên CƠM NIÊU AN NAM.
    - Số tiền chính xác: `54.000 đ`.
    - Cú pháp chuyển khoản duy nhất: `ANNAM_ANxxxxxx`.
  - Đồng hồ đếm ngược **15:00 phút** chạy thời gian thực.
* **Bước 1.6 (Tra cứu thông tin):**
  - Mở tab mới, truy cập `http://127.0.0.1:5000/lookup`.
  - Nhập SĐT `0905123456` hoặc Mã booking vừa sinh -> Hiển thị toàn bộ lịch hẹn, trạng thái đặt cọc và thực đơn đã chọn.

---

### KỊCH BẢN 2: QUY TRÌNH NHÂN VIÊN VẬN HÀNH & BÁO BẾP (STAFF WORKFLOW)
**Mục tiêu:** Kiểm tra khả năng quản lý đơn, xuất phiếu báo bếp cho món niêu, check-in khách vào bàn và hoàn tất dọn bàn.

* **Bước 2.1:** Truy cập `http://127.0.0.1:5000/admin/login`.
  - Bấm nút **"Thu Ngân (Staff)"** (Hệ thống tự điền `staff` / `Staff@123`).
  - Bấm **"Đăng Nhập Hệ Thống"**.
* **Bước 2.2 (Danh sách Booking & 5 Thẻ KPI):**
  - Xem 5 thẻ thống kê trên cùng: *Tổng Bookings, Đã Xác Nhận, Giữ Chỗ (15p), Đang Phục Vụ, Đã Hoàn Tất*.
  - Sử dụng bộ lọc: Lọc theo ca `18:00 - 20:00` hoặc trạng thái đơn.
* **Bước 2.3 (Phiếu báo bếp chuẩn bị món):**
  - Tại dòng đơn của khách có đặt món trước, bấm nút **"Phiếu báo bếp"** (icon ngọn lửa).
  - *Quan sát:* Modal hiển thị phiếu báo bếp với định dạng chuẩn:
    - Tiêu đề: **PHIẾU BÁO BẾP CHUẨN BỊ MÓN - CƠM NIÊU AN NAM**
    - Vị trí: Bàn, Phân khu, Khung giờ khách đến.
    - Danh sách món cần nấu niêu đất, số lượng, ghi chú của khách.
    - Nút **"In Phiếu Cho Nhà Bếp"** kích hoạt lệnh in trực tiếp.
* **Bước 2.4 (Xác nhận cọc thủ công):**
  - Nếu khách nộp tiền mặt tại quầy hoặc chuyển khoản trực tiếp, nhân viên bấm **"Xác Nhận Cọc"** -> Đơn chuyển ngay sang `CONFIRMED`.
* **Bước 2.5 (Khách đến -> Check-in vào bàn):**
  - Khi khách đến nhà hàng, nhân viên bấm **"Vào Bàn"**.
  - Đơn chuyển sang `OCCUPIED`. Bàn trên sơ đồ 2D chuyển sang màu Đỏ gạch.
* **Bước 2.6 (Live Floor Map 2D):**
  - Bấm menu **"Sơ Đồ Bàn Live 2D"** trên Sidebar trái.
  - Click trực tiếp vào bất kỳ bàn nào -> Popup cho phép đổi trạng thái nhanh:
    - `Trống (AVAILABLE)`
    - `Khách vào bàn (OCCUPIED)`
    - `Đã đặt trước (RESERVED)`
* **Bước 2.7 (Khách ăn xong -> Trả bàn & Dọn dẹp):**
  - Tại danh sách booking, bấm **"Hoàn Tất & Dọn"** -> Đơn chuyển sang `COMPLETED`, bàn tự động giải phóng về trạng thái `Trống` sẵn sàng đón lượt khách mới.

---

### KỊCH BẢN 3: MÔ PHỎNG WEBHOOK THANH TOÁN TỰ ĐỘNG & BẢO VỆ XUNG ĐỘT (CONCURRENCY)
**Mục tiêu:** Kiểm thử webhook ngân hàng tự động và cơ chế chống đặt trùng bàn (409 Conflict).

#### Phần A: Kích hoạt Mock Webhook Ngân Hàng
* **Cách 1 (Trực quan trên giao diện):**
  - Tại màn hình thanh toán VietQR (Bước 4 của Khách hàng), bấm nút màu xanh lá **"Mô Phỏng Chuyển Khoản Ngân Hàng Ngay (Demo Test)"**.
  - Màn hình lập tức nhận tín hiệu chuyển sang **Bước 5: Đặt Bàn Thành Công** với đầy đủ mã QR Check-in voucher.
* **Cách 2 (Gửi API Webhook bằng PowerShell/cURL):**
  ```powershell
  # Thay thế MÃ_ĐƠN_CỦA_BẠN (ví dụ AN123456)
  Invoke-RestMethod -Uri "http://127.0.0.1:5000/api/payments/webhook" `
    -Method POST `
    -Headers @{"Content-Type"="application/json"} `
    -Body '{"content":"Chuyen khoan coc ANNAM_AN123456", "amount": 54000}'
  ```
  *Kết quả trả về:* `{"success": true, "message": "Thanh toan coc thanh cong..."}`.

#### Phần B: Thử nghiệm xung đột Concurrency Lock (2 khách tranh 1 bàn)
1. Mở 2 cửa sổ trình duyệt (1 cửa sổ thường và 1 cửa sổ Ẩn danh - Incognito).
2. Tại cả 2 cửa sổ: Cùng chọn ngày hôm nay, cùng ca `18:00 - 20:00`, và cùng chọn bàn `VIP-01`.
3. Cửa sổ 1: Bấm "Tiến hành giữ bàn & thanh toán cọc" trước -> Thành công nhận mã giữ bàn 15 phút.
4. Cửa sổ 2: Bấm sau đó vài giây -> Hệ thống trả về thông báo lỗi:
   > ❌ **Mã lỗi 409 Conflict:** *"Bàn VIP-01 vừa được khách khác chọn trong khung giờ này. Quý khách vui lòng chọn bàn khác!"*
   *Đảm bảo không bao giờ xảy ra tình trạng overbooking.*

---

### KỊCH BẢN 4: QUẢN TRỊ VIÊN BÁO CÁO DOANH THU & QUẢN LÝ THỰC ĐƠN (ADMIN WORKFLOW)
**Mục tiêu:** Kiểm tra các tính năng đặc quyền chỉ dành cho tài khoản Admin.

* **Bước 4.1:** Đăng nhập tài khoản `admin` / `Admin@123`.
* **Bước 4.2 (Báo cáo Doanh thu & Thống kê):**
  - Bấm menu **"Báo Cáo Doanh Thu"** trên Sidebar trái:
    - Thẻ KPI: Tổng doanh thu cọc VietQR thực tế đã thu.
    - Tỷ lệ lấp đầy bàn ăn thời gian thực (%).
    - Biểu đồ cột: Số lượt đặt bàn theo 4 ca phục vụ.
    - Biểu đồ tròn: Phân bổ trạng thái booking (Đã cọc, Giữ chỗ, Đang ăn, Hoàn tất, Đã hủy).
    - Danh sách Top món ăn được khách hàng đặt trước nhiều nhất.
* **Bước 4.3 (Quản lý Thực đơn):**
  - Bấm menu **"Quản Lý Món Ăn"**:
    - Bật/tắt trạng thái món (Đang bán <-> Hết hàng).
    - Sửa đơn giá món ăn.
    - Bấm nút **"Thêm Món Ăn Mới"** để bổ sung món mới vào thực đơn.
* **Bước 4.4 (Nhật ký Audit Trail):**
  - Bấm menu **"Nhật Ký Audit"**:
    - Giám sát toàn bộ log: Khóa bàn, Webhook ngân hàng, Check-in, Hoàn tất và Auto-release sau 15 phút.

---

## 4. CHẠY BỘ KIỂM THỬ TỰ ĐỘNG (AUTOMATED TEST SUITE)

Hệ thống tích hợp bộ unit & integration tests tại `test_system.py` chạy trên SQLite in-memory:
```powershell
python test_system.py
```

### Kết quả chuẩn:
```text
.......
----------------------------------------------------------------------
Ran 7 tests in 8.542s

OK
```
1. `test_database_seeded_properly`: Xác minh 17 bàn 2D, 23 món ăn thực tế và tài khoản RBAC.
2. `test_client_pages`: Xác minh 4 trang khách hàng (`/`, `/booking`, `/menu`, `/lookup`) trả về HTTP 200.
3. `test_api_tables_and_menu`: Kiểm tra các API JSON nạp bàn và thực đơn.
4. `test_booking_concurrency_lock_and_payment`: Khóa giữ bàn 15 phút, phát hiện xung đột 409 Conflict, polling và webhook VietQR.
5. `test_auto_release_expired_holds`: Tự động giải phóng bàn khi hết hạn 15 phút giữ chỗ.
6. `test_rbac_and_admin_portal_flow`: Kiểm soát phân quyền: Staff bị chặn truy cập Báo cáo & Audit logs; Admin có toàn quyền.
7. `test_staff_operational_actions`: Thao tác nghiệp vụ nhân viên (Xác nhận cọc, check-in `OCCUPIED`, hoàn tất `COMPLETED`).

