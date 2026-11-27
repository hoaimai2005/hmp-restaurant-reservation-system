# MODULAR RESTAURANT MANAGEMENT SYSTEM - ARCHITECTURE & DESIGN

Hệ thống **Cơm Quê & Lẩu Việt** được thiết kế theo mô hình **Clean Architecture** đa tầng với kiểm soát truy cập dựa trên vai trò (**RBAC**), kết hợp giữa Web 2D tốc độ cao tải tức thì và phân hệ 3D không gian mở theo nhu cầu (Lazy-loaded Sub-feature).

---

## 1. Sơ Đồ Kiến Trúc Tổng Thể (System Architecture)

```mermaid
graph TD
    subgraph Client_App["Frontend Web Application (Vite + React + TailwindCSS)"]
        Router["React Router (Role-Based Routing)"]
        AuthCtx["AuthContext (JWT Session & Auto Header)"]
        
        Page_Home["CustomerHomePage.tsx (Fast 2D)"]
        Page_Booking["BookingPage.tsx (2D Table List)"]
        Page_Staff["StaffDashboard.tsx (POS Real-time Grid)"]
        Page_Admin["AdminDashboard.tsx (Revenue & Menu CRUD)"]
        Page_Login["LoginPage.tsx (1-Click Test Roles)"]

        subgraph Lazy_3D_Module["Lazy-loaded 3D Spatial Module (React.lazy)"]
            Modal_3D["Restaurant3DModal.tsx (VRAM Unmount on Close)"]
            Scene_3D["SceneContainer.tsx (Daylight & Orbit Controls)"]
            Decor_3D["VietnameseDecor.tsx (Sunlight, Ceiling Fans, Tiles)"]
            Table_Mesh["VietnameseTableMesh.tsx (Rustic Tables & Halos)"]
            
            Modal_3D --> Scene_3D
            Scene_3D --> Decor_3D
            Scene_3D --> Table_Mesh
        end

        Router --> Page_Home
        Router --> Page_Booking
        Router --> Page_Staff
        Router --> Page_Admin
        Router --> Page_Login

        Page_Booking -. "Click 'Xem 3D' (Dynamic Import)" .-> Modal_3D
        Page_Booking <--> AuthCtx
        Page_Staff <--> AuthCtx
        Page_Admin <--> AuthCtx
    end

    subgraph Backend_FastAPI["Backend Application Layer (FastAPI)"]
        Core_Sec["security.py (Bcrypt & JWT HS256)"]
        Core_Dep["dependencies.py (get_current_user & require_roles)"]
        Core_Lock["locks.py (TableLockManager 5m Concurrency Lock)"]

        Router_Auth["/api/auth Router (Login, Register, Me)"]
        Router_Table["/api/tables Router (Floors 1 & 2, Status, POS Orders)"]
        Router_Res["/api/reservations Router (2-Phase Lock & Confirm)"]
        Router_Admin["/api/admin Router (Stats, Menu CRUD, Users)"]

        Service_Auth["AuthService"]
        Service_Table["TableService"]
        Service_Order["OrderService"]
        Service_Res["ReservationService"]
    end

    subgraph Data_Layer["Persistence Layer (SQLAlchemy 2.0 & SQLite WAL)"]
        Model_User["User Model (Role: ADMIN, STAFF, CUSTOMER)"]
        Model_Table["Table Model (Floors 1 & 2, 3D Coordinates)"]
        Model_Res["Reservation Model (State Machine & Tokens)"]
        Model_Menu["MenuItem & Order Models"]
        DB_File[("restaurant.db")]
    end

    AuthCtx <== HTTP / JWT ==> Router_Auth
    Page_Booking <== HTTP ==> Router_Table
    Page_Booking <== HTTP ==> Router_Res
    Page_Staff <== HTTP ==> Router_Table
    Page_Admin <== HTTP ==> Router_Admin

    Router_Auth --> Service_Auth
    Router_Table --> Service_Table
    Router_Table --> Service_Order
    Router_Res --> Service_Res
    Router_Admin --> Model_Menu

    Service_Table --> Core_Lock
    Service_Res --> Core_Lock

    Service_Auth --> Model_User
    Service_Table --> Model_Table
    Service_Order --> Model_Menu
    Service_Res --> Model_Res

    Model_User --> DB_File
    Model_Table --> DB_File
    Model_Res --> DB_File
    Model_Menu --> DB_File
```

---

## 2. Luồng Phân Quyền RBAC (Role-Based Access Control)

```mermaid
flowchart TD
    Start["Người dùng truy cập"] --> CheckAuth{"Đã đăng nhập?"}

    CheckAuth -- Chưa --> AllowPublic["Cho phép truy cập:\n- Trang Chủ (/)\n- Đặt Bàn (/booking)\n- Xem Menu (/)\n- Đăng Nhập (/login)"]
    
    CheckAuth -- Đã có JWT Token --> CheckRole{"Vai trò (Role) người dùng?"}
    
    CheckRole -- "CUSTOMER (Khách Hàng)" --> CustomerAccess["Quyền Khách Hàng:\n- Đặt bàn 2D / 3D\n- Giữ chỗ chống trùng slot 5p\n- Xem lịch sử đặt bàn của mình"]
    
    CheckRole -- "STAFF (Nhân Viên / Thu Ngân)" --> StaffAccess["Quyền Nhân Viên POS:\n- Tất cả quyền Khách Hàng\n- Giao diện POS bàn ăn thời gian thực\n- Chuyển trạng thái bàn (Trống/Ăn/Dọn)\n- Ghi nhận order món & In hóa đơn"]
    
    CheckRole -- "ADMIN (Quản Lý Nhà Hàng)" --> AdminAccess["Quyền Quản Trị Viên:\n- Tất cả quyền Nhân Viên\n- Xem thống kê doanh thu & Tỷ lệ lấp đầy\n- Thêm, sửa, xóa món ăn trong menu\n- Quản lý sơ đồ 14 bàn trên 2 tầng"]

    AllowPublic -. "Click 'Chuyển Role Nhanh' hoặc Đăng nhập" .-> CheckRole
```

---

## 3. Máy Trạng Thái Bàn Ăn Thời Gian Thực (Table Operational State Machine)

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE : Khởi tạo bàn (Màu Xanh Lá)

    AVAILABLE --> SEATED : Nhân viên mở bàn / Khách vào gọi món (Màu Xanh Dương)
    AVAILABLE --> RESERVED : Khách đặt bàn trước qua hệ thống (Màu Đỏ)

    RESERVED --> SEATED : Khách đến nhận bàn & bắt đầu dùng bữa
    RESERVED --> AVAILABLE : Khách hủy đặt / Quá giờ hẹn

    SEATED --> CLEANING : Khách thanh toán hóa đơn / Nhân viên checkout (Màu Cam)
    CLEANING --> AVAILABLE : Nhân viên dọn bàn sạch sẽ sẵn sàng đón khách mới
```
