import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router";
import {
  CalendarDays,
  FileBarChart,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldAlert,
  Table2,
  UsersRound,
  Utensils,
  UtensilsCrossed,
} from "lucide-react";
import { adminApi } from "@/services/api";
import { BrandLogo, PortalTopbar, Toast } from "@/components/common";
import type { AdminBooking, AdminPageKey, AuthUser, BookingStatusLabel } from "@/types";
import { mapApiBookingToAdmin } from "./adminData";
import { AdminLoginPage } from "./AdminLoginPage";
import { BookingPage } from "./BookingPage";
import { BookingDetailPage } from "./BookingDetailPage";
import { TablePage } from "./TablePage";
import { PreordersPage } from "./PreordersPage";
import { MenuPage } from "./MenuPage";
import { AnalyticsPage } from "./AnalyticsPage";
import { UsersPage } from "./UsersPage";
import { LogsPage } from "./LogsPage";

const NAV_ITEMS: Array<{
  key: AdminPageKey;
  path: string;
  label: string;
  icon: any;
  adminOnly?: boolean;
}> = [
  { key: "booking", path: "/admin/bookings", label: "Quản lý Booking", icon: CalendarDays },
  { key: "tables", path: "/admin/tables", label: "Tình trạng bàn", icon: Table2 },
  { key: "preorders", path: "/admin/preorders", label: "Món đặt trước", icon: Utensils },
  { key: "menu", path: "/admin/menu", label: "Quản lý Thực đơn", icon: UtensilsCrossed },
  { key: "analytics", path: "/admin/analytics", label: "Thống kê & Báo cáo", icon: FileBarChart },
  { key: "users", path: "/admin/users", label: "Quản lý nhân sự", icon: UsersRound, adminOnly: true },
  { key: "logs", path: "/admin/logs", label: "Nhật ký Audit", icon: ShieldAlert, adminOnly: true },
];

const PAGE_TITLES: Record<AdminPageKey, string> = {
  booking: "Quản lý Booking",
  detail: "Chi tiết Booking",
  tables: "Tình trạng bàn",
  preorders: "Món đặt trước",
  menu: "Quản lý Thực đơn",
  analytics: "Thống kê & Báo cáo",
  users: "Quản lý Nhân sự & Phân quyền",
  logs: "Nhật ký hệ thống (Audit Trail)",
};

function getPageKey(pathname: string): AdminPageKey {
  if (pathname.includes("/tables") || pathname.includes("/floor-map")) return "tables";
  if (pathname.includes("/preorders")) return "preorders";
  if (pathname.includes("/menu")) return "menu";
  if (pathname.includes("/analytics") || pathname.includes("/statistics")) return "analytics";
  if (pathname.includes("/users")) return "users";
  if (pathname.includes("/logs")) return "logs";
  if (pathname.includes("/bookings/detail")) return "detail";
  return "booking";
}

export function AdminPortalLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [selectedBooking, setSelectedBooking] = useState<AdminBooking | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [toast, setToast] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2800);
  };

  useEffect(() => {
    adminApi
      .me()
      .then((res) => {
        if (res.authenticated && res.user) {
          setAuthUser(res.user);
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, []);

  const loadBookings = () => {
    adminApi
      .getBookings()
      .then((res) => {
        if (res.success && Array.isArray(res.bookings)) {
          const mapped = res.bookings.map(mapApiBookingToAdmin);
          setBookings(mapped);
          setSelectedBooking((prev) =>
            prev ? mapped.find((m) => m.id === prev.id) || mapped[0] || null : mapped[0] || null
          );
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (authUser) {
      loadBookings();
    }
  }, [authUser]);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f3ed] text-[#3B1A14] font-semibold">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!authUser || location.pathname === "/admin/login") {
    return (
      <AdminLoginPage
        onLoginSuccess={(user) => {
          setAuthUser(user);
          const role = String(user.role || "").toUpperCase();
          if (role === "STAFF") {
            navigate("/staff/floor-map", { replace: true });
          } else if (
            location.pathname.startsWith("/admin/") &&
            location.pathname !== "/admin/login"
          ) {
            navigate(location.pathname, { replace: true });
          } else {
            navigate("/admin/bookings", { replace: true });
          }
        }}
      />
    );
  }

  if (String(authUser.role || "").toUpperCase() === "STAFF") {
    return <Navigate to="/staff/floor-map" replace />;
  }

  const activeKey = getPageKey(location.pathname);

  const openBooking = (booking: AdminBooking) => {
    setSelectedBooking(booking);
    navigate("/admin/bookings/detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openBookingById = (id: string) => {
    const found = bookings.find((b) => b.id === id);
    if (found) openBooking(found);
  };

  const saveStatus = async (status: BookingStatusLabel) => {
    if (!selectedBooking) return;
    try {
      const res = await adminApi.updateBookingStatus(selectedBooking.dbId || selectedBooking.id, status);
      if (!res.success) {
        alert(res.message || "Không thể cập nhật trạng thái booking!");
        return;
      }
      if (res.booking) {
        const mapped = mapApiBookingToAdmin(res.booking);
        setSelectedBooking(mapped);
      } else {
        setSelectedBooking((current) => (current ? { ...current, status } : null));
      }
      loadBookings();
      showToast("Đã lưu kết quả phục vụ thành công");
    } catch (err: any) {
      alert(err?.message || "Lỗi kết nối khi lưu trạng thái booking!");
    }
  };

  const handleLogout = () => {
    adminApi.logout().finally(() => {
      setAuthUser(null);
      navigate("/admin/login");
    });
  };

  const visibleNav = NAV_ITEMS.filter((it) => !it.adminOnly || authUser.role === "ADMIN");

  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
        <div className="sidebar-top">
          <BrandLogo variant="sidebar" />
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
            title={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
          >
            {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
        </div>

        <nav>
          {visibleNav.map((item) => {
            const active =
              activeKey === item.key || (item.key === "booking" && activeKey === "detail");
            return (
              <button
                key={item.key}
                type="button"
                className={`nav-item ${active ? "active" : ""}`}
                title={item.label}
                onClick={() => {
                  navigate(item.path);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <item.icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-foot">
          <div className="support-box">
            <div className="support-icon">
              <Utensils size={18} />
            </div>
            <div>
              <strong>Ca làm việc</strong>
              <span>08:00 – 22:00</span>
            </div>
          </div>
          <button type="button" className="nav-item logout" title="Đăng xuất" onClick={handleLogout}>
            <LogOut size={19} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <PortalTopbar eyebrow="Hệ thống quản trị" title={PAGE_TITLES[activeKey]} user={authUser} />
        <main className="content">
          <Routes>
            <Route
              index
              element={
                <BookingPage
                  bookings={bookings}
                  onOpen={openBooking}
                  onRefresh={loadBookings}
                  setToast={showToast}
                />
              }
            />
            <Route
              path="bookings"
              element={
                <BookingPage
                  bookings={bookings}
                  onOpen={openBooking}
                  onRefresh={loadBookings}
                  setToast={showToast}
                />
              }
            />
            <Route
              path="bookings/detail"
              element={
                selectedBooking ? (
                  <BookingDetailPage
                    booking={selectedBooking}
                    onBack={() => navigate("/admin/bookings")}
                    onSave={saveStatus}
                  />
                ) : (
                  <BookingPage
                    bookings={bookings}
                    onOpen={openBooking}
                    onRefresh={loadBookings}
                    setToast={showToast}
                  />
                )
              }
            />
            <Route path="tables" element={<TablePage onOpenBooking={openBookingById} setToast={showToast} />} />
            <Route path="floor-map" element={<TablePage onOpenBooking={openBookingById} setToast={showToast} />} />
            <Route
              path="preorders"
              element={<PreordersPage bookings={bookings} onOpenBooking={openBooking} />}
            />
            <Route path="menu" element={<MenuPage setToast={showToast} />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="statistics" element={<AnalyticsPage />} />
            <Route path="users" element={<UsersPage setToast={showToast} />} />
            <Route path="logs" element={<LogsPage />} />
          </Routes>
        </main>
      </div>

      <Toast message={toast} />
    </div>
  );
}

