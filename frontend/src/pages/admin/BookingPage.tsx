import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Download,
  Eye,
  Mail,
  RefreshCw,
  Search,
  SlidersHorizontal,
  UserPlus,
  X,
} from "lucide-react";
import { Badge, Button, DepositBadge, EmptyIcon, Modal, PageIntro, PaginationBar, StatCard, StatusBadge } from "@/components/common";
import type { AdminBooking, AdminUserItem, BookingStatusLabel } from "@/types";
import { initialAdminTables, initialUsersList, money, totalDishValue } from "./adminData";
import { adminApi } from "@/services/api";

function getBookingRowTheme(b: AdminBooking) {
  const raw = (b.booking_status || "").toUpperCase();
  const pay = (b.payment_status || "").toUpperCase();

  if (raw === "COMPLETED" || raw === "OCCUPIED" || raw === "CHECKED_IN" || b.status === "Đã phục vụ") {
    return {
      key: "done",
      trClass: "bg-emerald-50/90 hover:bg-emerald-100/80 border-l-4 border-l-emerald-500",
      firstTdBorder: "border-l-4 border-l-emerald-500",
    };
  }
  if (raw === "CANCELLED" || raw === "EXPIRED" || raw === "NO_SHOW" || b.status === "Đã hủy" || b.status === "No-show") {
    return {
      key: "cancelled",
      trClass: "bg-rose-50/90 hover:bg-rose-100/80 border-l-4 border-l-rose-500",
      firstTdBorder: "border-l-4 border-l-rose-500",
    };
  }
  if (raw === "HOLDING" || raw === "HOLD" || raw === "PENDING" || pay === "UNPAID" || b.status === "Chờ đặt cọc") {
    return {
      key: "pending",
      trClass: "bg-amber-50/90 hover:bg-amber-100/80 border-l-4 border-l-amber-500",
      firstTdBorder: "border-l-4 border-l-amber-500",
    };
  }
  if (raw === "CONFIRMED" || raw === "RESERVED" || b.status === "Đã xác nhận") {
    return {
      key: "confirmed",
      trClass: "bg-sky-50/90 hover:bg-sky-100/80 border-l-4 border-l-sky-500",
      firstTdBorder: "border-l-4 border-l-sky-500",
    };
  }
  return {
    key: "pending",
    trClass: "bg-amber-50/90 hover:bg-amber-100/80 border-l-4 border-l-amber-500",
    firstTdBorder: "border-l-4 border-l-amber-500",
  };
}

export function BookingPage({
  bookings,
  onOpen,
  onRefresh,
  setToast,
}: {
  bookings: AdminBooking[];
  onOpen: (b: AdminBooking) => void;
  onRefresh?: () => void;
  setToast?: (msg: string) => void;
}) {
  const todayIso = useMemo(
    () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()),
    [],
  );

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Tất cả trạng thái");
  const [date, setDate] = useState(""); // Mặc định hiển thị Tất cả ngày
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Walk-in / Admin booking creation modal
  const [addOpen, setAddOpen] = useState(false);
  const [availTables, setAvailTables] = useState<any[]>([]);
  const [newCustomer, setNewCustomer] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newDate, setNewDate] = useState(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()));
  const [newSlot, setNewSlot] = useState("11:00-13:00");
  const [newGuests, setNewGuests] = useState(4);
  const [newTableId, setNewTableId] = useState<number>(0);
  const [newNote, setNewNote] = useState("");
  const [creating, setCreating] = useState(false);
  const [remindTarget, setRemindTarget] = useState<AdminBooking | null>(null);
  const [remindNote, setRemindNote] = useState("");
  const [remindSending, setRemindSending] = useState(false);
  const [remindError, setRemindError] = useState("");

  const handleSendReminder = async () => {
    if (!remindTarget?.dbId) return;
    setRemindSending(true);
    setRemindError("");
    try {
      const res = await adminApi.remindBooking(remindTarget.dbId, remindNote.trim() || undefined);
      if (res.success) {
        setToast?.(
          `Đã gửi email nhắc lịch đơn #${remindTarget.id} lúc ${res.reminded_at || "vừa xong"}`
        );
        setRemindTarget(null);
        setRemindNote("");
      } else {
        setRemindError(res.message || "Không thể gửi email nhắc lịch.");
      }
    } catch (err: any) {
      setRemindError(err?.message || "Không thể gửi email nhắc lịch.");
    } finally {
      setRemindSending(false);
    }
  };

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    return bookings.filter((b) => {
      const matchSearch =
        !search || `${b.id} ${b.customer} ${b.phone} ${b.table}`.toLowerCase().includes(search);
      const matchStatus = status === "Tất cả trạng thái" || b.status === status;
      const matchDate = !date || b.date === date;
      return matchSearch && matchStatus && matchDate;
    });
  }, [bookings, query, status, date]);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, status, date, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pagedBookings = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const todayBookings = bookings.filter((b) => b.date === todayIso);
  const totalCount = bookings.length;
  const confirmedCount = bookings.filter((b) => b.status === "Đã xác nhận").length;
  const holdingCount = bookings.filter((b) => b.status === "Chờ đặt cọc").length;
  const cancelledCount = bookings.filter((b) => b.status === "Đã hủy" || b.status === "No-show").length;
  const servedCount = bookings.filter((b) => b.status === "Đã phục vụ").length;

  const reset = () => {
    setQuery("");
    setStatus("Tất cả trạng thái");
    setDate("");
    onRefresh?.();
  };

  const handleExportCsv = () => {
    const headers = ["MaBooking", "KhachHang", "SDT", "Ngay", "KhungGio", "SoKhach", "Ban", "TrangThai", "TienCoc"];
    const rows = filtered.map((b) => [
      b.id,
      b.customer,
      b.phone,
      b.date,
      b.time,
      b.guests,
      b.table,
      b.status,
      b.deposit,
    ]);
    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `annam-bookings-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToast?.(`Đã xuất ${filtered.length} booking ra file CSV.`);
  };

  const openCreateModal = async () => {
    setAddOpen(true);
    try {
      const res = await adminApi.getTables({ date: newDate, slot: newSlot });
      if (res.success && res.tables) {
        setAvailTables(res.tables);
        const firstFree = res.tables.find((t: any) => t.slot_effective_status === "AVAILABLE" || t.status === "AVAILABLE");
        setNewTableId(firstFree ? firstFree.id : res.tables[0]?.id || 0);
      }
    } catch {
      setAvailTables([]);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomer.trim() || !newPhone.trim() || !newTableId) {
      alert("Vui lòng nhập tên khách, SĐT và chọn bàn!");
      return;
    }
    setCreating(true);
    try {
      const res = await adminApi.createBooking({
        customer_name: newCustomer.trim(),
        customer_phone: newPhone.trim(),
        customer_email: newEmail.trim() || null,
        table_id: newTableId,
        booking_date: newDate,
        time_slot: newSlot,
        party_size: newGuests,
        notes: newNote.trim() || null,
        booking_status: "CONFIRMED",
      });
      if (res.success) {
        setToast?.(res.message || "Tạo booking mới thành công!");
        setAddOpen(false);
        setNewCustomer("");
        setNewPhone("");
        setNewEmail("");
        setNewNote("");
        onRefresh?.();
      } else {
        alert(res.message || "Không thể tạo booking!");
      }
    } catch (err: any) {
      alert(err?.message || "Lỗi khi tạo booking mới!");
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <PageIntro
        title="Quản lý Booking"
        description="Theo dõi và quản lý các lượt đặt bàn trực tuyến."
        actions={
          <div style={{ display: "flex", gap: "10px" }}>
            <button type="button" className="button secondary" onClick={handleExportCsv}>
              <Download size={16} /> Xuất danh sách
            </button>
            <button type="button" className="button primary" onClick={openCreateModal}>
              <UserPlus size={16} /> Tạo booking trực tiếp
            </button>
          </div>
        }
      />
      <div className="stats-grid five">
        <StatCard label="Tổng booking" value={totalCount} note={`${todayBookings.length} đơn hôm nay (${todayIso})`} />
        <StatCard
          label="Đã xác nhận"
          value={confirmedCount}
          note={totalCount ? `${Math.round((confirmedCount / totalCount) * 100)}% tổng booking` : "0%"}
          tone="green"
        />
        <StatCard
          label="Chờ đặt cọc"
          value={holdingCount}
          note="Đang giữ bàn 15p"
          tone="orange"
        />
        <StatCard label="Đã hủy" value={cancelledCount} note="Tổng cộng" tone="red" />
        <StatCard label="Đã phục vụ" value={servedCount} note="Check-in / Hoàn tất" tone="purple" />
      </div>
      <section className="card filter-card">
        <div className="filter-title flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={17} />
            <strong>Bộ lọc booking</strong>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDate("")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                date === ""
                  ? "bg-[#7f2f22] text-white border-[#7f2f22] shadow-sm"
                  : "bg-white text-[#4a3a32] border-[#e3d8d1] hover:bg-[#faf5f0]"
              }`}
            >
              Tất cả ngày ({totalCount})
            </button>
            <button
              type="button"
              onClick={() => setDate(todayIso)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                date === todayIso
                  ? "bg-[#7f2f22] text-white border-[#7f2f22] shadow-sm"
                  : "bg-white text-[#4a3a32] border-[#e3d8d1] hover:bg-[#faf5f0]"
              }`}
            >
              Hôm nay ({todayBookings.length})
            </button>
          </div>
        </div>
        <div className="filters booking-filters">
          <label className="search-field">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Mã booking, tên khách, SĐT..."
            />
          </label>
          <label className="field">
            <CalendarDays size={16} />
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className="select-field">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option>Tất cả trạng thái</option>
              <option>Đã xác nhận</option>
              <option>Chờ đặt cọc</option>
              <option>Đã phục vụ</option>
              <option>Đã hủy</option>
              <option>No-show</option>
            </select>
          </label>
          <button type="button" className="button primary" onClick={() => onRefresh?.()}>
            <RefreshCw size={15} /> Làm mới
          </button>
          <button type="button" className="button ghost" onClick={reset}>
            Đặt lại
          </button>
        </div>
      </section>
      <section className="card table-card">
        <div className="card-heading">
          <div>
            <h2>Danh sách booking</h2>
            <p>
              Hiển thị {pagedBookings.length} trên {filtered.length} lượt đặt bàn phù hợp{" "}
              {date === todayIso ? `(Riêng hôm nay ${todayIso})` : date ? `(Ngày ${date})` : "(Tất cả ngày)"}
            </p>
          </div>
          <Badge tone="neutral">{filtered.length} kết quả</Badge>
        </div>
        <div className="px-4 py-2.5 bg-[#fcfaf8] border-b border-[#efe6df] flex flex-wrap items-center gap-3 text-xs text-[#4a3a32]">
          <span className="font-bold text-[#6e5c52] uppercase tracking-wide text-[11px]">Chú thích màu:</span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-900 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Hoàn thành / Check-in ({servedCount})
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-300 text-sky-900 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
            Đã xác nhận / Đặt cọc ({confirmedCount})
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-900 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            Chờ cọc / Giữ chỗ ({holdingCount})
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-300 text-rose-900 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Đã hủy / Hết hạn / No-show ({cancelledCount})
          </span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="text-center align-middle">Mã booking</th>
                <th className="text-left align-middle">Khách hàng</th>
                <th className="text-center align-middle">Ngày giờ đến</th>
                <th className="text-center align-middle">Số khách</th>
                <th className="text-center align-middle">Bàn</th>
                <th className="text-center align-middle">Đặt món</th>
                <th className="text-center align-middle">Tiền cọc</th>
                <th className="text-center align-middle">Trạng thái</th>
                <th className="text-center align-middle">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {pagedBookings.map((b) => {
                const theme = getBookingRowTheme(b);
                const isToday = b.date === todayIso;
                return (
                  <tr
                    key={b.id}
                    onClick={() => onOpen(b)}
                    className={`${theme.trClass} cursor-pointer transition-colors`}
                  >
                    <td className={`text-center align-middle ${theme.firstTdBorder}`}>
                      <strong className="booking-code">{b.id}</strong>
                    </td>
                    <td className="text-left align-middle">
                      <div className="customer-cell">
                        <span>{b.customer}</span>
                        <small>{b.phone}</small>
                      </div>
                    </td>
                    <td className="text-center align-middle">
                      <div className="customer-cell">
                        <span className="inline-flex items-center justify-center gap-1.5">
                          <span>{b.date}</span>
                          {isToday && (
                            <span className="inline-block px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide rounded bg-[#7f2f22] text-white">
                              Hôm nay
                            </span>
                          )}
                        </span>
                        <small>{b.time}</small>
                      </div>
                    </td>
                    <td className="text-center align-middle">
                      <span>{b.guests} khách</span>
                    </td>
                    <td className="text-center align-middle">
                      <Badge tone={b.table === "—" ? "neutral" : "brown"}>{b.table}</Badge>
                    </td>
                    <td className="text-center align-middle">
                      {b.dishes.length ? (
                        <span>{b.dishes.reduce((s, d) => s + d.quantity, 0)} món</span>
                      ) : (
                        <span className="muted">Không</span>
                      )}
                    </td>
                    <td className="text-center align-middle">
                      <DepositBadge status={b.deposit} />
                    </td>
                    <td className="text-center align-middle">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="text-center align-middle">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        {Boolean(b.dbId) &&
                          (b.booking_status === "CONFIRMED" ||
                            b.booking_status === "HOLDING" ||
                            b.status === "Đã xác nhận" ||
                            b.status === "Chờ đặt cọc") && (
                            <button
                              type="button"
                              className="table-action"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRemindTarget(b);
                                setRemindNote("");
                                setRemindError("");
                              }}
                            >
                              <Mail size={14} /> Nhắc lịch
                            </button>
                          )}
                        <button
                          type="button"
                          className="table-action"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpen(b);
                          }}
                        >
                          <Eye size={14} /> Xem
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="empty-state">
            <EmptyIcon label="Trống" />
            <strong>Không tìm thấy booking</strong>
            <span>Hãy thử điều chỉnh bộ lọc tìm kiếm.</span>
          </div>
        )}
        <PaginationBar
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pagedCount={pagedBookings.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="đơn đặt bàn"
        />
      </section>

      {addOpen && (
        <div className="modal-backdrop" onMouseDown={() => setAddOpen(false)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span>ĐẶT BÀN TRỰC TIẾP / QUA ĐIỆN THOẠI</span>
                <h2>Tạo Booking mới</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Đóng" onClick={() => setAddOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "14px 0" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>
                    Họ tên khách <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <input type="text" required value={newCustomer} onChange={(e) => setNewCustomer(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }} />
                </div>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>
                    Số điện thoại <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <input type="tel" required value={newPhone} onChange={(e) => setNewPhone(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>Email</label>
                  <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="Không bắt buộc" style={{ width: "100%", padding: "9px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }} />
                </div>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>
                    Số khách <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <input type="number" min={1} max={20} required value={newGuests} onChange={(e) => setNewGuests(Number(e.target.value))} style={{ width: "100%", padding: "9px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }} />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>
                    Ngày <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <input type="date" required value={newDate} onChange={(e) => setNewDate(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }} />
                </div>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>
                    Khung giờ <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <select value={newSlot} onChange={(e) => setNewSlot(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: "10px", border: "1px solid #e5ded7", background: "#fff" }}>
                    <option value="08:00-10:00">08:00-10:00</option>
                    <option value="10:00-12:00">10:00-12:00</option>
                    <option value="11:00-13:00">11:00-13:00</option>
                    <option value="13:00-15:00">13:00-15:00</option>
                    <option value="15:00-17:00">15:00-17:00</option>
                    <option value="18:00-20:00">18:00-20:00</option>
                    <option value="20:00-22:00">20:00-22:00</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>
                    Chọn bàn <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <select value={newTableId} onChange={(e) => setNewTableId(Number(e.target.value))} style={{ width: "100%", padding: "9px 12px", borderRadius: "10px", border: "1px solid #e5ded7", background: "#fff" }}>
                    {availTables.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.table_number} ({t.capacity} chỗ - {t.area})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>Ghi chú</label>
                <input type="text" value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Tùy chọn" style={{ width: "100%", padding: "9px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }} />
              </div>
              <div className="modal-actions">
                <button type="button" className="button secondary" onClick={() => setAddOpen(false)}>Hủy</button>
                <button type="submit" className="button primary" disabled={creating}>
                  {creating ? "Đang tạo..." : "Xác nhận tạo Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(remindTarget)}
        onClose={() => {
          if (!remindSending) setRemindTarget(null);
        }}
        title={remindTarget ? `Gửi email nhắc lịch · #${remindTarget.id}` : "Gửi email nhắc lịch"}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={remindSending}
              onClick={() => setRemindTarget(null)}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={remindSending}
              onClick={handleSendReminder}
            >
              <Mail size={14} /> {remindSending ? "Đang gửi..." : "Gửi ngay"}
            </Button>
          </>
        }
      >
        {remindTarget && (
          <div className="space-y-3 text-sm text-[#3B1A14]">
            <p className="m-0 rounded-xl bg-[#FDF6E7] border border-[#e6d3a7] px-3 py-2.5 text-xs text-[#6e4715] leading-relaxed">
              Hệ thống đã biên soạn sẵn đầy đủ thông tin đặt bàn, giờ đến và thực đơn đặt trước. Bạn có thể bấm <strong>Gửi ngay</strong> hoặc nhập thêm lời nhắn riêng bên dưới (tùy chọn).
            </p>
            <p className="m-0">
              Khách hàng: <strong>{remindTarget.customer}</strong> ({remindTarget.email || remindTarget.phone})
            </p>
            <p className="m-0 text-[#675A53]">
              Lịch hẹn: <strong>{remindTarget.date}</strong> · Khung giờ{" "}
              <strong>{remindTarget.time}</strong> · Bàn <strong>{remindTarget.table}</strong>
            </p>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-[#786F6A] mb-1.5">
                Lời nhắn đính kèm cho khách (Tùy chọn)
              </label>
              <textarea
                rows={3}
                value={remindNote}
                onChange={(e) => setRemindNote(e.target.value)}
                placeholder="VD: Nhà hàng đã giữ bàn cho quý khách, vui lòng đến đúng giờ..."
                className="w-full rounded-xl border border-[#EBE5DF] bg-[#FAF6F2] p-3 text-sm text-[#2A2421] focus:outline-none focus:border-[#9E3B28]"
              />
            </div>
            {remindError && (
              <div className="p-3 rounded-xl bg-[#FDECEC] border border-[#C83838]/30 text-[#C83838] text-xs font-bold">
                {remindError}
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

