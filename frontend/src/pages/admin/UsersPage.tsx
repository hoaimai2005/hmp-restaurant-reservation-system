import { useEffect, useMemo, useState } from "react";
import { Edit3, Search, SlidersHorizontal, Trash2, UserPlus, X } from "lucide-react";
import { PageIntro, PaginationBar, StatCard } from "@/components/common";
import type { AdminBooking, AdminUserItem, BookingStatusLabel } from "@/types";
import { initialAdminTables, initialUsersList, money, totalDishValue } from "./adminData";
import { adminApi } from "@/services/api";

export function UsersPage({ setToast }: { setToast: (msg: string) => void }) {
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUserItem | null>(null);

  // Form states
  const [formUsername, setFormUsername] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formFullName, setFormFullName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formRole, setFormRole] = useState<"ADMIN" | "STAFF">("STAFF");
  const [formIsActive, setFormIsActive] = useState(true);

  // Load users from API
  const loadUsers = () => {
    adminApi
      .getUsers()
      .then((res) => {
        if (res.success && Array.isArray(res.users)) {
          setUsers(res.users);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = search.toLowerCase().trim();
    return users.filter((u) => {
      const matchQuery =
        !q ||
        u.username.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.phone && u.phone.includes(q));
      const matchRole = roleFilter === "ALL" || u.role === roleFilter;
      return matchQuery && matchRole;
    });
  }, [users, search, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedUsers = useMemo(
    () => filteredUsers.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredUsers, safePage, pageSize]
  );

  const adminCount = users.filter((u) => u.role === "ADMIN").length;
  const staffCount = users.filter((u) => u.role === "STAFF").length;

  const handleOpenAdd = () => {
    setFormUsername("");
    setFormPassword("");
    setFormFullName("");
    setFormEmail("");
    setFormPhone("");
    setFormRole("STAFF");
    setFormIsActive(true);
    setAddModalOpen(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formUsername.trim() || !formPassword.trim() || !formFullName.trim()) {
      alert("Vui lòng điền đủ Tên đăng nhập, Mật khẩu và Họ tên!");
      return;
    }

    try {
      const data = await adminApi.createUser({
        username: formUsername.trim(),
        password: formPassword.trim(),
        full_name: formFullName.trim(),
        email: formEmail.trim() || null,
        phone: formPhone.trim() || null,
        role: formRole,
        is_active: formIsActive,
      });
      if (data.success) {
        setToast(`Đã thêm thành công tài khoản '${formUsername}'!`);
        setAddModalOpen(false);
        loadUsers();
      } else {
        alert(data.message || "Không thể tạo tài khoản!");
      }
    } catch (err: any) {
      alert(err?.message || "Lỗi kết nối máy chủ khi tạo tài khoản!");
    }
  };

  const handleOpenEdit = (user: AdminUserItem) => {
    setEditUser(user);
    setFormFullName(user.full_name);
    setFormEmail(user.email || "");
    setFormPhone(user.phone || "");
    setFormRole(user.role);
    setFormIsActive(user.is_active);
    setFormPassword("");
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;

    try {
      const data = await adminApi.updateUser(editUser.id, {
        full_name: formFullName.trim(),
        email: formEmail.trim() || null,
        phone: formPhone.trim() || null,
        role: formRole,
        is_active: formIsActive,
        password: formPassword.trim() || undefined,
      });
      if (data.success) {
        setToast(`Đã cập nhật thông tin tài khoản '${editUser.username}'!`);
        setEditUser(null);
        loadUsers();
      } else {
        alert(data.message || "Không thể cập nhật!");
      }
    } catch (err: any) {
      alert(err?.message || "Lỗi kết nối máy chủ khi cập nhật tài khoản!");
    }
  };

  const handleDeleteUser = async (user: AdminUserItem) => {
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản '${user.username}' (${user.full_name}) khỏi hệ thống?`,
      )
    ) {
      return;
    }

    try {
      const data = await adminApi.deleteUser(user.id);
      if (data.success) {
        setToast(`Đã xóa vĩnh viễn tài khoản '${user.username}'!`);
        loadUsers();
      } else {
        alert(data.message || "Không thể xóa tài khoản!");
      }
    } catch (err: any) {
      alert(err?.message || "Lỗi kết nối máy chủ khi xóa tài khoản!");
    }
  };

  return (
    <>
      <PageIntro
        title="Quản lý Nhân sự & Phân quyền"
        description="Admin có thể tạo mới, xem, cập nhật thông tin và xóa tài khoản của Admin, Admin khác hoặc Nhân viên."
        actions={
          <button className="button primary" onClick={handleOpenAdd}>
            <UserPlus size={16} /> Thêm tài khoản mới
          </button>
        }
      />

      <div className="stats-grid three" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        <StatCard
          label="Tổng nhân sự hệ thống"
          value={users.length}
          note="Admin & Nhân viên"
          tone="brown"
        />
        <StatCard
          label="Quản trị viên (Admin)"
          value={adminCount}
          note="Toàn quyền hệ thống"
          tone="orange"
        />
        <StatCard
          label="Nhân viên (Staff)"
          value={staffCount}
          note="Phục vụ & Bàn"
          tone="purple"
        />
      </div>

      <section className="card filter-card">
        <div className="filter-title">
          <SlidersHorizontal size={17} />
          <strong>Bộ lọc & Tìm kiếm tài khoản</strong>
        </div>

        <div className="filters booking-filters" style={{ display: "flex", gap: "14px", flexWrap: "wrap", alignItems: "center" }}>
          <label className="search-field" style={{ flex: 1, minWidth: "260px" }}>
            <Search size={16} />
            <input
              type="text"
              placeholder="Tìm theo tên đăng nhập, họ tên, email hoặc SĐT..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>

          <label className="select-field">
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="ALL">Tất cả vai trò</option>
              <option value="ADMIN">Quản trị viên (ADMIN)</option>
              <option value="STAFF">Nhân viên (STAFF)</option>
            </select>
          </label>
        </div>
      </section>

      <section className="card table-card">
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th className="text-center align-middle">ID</th>
                <th className="text-left align-middle">Nhân sự</th>
                <th className="text-center align-middle">Tên đăng nhập</th>
                <th className="text-left align-middle">Thông tin liên hệ</th>
                <th className="text-center align-middle">Vai trò</th>
                <th className="text-center align-middle">Trạng thái</th>
                <th className="text-center align-middle">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: "36px", color: "#8f7c71" }}>
                    Không tìm thấy tài khoản nhân sự phù hợp
                  </td>
                </tr>
              ) : (
                pagedUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="text-center align-middle">
                      <span style={{ fontFamily: "monospace", fontWeight: 700, color: "#8f7c71" }}>
                        #{u.id}
                      </span>
                    </td>
                    <td className="text-left align-middle">
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div
                          style={{
                            width: "38px",
                            height: "38px",
                            borderRadius: "50%",
                            background: u.role === "ADMIN" ? "#8c3325" : "#2563eb",
                            color: "#fff",
                            display: "grid",
                            placeItems: "center",
                            fontWeight: 800,
                            fontSize: "14px",
                          }}
                        >
                          {u.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <strong style={{ display: "block", color: "#38231c", fontSize: "14px" }}>
                            {u.full_name}
                          </strong>
                          <small style={{ color: "#8f7c71", fontSize: "12px" }}>
                            Tạo: {u.created_at || "Ban đầu"}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td className="text-center align-middle">
                      <span
                        style={{
                          fontFamily: "monospace",
                          fontWeight: 700,
                          fontSize: "13px",
                          padding: "4px 8px",
                          borderRadius: "6px",
                          background: "#f7f3ed",
                          border: "1px solid #e6d9d1",
                          color: "#612417",
                        }}
                      >
                        {u.username}
                      </span>
                    </td>
                    <td className="text-left align-middle">
                      <div style={{ fontSize: "13px", color: "#554d48" }}>
                        <div>Email: {u.email || "Chưa cập nhật"}</div>
                        <div style={{ marginTop: "2px" }}>SĐT: {u.phone || "Chưa cập nhật"}</div>
                      </div>
                    </td>
                    <td className="text-center align-middle">
                      {u.role === "ADMIN" ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "4px 10px",
                            borderRadius: "9999px",
                            fontSize: "12px",
                            fontWeight: 800,
                            background: "#fff7ed",
                            color: "#c87a14",
                            border: "1px solid #fde3c8",
                          }}
                        >
                          ADMIN
                        </span>
                      ) : (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "4px 10px",
                            borderRadius: "9999px",
                            fontSize: "12px",
                            fontWeight: 800,
                            background: "#eff6ff",
                            color: "#2563eb",
                            border: "1px solid #bfdbfe",
                          }}
                        >
                          STAFF
                        </span>
                      )}
                    </td>
                    <td className="text-center align-middle">
                      {u.is_active ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "4px 10px",
                            borderRadius: "9999px",
                            fontSize: "12px",
                            fontWeight: 700,
                            background: "#eaf5ec",
                            color: "#228b45",
                          }}
                        >
                          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#228b45" }} />
                          Hoạt động
                        </span>
                      ) : (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "4px 10px",
                            borderRadius: "9999px",
                            fontSize: "12px",
                            fontWeight: 700,
                            background: "#fdecee",
                            color: "#c83838",
                          }}
                        >
                          <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#c83838" }} />
                          Đã khóa
                        </span>
                      )}
                    </td>
                    <td className="text-center align-middle">
                      <div style={{ display: "flex", justifyContent: "center", gap: "8px" }}>
                        <button
                          type="button"
                          className="button secondary"
                          style={{ padding: "4px 10px", minHeight: "32px", fontSize: "12px" }}
                          onClick={() => handleOpenEdit(u)}
                          title="Chỉnh sửa thông tin"
                        >
                          <Edit3 size={14} /> Sửa
                        </button>

                        <button
                          type="button"
                          className="button ghost"
                          style={{ padding: "4px 10px", minHeight: "32px", fontSize: "12px", color: "#c83838" }}
                          onClick={() => handleDeleteUser(u)}
                          title="Xóa tài khoản"
                        >
                          <Trash2 size={14} /> Xóa
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filteredUsers.length}
          pagedCount={pagedUsers.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="tài khoản"
        />
      </section>

      {/* Modal Thêm Tài Khoản Mới */}
      {addModalOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            backdropFilter: "blur(4px)",
            zIndex: 100,
            display: "grid",
            placeItems: "center",
            padding: "20px",
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "20px",
              maxWidth: "520px",
              width: "100%",
              padding: "26px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
              border: "1px solid #e6d9d1",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div
                  style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "12px",
                    background: "#8c3325",
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                    fontWeight: 800,
                  }}
                >
                  <span style={{ fontSize: "11px", letterSpacing: "0.5px" }}>MỚI</span>
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "18px", color: "#38231c", fontWeight: 800 }}>
                    Thêm tài khoản nhân sự
                  </h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "#8f7c71" }}>
                    Tạo tài khoản quản trị (Admin) hoặc nhân viên (Staff)
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                style={{ border: "none", background: "none", cursor: "pointer", color: "#8f7c71", display: "inline-flex" }}
                onClick={() => setAddModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateUser} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Tên đăng nhập *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: nam.nguyen"
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value)}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Mật khẩu khởi tạo *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Mật khẩu truy cập"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px" }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                  Họ và tên nhân sự *
                </label>
                <input
                  type="text"
                  required
                  placeholder="VD: Nguyễn Văn Nam"
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Email liên hệ
                  </label>
                  <input
                    type="email"
                    placeholder="nam@annamquan.info"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    placeholder="0912 345 678"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px" }}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Phân quyền (Role) *
                  </label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as "ADMIN" | "STAFF")}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px", background: "#fff" }}
                  >
                    <option value="STAFF">STAFF (Nhân viên)</option>
                    <option value="ADMIN">ADMIN (Quản trị viên)</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Trạng thái kích hoạt
                  </label>
                  <select
                    value={formIsActive ? "1" : "0"}
                    onChange={(e) => setFormIsActive(e.target.value === "1")}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px", background: "#fff" }}
                  >
                    <option value="1">Kích hoạt ngay (Active)</option>
                    <option value="0">Tạm khóa (Inactive)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
                <button type="button" className="button secondary" onClick={() => setAddModalOpen(false)}>
                  Hủy bỏ
                </button>
                <button type="submit" className="button primary">
                  Lưu tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Chỉnh Sửa Tài Khoản */}
      {editUser && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            backdropFilter: "blur(4px)",
            zIndex: 100,
            display: "grid",
            placeItems: "center",
            padding: "20px",
          }}
        >
          <div
            style={{
              background: "#fff",
              borderRadius: "20px",
              maxWidth: "520px",
              width: "100%",
              padding: "26px",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
              border: "1px solid #e6d9d1",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div
                  style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "12px",
                    background: "#c87a14",
                    color: "#fff",
                    display: "grid",
                    placeItems: "center",
                    fontWeight: 800,
                  }}
                >
                  <span style={{ fontSize: "11px", letterSpacing: "0.5px" }}>SỬA</span>
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "18px", color: "#38231c", fontWeight: 800 }}>
                    Chỉnh sửa tài khoản #{editUser.id}
                  </h3>
                  <p style={{ margin: 0, fontSize: "12px", color: "#8f7c71" }}>
                    Cập nhật thông tin hoặc cấp lại mật khẩu cho {editUser.username}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                style={{ border: "none", background: "none", cursor: "pointer", color: "#8f7c71", display: "inline-flex" }}
                onClick={() => setEditUser(null)}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                  Tên đăng nhập (Cố định)
                </label>
                <input
                  type="text"
                  disabled
                  value={editUser.username}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", background: "#f7f3ed", color: "#8f7c71", fontFamily: "monospace", fontWeight: 700 }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                  Họ và tên nhân sự *
                </label>
                <input
                  type="text"
                  required
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Email liên hệ
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px" }}
                  />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Phân quyền (Role)
                  </label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as "ADMIN" | "STAFF")}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px", background: "#fff" }}
                  >
                    <option value="STAFF">STAFF (Nhân viên)</option>
                    <option value="ADMIN">ADMIN (Quản trị viên)</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "5px" }}>
                    Trạng thái tài khoản
                  </label>
                  <select
                    value={formIsActive ? "1" : "0"}
                    onChange={(e) => setFormIsActive(e.target.value === "1")}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e6d9d1", fontSize: "13.5px", background: "#fff" }}
                  >
                    <option value="1">Hoạt động bình thường</option>
                    <option value="0">Khóa tài khoản</option>
                  </select>
                </div>
              </div>

              <div style={{ background: "#faf4ef", padding: "12px 14px", borderRadius: "12px", border: "1px solid #e6d9d1" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#38231c", marginBottom: "4px" }}>
                  Đổi mật khẩu mới (Nếu cần)
                </label>
                <input
                  type="password"
                  placeholder="Để trống nếu không muốn đổi mật khẩu"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "8px", border: "1px solid #e6d9d1", background: "#fff", fontSize: "13px" }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
                <button type="button" className="button secondary" onClick={() => setEditUser(null)}>
                  Hủy bỏ
                </button>
                <button type="submit" className="button primary" style={{ background: "#c87a14" }}>
                  Cập nhật thông tin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
