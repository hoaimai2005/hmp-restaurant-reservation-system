# 10 CHỨC NĂNG LÕI HỆ THỐNG QUẢN LÝ NHÀ HÀNG & ĐẶT BÀN 3D VIỆT NAM (2 TẦNG)

Hệ thống **Cơm Quê & Lẩu Việt** được tái cấu trúc theo mô hình **Modular Clean Architecture & RBAC (Role-Based Access Control)**, kết hợp trang web 2D tốc độ cao tải tức thì và sơ đồ không gian 3D tương tác lazy-loaded tối ưu VRAM.

---

### 1. Phân Quyền Người Dùng Đa Cấp (RBAC - Role-Based Access Control)
- **Quản lý (Admin):** Toàn quyền kiểm soát hệ thống: theo dõi doanh thu tích lũy, tỷ lệ lấp đầy bàn, quản lý danh mục món ăn (thêm, sửa, xóa, định giá món), xem sơ đồ 14 bàn trên 2 tầng và danh sách nhân sự.
- **Nhân viên (Staff / Thu ngân):** Giao diện POS bàn ăn thời gian thực: mở bàn, check-in khách, cập nhật trạng thái bàn (*Trống, Đang phục vụ, Chờ dọn dẹp, Đã đặt*), ghi nhận order món ăn và in phiếu thanh toán.
- **Khách hàng (Customer):** Khám phá thực đơn 3 miền, đặt bàn trực tuyến theo ngày/giờ/số khách, chọn bàn 2D hoặc mở sơ đồ 3D để chọn góc ngồi ưng ý.

### 2. Kiến Trúc 2D Tải Tức Thì & 3D Lazy-Loaded Tối Ưu VRAM
- Trang chủ (`/`), Trang đặt bàn (`/booking`), Giao diện POS (`/staff`), và Trang quản trị (`/admin`) hoàn toàn là Web 2D siêu tốc (Vite + React + TailwindCSS), dung lượng bundle chỉ **300 kB**, đạt 60 FPS mượt mà.
- Phân hệ 3D Three.js được đóng gói thành chunk riêng biệt (`Restaurant3DModal.js`) và chỉ được kích hoạt tải động (`React.lazy`) khi khách hàng nhấn nút: **"🌿 Xem sơ đồ không gian 3D (Chọn vị trí)"**.
- Tự động hủy (`unmount`) WebGL context khi đóng modal để giải phóng 100% VRAM bộ nhớ đồ họa, không gây nóng máy hay tụt frame.

### 3. Không Gian 3D Phong Cách Nhà Hàng Việt Nam Sáng Sủa
- Thay thế hoàn toàn tông đen tối bằng ánh sáng tự nhiên ban ngày: ánh nắng vàng dịu (`DirectionalLight`) chiếu nghiêng qua vách kính lớn kết hợp ánh sáng khuếch tán dịu mắt (`AmbientLight`).
- Tường sơn vàng nhạt ấm cúng, sàn gạch men sáng bóng phản chiếu ánh sáng nhẹ.
- Chi tiết đặc trưng quán ăn Việt Nam:
  - Vách kính lớn nhìn ra phố xá nhộn nhịp.
  - Quạt trần cánh xanh (`Ceiling Fan`) quay đều đặn tạo cảm giác mát mẻ.
  - Quầy thu ngân mộc mạc bằng gỗ, chậu cây cảnh xanh tươi và cầu thang gỗ dẫn lên lầu.

### 4. Điều Hướng 2 Tầng Thông Minh (Floor Switcher)
- Hỗ trợ chuyển đổi mượt mà giữa **[🏢 Tầng Trệt]** (7 bàn: T1-01 đến T1-07) và **[🏡 Tầng 1 / Lầu]** (7 bàn: T2-01 đến T2-07).
- Tầng trệt: Không gian mở gần quầy thu ngân và cửa sổ ngắm phố.
- Tầng 1 (Lầu): Ban công lộng gió ngắm cảnh đêm thơ mộng, có phòng tiệc VIP 10 chỗ.

### 5. Tương Tác Bàn Ăn Gỗ Mộc (VietnameseTableMesh) & Halo Trực Quan
- Bàn ăn gỗ tự nhiên kèm bộ ghế đẩu / ghế tựa mộc mạc và khay ấm trà.
- Vòng hào quang dưới sàn phản ánh tức thì trạng thái vận hành:
  - **Màu Xanh Ngọc (Emerald):** Bàn trống (`AVAILABLE`).
  - **Màu Xanh Dương (Blue):** Đang phục vụ / Đang ăn (`SEATED`).
  - **Màu Cam Hổ Phách (Amber):** Chờ dọn dẹp (`CLEANING`).
  - **Màu Đỏ Hoa Hồng (Rose):** Đã đặt trước (`RESERVED`).
- Nhãn 3D hiển thị mã bàn (`T1-01`, `T2-01`) và sức chứa khách.

### 6. Xử Lý Race Condition & Khóa Bàn 5 Phút (Atomic Two-Phase Locking)
- Bộ khóa nguyên tử đa luồng `TableLockManager` (`threading.Lock`) trong FastAPI.
- Khi khách hàng nhấn giữ bàn, hệ thống khóa bàn trong 5 phút với mã `lock_token` duy nhất.
- Ngăn chặn tuyệt đối tình trạng 2 khách đặt trùng 1 bàn trong cùng một giây (khách thứ hai lập tức nhận mã phản hồi `409 Conflict`).

### 7. Giao Diện Bàn Ăn POS Cho Nhân Viên Thu Ngân
- Theo dõi tổng quan 14 bàn trên cả 2 tầng theo thời gian thực.
- 1-Click chuyển đổi trạng thái bàn: *Trống -> Đang ăn -> Chờ dọn*.
- Hỗ trợ ghi nhận món ăn (`CreateOrderRequest`), tính tổng tiền tự động, và nút **"Thanh toán & Dọn bàn"** chuyển trạng thái về `CLEANING`.

### 8. Quản Lý Thực Đơn & Danh Mục Món Ăn (Menu Catalog)
- 20 món ăn truyền thống được phân loại theo 5 danh mục: *Khai vị, Món chính, Lẩu & Nướng, Tráng miệng, Đồ uống*.
- Admin có thể thêm món ăn mới, cập nhật giá bán, mô tả hương vị, hoặc xóa món trực tiếp trên Dashboard.

### 9. Báo Cáo Kinh Doanh & Tỷ Lệ Lấp Đầy (Executive Analytics)
- Thống kê doanh thu tích lũy từ các đơn POS đã thanh toán (`PAID`).
- Tỷ lệ lấp đầy bàn ăn (`Occupancy Rate %`) cập nhật liên tục.
- Giám sát số lượng đơn đang phục vụ và tổng số lượng bàn theo tầng.

### 10. Bộ Điều Phối Gốc Đa Tiến Trình & Graceful Shutdown (`main.py`)
- Quản lý đồng bộ Backend FastAPI (`127.0.0.1:8000`) và Frontend Vite (`localhost:5173`).
- Tự động kiểm tra và nạp hạt giống dữ liệu (`seed_db.py`) nếu cơ sở dữ liệu chưa được khởi tạo.
- Hỗ trợ bắt tín hiệu ngắt `Ctrl+C` (`SIGINT`/`SIGTERM`) để dọn dẹp toàn bộ tiến trình sạch sẽ.
