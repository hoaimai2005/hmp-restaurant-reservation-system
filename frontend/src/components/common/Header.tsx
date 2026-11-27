import { useState } from "react";
import { Link } from "react-router";
import { Bell, ChevronDown, LayoutDashboard, LogOut, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import type { AuthUser } from "@/types";

export function ClientHeader({
  activeTab,
  onSelectTab,
}: {
  activeTab: string;
  onSelectTab: (tab: string) => void;
}) {
  const tabs = [
    { id: "booking", label: "Đặt bàn trực tuyến", path: "/booking" },
    { id: "menu", label: "Thực đơn", path: "/menu" },
    { id: "about", label: "Giới thiệu", path: "/about" },
    { id: "reviews", label: "Đánh giá", path: "/reviews" },
    { id: "contact", label: "Liên hệ", path: "/contact" },
    { id: "lookup", label: "Tra cứu đơn", path: "/lookup" },
  ];

  return (
    <header className="site-header">
      <div className="header-inner">
        <div style={{ cursor: "pointer" }} onClick={() => onSelectTab("booking")}>
          <BrandLogo />
        </div>
        <nav>
          {tabs.map((t) => (
            <Link
              key={t.id}
              to={t.path}
              className={activeTab === t.id ? "active" : ""}
              onClick={(e) => {
                e.preventDefault();
                onSelectTab(t.id);
              }}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <div style={{ display: "flex", alignItems: "center" }}>
          <Link
            to="/admin/login"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "10px 24px",
              borderRadius: "12px",
              background: "#3B1A14",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: "16.5px",
              textDecoration: "none",
              boxShadow: "0 2px 8px rgba(59,26,20,0.25)",
              transition: "all 0.2s",
            }}
          >
            Đăng Nhập
          </Link>
        </div>
      </div>
    </header>
  );
}

export function PortalTopbar({
  eyebrow = "Hệ thống quản trị",
  title,
  user,
  onSwitchToAdmin,
  onLogout,
}: {
  eyebrow?: string;
  title: string;
  user?: AuthUser | null;
  onSwitchToAdmin?: () => void;
  onLogout?: () => void;
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [alerts, setAlerts] = useState<Array<{ id: string; title: string; detail: string }>>([]);
  const [loadingNotif, setLoadingNotif] = useState(false);

  const toggleNotifications = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (!next) return;
    setLoadingNotif(true);
    try {
      const endpoint = user?.role === "ADMIN" ? "/api/admin/bookings" : "/api/staff/bookings";
      const res = await fetch(endpoint, { credentials: "same-origin" });
      const data = await res.json();
      const rows = Array.isArray(data?.bookings) ? data.bookings : [];
      const mapped = rows
        .filter((b: any) => b.booking_status === "HOLDING" || b.booking_status === "CONFIRMED")
        .slice(0, 5)
        .map((b: any) => ({
          id: b.booking_code,
          title: `#${b.booking_code} · ${b.customer_name}`,
          detail: `${b.booking_date} ${b.time_slot} · Bàn ${b.table_number || b.table_id} (${b.booking_status})`,
        }));
      setAlerts(mapped);
    } catch {
      setAlerts([]);
    } finally {
      setLoadingNotif(false);
    }
  };

  const displayName = user?.full_name || "Quản Lý Nhà Hàng An Nam";
  const roleLabel =
    user?.role === "ADMIN"
      ? "Quản trị viên (Admin)"
      : user?.role === "STAFF"
        ? "Nhân viên & Bếp (Staff)"
        : "Nhân viên quản lý";
  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "AN";

  return (
    <header className="topbar">
      <div className="mobile-title">
        <BrandLogo variant="sidebar" />
      </div>
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <strong className="topbar-title">{title}</strong>
      </div>
      <div className="header-actions" style={{ position: "relative" }}>
        <button
          className="icon-button"
          aria-label="Thông báo"
          title="Thông báo"
          type="button"
          onClick={toggleNotifications}
        >
          <Bell size={19} />
          <i />
        </button>
        {notifOpen && (
          <div
            style={{
              position: "absolute",
              top: "48px",
              right: "120px",
              width: "320px",
              background: "#fff",
              borderRadius: "14px",
              border: "1px solid #e6d9d1",
              boxShadow: "0 14px 32px rgba(0,0,0,0.14)",
              zIndex: 80,
              padding: "14px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", fontWeight: 800, color: "#3B1A14" }}>
              <span>Lịch hẹn sắp tới & giữ chỗ</span>
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={() => setNotifOpen(false)}
                style={{ border: "none", background: "none", cursor: "pointer", color: "#786F6A", display: "inline-flex", alignItems: "center" }}
              >
                <X size={16} />
              </button>
            </div>
            {loadingNotif ? (
              <div style={{ fontSize: "13px", color: "#786F6A", padding: "8px 0" }}>Đang tải thông báo...</div>
            ) : alerts.length === 0 ? (
              <div style={{ fontSize: "13px", color: "#786F6A", padding: "8px 0" }}>Chưa có lịch hẹn mới cần chú ý.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {alerts.map((a) => (
                  <div key={a.id} style={{ background: "#F8F6F3", borderRadius: "10px", padding: "8px 10px", fontSize: "13px" }}>
                    <strong style={{ display: "block", color: "#3B1A14" }}>{a.title}</strong>
                    <span style={{ color: "#554D48" }}>{a.detail}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <div
          className="profile"
          style={{ cursor: onSwitchToAdmin || onLogout ? "pointer" : "default" }}
          onClick={() => {
            if (onSwitchToAdmin || onLogout) {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }
          }}
        >
          <div className="avatar">{initials}</div>
          <div>
            <strong>{displayName}</strong>
            <span>{roleLabel}</span>
          </div>
          {(onSwitchToAdmin || onLogout) && <ChevronDown size={16} />}
        </div>
        {profileOpen && (onSwitchToAdmin || onLogout) && (
          <div
            style={{
              position: "absolute",
              top: "52px",
              right: 0,
              minWidth: "230px",
              background: "#fff",
              borderRadius: "14px",
              border: "1px solid #e6d9d1",
              boxShadow: "0 14px 32px rgba(0,0,0,0.14)",
              zIndex: 85,
              padding: "8px",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}
          >
            {onSwitchToAdmin && (
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onSwitchToAdmin();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "none",
                  background: "#FDF6E7",
                  color: "#9E3B28",
                  fontWeight: 700,
                  fontSize: "13.5px",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <LayoutDashboard size={16} />
                <span>Về trang Quản trị (/admin)</span>
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onLogout();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "none",
                  background: "transparent",
                  color: "#554D48",
                  fontWeight: 600,
                  fontSize: "13.5px",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <LogOut size={16} />
                <span>Đăng xuất</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

