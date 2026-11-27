import { useEffect, useState } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router";
import {
  BookOpen,
  ChefHat,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Table2,
  Utensils,
} from "lucide-react";
import { adminApi } from "@/services/api";
import { BrandLogo, PortalTopbar, Toast } from "@/components/common";
import type { AuthUser } from "@/types";
import { AdminLoginPage } from "../admin/AdminLoginPage";
import { StaffFloorMapPage } from "./StaffFloorMapPage";
import { StaffMenuPage } from "./StaffMenuPage";
import { StaffPreordersPage } from "./StaffPreordersPage";

export function StaffPortalLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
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

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f3ed] text-[#3B1A14] font-semibold">
        Đang kiểm tra phiên nhân viên...
      </div>
    );
  }

  if (!authUser) {
    return (
      <AdminLoginPage
        onLoginSuccess={(user) => {
          setAuthUser(user);
          const role = String(user.role || "").toUpperCase();
          if (role === "ADMIN") {
            navigate("/admin/bookings", { replace: true });
          } else {
            navigate("/staff/floor-map", { replace: true });
          }
        }}
      />
    );
  }

  const isAdmin = String(authUser.role || "").toUpperCase() === "ADMIN";
  const isPreorders = location.pathname.includes("preorders");
  const isMenu = location.pathname.includes("menu");
  const isFloorMap = !isPreorders && !isMenu;
  const pageTitle = isMenu
    ? "Thực đơn nhà hàng"
    : isPreorders
      ? "Quản lý món đặt trước"
      : "Tình trạng bàn";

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
          <button
            type="button"
            className={`nav-item ${isFloorMap ? "active" : ""}`}
            title="Sơ Đồ Bàn Live 2D"
            onClick={() => {
              navigate("/staff/floor-map");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <Table2 size={19} />
            <span>Sơ Đồ Bàn Live 2D</span>
          </button>
          <button
            type="button"
            className={`nav-item ${isPreorders ? "active" : ""}`}
            title="Món Đặt Trước Bếp"
            onClick={() => {
              navigate("/staff/preorders");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <ChefHat size={19} />
            <span>Món Đặt Trước Bếp</span>
          </button>
          <button
            type="button"
            className={`nav-item ${isMenu ? "active" : ""}`}
            title="Thực Đơn"
            onClick={() => {
              navigate("/staff/menu");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <BookOpen size={19} />
            <span>Thực Đơn</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              className="nav-item"
              title="Về trang Quản trị (/admin)"
              onClick={() => {
                navigate("/admin/bookings");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              style={{
                marginTop: "8px",
                borderTop: "1px solid rgba(255,255,255,0.12)",
                paddingTop: "12px",
                color: "#F3C677",
              }}
            >
              <LayoutDashboard size={19} />
              <span>Về trang Quản trị (/admin)</span>
            </button>
          )}
        </nav>

        <div className="sidebar-foot">
          <div className="support-box">
            <div className="support-icon">
              <Utensils size={18} />
            </div>
            <div>
              <strong>Ca phục vụ</strong>
              <span>08:00 – 22:00</span>
            </div>
          </div>
          <button
            type="button"
            className="nav-item logout"
            title="Đăng xuất"
            onClick={() => {
              adminApi.logout().finally(() => {
                setAuthUser(null);
                navigate("/admin/login", { replace: true });
              });
            }}
          >
            <LogOut size={19} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <PortalTopbar
          eyebrow="Cổng Vận Hành & Nhà Bếp"
          title={pageTitle}
          user={authUser}
          onSwitchToAdmin={isAdmin ? () => navigate("/admin/bookings") : undefined}
          onLogout={() => {
            adminApi.logout().finally(() => {
              setAuthUser(null);
              navigate("/admin/login", { replace: true });
            });
          }}
        />
        <main className="content">
          <Routes>
            <Route index element={<StaffFloorMapPage onToast={showToast} />} />
            <Route path="floor-map" element={<StaffFloorMapPage onToast={showToast} />} />
            <Route path="tables" element={<StaffFloorMapPage onToast={showToast} />} />
            <Route path="preorders" element={<StaffPreordersPage />} />
            <Route path="menu" element={<StaffMenuPage />} />
          </Routes>
        </main>
      </div>

      <Toast message={toast} />
    </div>
  );
}
