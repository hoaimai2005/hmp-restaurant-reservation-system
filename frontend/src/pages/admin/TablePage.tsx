import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Eye, LayoutGrid, Map as MapIcon, Plus, Search, Trash2, X } from "lucide-react";
import { Badge, InfoLine, InteractiveTableMap, PageIntro, PaginationBar, StatCard } from "@/components/common";
import type { TableItem } from "@/types";
import { adminApi } from "@/services/api";

export function TablePage({
  onOpenBooking,
  setToast,
}: {
  onOpenBooking: (id: string) => void;
  setToast?: (msg: string) => void;
}) {
  const [liveTables, setLiveTables] = useState<any[]>([]);
  const [tableMeta, setTableMeta] = useState<{ effective_date?: string; effective_slot?: string | null; current_slot?: string | null } | null>(null);
  const [selected, setSelected] = useState<any | null>(null);
  const [dateFilter, setDateFilter] = useState("");
  const [slotFilter, setSlotFilter] = useState("");
  const [filter, setFilter] = useState("Tất cả trạng thái");
  const [query, setQuery] = useState("");
  const [activeArea, setActiveArea] = useState("Sảnh chính");
  const [viewMode, setViewMode] = useState<"visual" | "grid">("visual");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Status update modal
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [newTableStatus, setNewTableStatus] = useState("AVAILABLE");

  // Add table modal
  const [addOpen, setAddOpen] = useState(false);
  const [newNumber, setNewNumber] = useState("");
  const [newArea, setNewArea] = useState("Sân vườn");
  const [newZone, setNewZone] = useState("Sảnh chính");
  const [newCapacity, setNewCapacity] = useState(4);

  const mapTableRow = (t: any) => {
    const rawSt = t.slot_effective_status || t.status;
    const statusLabel =
      rawSt === "AVAILABLE"
        ? "Trống"
        : rawSt === "HOLDING" || rawSt === "RESERVED"
          ? "Đã đặt"
          : rawSt === "OCCUPIED"
            ? "Đang phục vụ"
            : rawSt === "MAINTENANCE"
              ? "Bảo trì"
              : "Đã hoàn tất";
    return {
      dbId: t.id,
      id: t.table_number,
      area: t.area || "Sảnh chính",
      zone: t.zone || "Sảnh chính",
      capacity: t.capacity || 4,
      capacity_label: t.capacity_label,
      pos_x: t.pos_x,
      pos_y: t.pos_y,
      rawStatus: rawSt,
      status: statusLabel,
      time:
        t.current_time_slot ||
        (rawSt === "AVAILABLE"
          ? "Sẵn sàng"
          : rawSt === "MAINTENANCE"
            ? "Tạm ngưng phục vụ"
            : t.area || "Đang sử dụng"),
      booking: t.current_booking_code || "",
      customer: t.current_customer_name || "",
      guests: t.current_party_size || 0,
    };
  };

  const loadTables = (d = dateFilter, s = slotFilter) => {
    adminApi
      .getTables({ date: d, slot: s })
      .then((res) => {
        if (res.success && Array.isArray(res.tables)) {
          const mapped = res.tables.map(mapTableRow);
          setLiveTables(mapped);
          if (res.meta) setTableMeta(res.meta);
          setSelected((prev: any) =>
            prev ? mapped.find((m) => m.id === prev.id) || mapped[0] || null : mapped[0] || null
          );
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadTables(dateFilter, slotFilter);
    const timer = window.setInterval(() => loadTables(dateFilter, slotFilter), 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        loadTables(dateFilter, slotFilter);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [dateFilter, slotFilter]);

  const visible = useMemo(
    () =>
      liveTables.filter(
        (t) =>
          (filter === "Tất cả trạng thái" || t.status === filter) &&
          t.id.toLowerCase().includes(query.toLowerCase())
      ),
    [liveTables, filter, query]
  );

  const totalPages = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedVisible = useMemo(
    () => visible.slice((safePage - 1) * pageSize, safePage * pageSize),
    [visible, safePage, pageSize]
  );

  const mapTables: TableItem[] = useMemo(
    () =>
      visible.map((t) => ({
        id: t.dbId,
        table_number: t.id,
        area: t.area,
        capacity: t.capacity,
        capacity_label: t.capacity_label,
        pos_x: t.pos_x,
        pos_y: t.pos_y,
        status: t.rawStatus || "AVAILABLE",
        current_booking_code: t.booking,
        current_customer_name: t.customer,
        current_party_size: t.guests,
        current_time_slot: t.time,
      })),
    [visible]
  );

  const freeCount = liveTables.filter((t) => t.status === "Trống").length;
  const reservedCount = liveTables.filter((t) => t.status === "Đã đặt").length;
  const servingCount = liveTables.filter((t) => t.status === "Đang phục vụ").length;
  const doneCount = liveTables.filter((t) => t.status === "Bảo trì" || t.status === "Đã hoàn tất").length;

  const tableTone = (status: string) =>
    status === "Trống"
      ? "free"
      : status === "Đã đặt"
        ? "reserved"
        : status === "Đang phục vụ"
          ? "serving"
          : "done";

  const handleSaveStatus = async () => {
    if (!selected?.dbId) return;
    try {
      const res = await adminApi.updateTableStatus(selected.dbId, newTableStatus);
      if (res.success) {
        setLiveTables((prev) =>
          prev.map((t) =>
            t.dbId === selected.dbId ? mapTableRow({ ...t, table_number: t.id, status: newTableStatus, slot_effective_status: newTableStatus }) : t
          )
        );
        setToast?.(`Đã cập nhật bàn ${selected.id} sang ${newTableStatus}.`);
        setStatusModalOpen(false);
        loadTables();
      } else {
        alert(res.message || "Không thể cập nhật trạng thái bàn!");
      }
    } catch (err: any) {
      alert(err?.message || "Lỗi khi cập nhật trạng thái bàn!");
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNumber.trim()) {
      alert("Vui lòng nhập mã bàn!");
      return;
    }
    try {
      const res = await adminApi.createTable({
        table_number: newNumber.trim().toUpperCase(),
        area: newArea,
        zone: newZone,
        capacity: newCapacity,
      });
      if (res.success) {
        setToast?.(`Đã thêm bàn ${newNumber.toUpperCase()} thành công!`);
        setAddOpen(false);
        setNewNumber("");
        loadTables();
      } else {
        alert(res.message || "Không thể thêm bàn mới!");
      }
    } catch (err: any) {
      alert(err?.message || "Lỗi khi thêm bàn mới!");
    }
  };

  const handleDeleteTable = async (t: any) => {
    if (!window.confirm(`Xóa bàn ${t.id} khỏi sơ đồ nhà hàng?`)) return;
    try {
      const res = await adminApi.deleteTable(t.dbId);
      if (res.success) {
        setToast?.(res.message || `Đã xóa bàn ${t.id}.`);
        loadTables();
      } else {
        alert(res.message || "Không thể xóa bàn này!");
      }
    } catch (err: any) {
      alert(err?.message || "Không thể xóa bàn đã có đơn đặt!");
    }
  };

  return (
    <>
      <PageIntro
        title="Quản lý tình trạng bàn"
        description="Theo dõi tình trạng sử dụng bàn theo thời gian thực hoặc theo ngày/khung giờ."
        actions={
          <>
            <label className="field compact">
              <CalendarDays size={16} />
              <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
            </label>
            <label className="select-field compact">
              <select value={slotFilter} onChange={(e) => setSlotFilter(e.target.value)}>
                <option value="">Khung giờ hiện tại</option>
                <option value="08:00-10:00">08:00 – 10:00</option>
                <option value="10:00-12:00">10:00 – 12:00</option>
                <option value="12:00-14:00">12:00 – 14:00</option>
                <option value="14:00-16:00">14:00 – 16:00</option>
                <option value="16:00-18:00">16:00 – 18:00</option>
                <option value="18:00-20:00">18:00 – 20:00</option>
                <option value="20:00-22:00">20:00 – 22:00</option>
              </select>
            </label>
            <button type="button" className="button primary" onClick={() => setAddOpen(true)}>
              <Plus size={16} /> Thêm bàn mới
            </button>
          </>
        }
      />
      <div className="stats-grid five">
        <StatCard label="Tổng số bàn" value={liveTables.length} note="Toàn nhà hàng" />
        <StatCard label="Bàn trống" value={freeCount} note="Sẵn sàng phục vụ" tone="green" />
        <StatCard label="Bàn đã đặt" value={reservedCount} note="Giữ chỗ / Đã đặt" tone="orange" />
        <StatCard
          label="Đang phục vụ"
          value={servingCount}
          note="Có khách tại bàn"
          tone="red"
        />
        <StatCard label="Bảo trì / Hoàn tất" value={doneCount} note="Tạm khóa / Làm mới" tone="gray" />
      </div>
      <section className="card table-toolbar">
        <div className="legend">
          <span>
            <i className="free" />
            Trống
          </span>
          <span>
            <i className="reserved" />
            Đã đặt
          </span>
          <span>
            <i className="serving" />
            Đang phục vụ
          </span>
          <span>
            <i className="done" />
            Bảo trì
          </span>
        </div>
        <div className="toolbar-filters">
          <label className="search-field small">
            <Search size={16} />
            <input
              placeholder="Tìm mã bàn..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="select-field small">
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option>Tất cả trạng thái</option>
              <option>Trống</option>
              <option>Đã đặt</option>
              <option>Đang phục vụ</option>
              <option>Bảo trì</option>
            </select>
          </label>
        </div>
      </section>
      <div className="floor-layout">
        <section className="card floor-card">
          <div className="card-heading">
            <div>
              <h2>Sơ đồ bàn · Tất cả khu vực</h2>
              <p>
                {tableMeta?.effective_date
                  ? `Giờ Việt Nam (${tableMeta.effective_date}) · ${
                      slotFilter
                        ? `Khung giờ ${slotFilter}`
                        : tableMeta.effective_slot
                          ? `Khung giờ hiện tại (${tableMeta.effective_slot})`
                          : dateFilter
                            ? "Tất cả khung giờ"
                            : "Hiện tại ngoài khung giờ đặt chỗ"
                    }`
                  : "Nhấn vào bàn để xem thông tin chi tiết"}
              </p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <div className="inline-flex rounded-xl border border-[#EBE5DF] bg-[#F8F6F3] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("visual")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer border-0 transition-all ${
                    viewMode === "visual"
                      ? "bg-[#5C2C1D] text-white shadow-xs"
                      : "bg-transparent text-[#675A53] hover:text-[#2A2421]"
                  }`}
                >
                  <MapIcon size={14} /> Sơ đồ ảnh
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold cursor-pointer border-0 transition-all ${
                    viewMode === "grid"
                      ? "bg-[#5C2C1D] text-white shadow-xs"
                      : "bg-transparent text-[#675A53] hover:text-[#2A2421]"
                  }`}
                >
                  <LayoutGrid size={14} /> Dạng lưới
                </button>
              </div>
              <Badge tone="neutral">{visible.length} bàn</Badge>
            </div>
          </div>
          {viewMode === "visual" ? (
            <div style={{ padding: "16px" }}>
              <InteractiveTableMap
                tables={mapTables}
                selectedTableNumber={selected?.id}
                activeArea={activeArea}
                onAreaChange={setActiveArea}
                onSelectTable={(tbl) => {
                  const found = liveTables.find((x) => x.id === tbl.table_number);
                  if (found) setSelected(found);
                }}
                mode="admin"
                showAreaTabs
              />
            </div>
          ) : (
            <>
              <div className="table-grid">
                {pagedVisible.map((t) => (
                  <button
                    key={t.id}
                    className={`table-tile ${tableTone(t.status)} ${selected?.id === t.id ? "selected" : ""}`}
                    onClick={() => setSelected(t)}
                  >
                    <div className="table-visual">
                      <div className="chair top" />
                      <div className="table-shape">
                        <span>{t.id}</span>
                        <strong>{t.capacity_label || `${t.capacity} người`}</strong>
                      </div>
                      <div className="chair bottom" />
                    </div>
                    <Badge tone={tableTone(t.status)}>{t.status}</Badge>
                    <small>{t.time}</small>
                  </button>
                ))}
              </div>
              {visible.length > 0 && (
                <PaginationBar
                  currentPage={safePage}
                  totalPages={totalPages}
                  totalItems={visible.length}
                  pagedCount={pagedVisible.length}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={setPageSize}
                  itemLabel="bàn"
                />
              )}
            </>
          )}
        </section>
        <aside className="card table-detail">
          <div className="section-title">
            <h2>Chi tiết bàn</h2>
          </div>
          {selected ? (
            <>
              <div className="big-table-code">
                <span>Bàn · {selected.area}</span>
                <strong>{selected.id}</strong>
              </div>
              <InfoLine label="Sức chứa" value={`${selected.capacity} người`} />
              <InfoLine
                label="Trạng thái"
                value={<Badge tone={tableTone(selected.status)}>{selected.status}</Badge>}
              />
              {selected.booking ? (
                <>
                  <InfoLine label="Mã booking" value={selected.booking} />
                  <InfoLine label="Khách hàng" value={selected.customer} />
                  <InfoLine label="Thời gian" value={selected.time} />
                  <InfoLine label="Số khách" value={`${selected.guests} người`} />
                  <button
                    type="button"
                    className="button primary full"
                    onClick={() => onOpenBooking(selected.booking)}
                  >
                    <Eye size={15} /> Xem chi tiết booking
                  </button>
                  <button
                    type="button"
                    className="button secondary full"
                    onClick={() => {
                      setNewTableStatus(selected.rawStatus || "AVAILABLE");
                      setStatusModalOpen(true);
                    }}
                  >
                    Cập nhật tình trạng
                  </button>
                </>
              ) : (
                <div className="table-ready">
                  <strong>
                    {selected.rawStatus === "MAINTENANCE"
                      ? "Bàn đang bảo trì"
                      : selected.rawStatus === "OCCUPIED"
                        ? "Bàn đang phục vụ"
                        : selected.rawStatus === "RESERVED" || selected.rawStatus === "HOLDING"
                          ? "Bàn đã đặt / giữ chỗ"
                          : "Bàn đang sẵn sàng"}
                  </strong>
                  <span>
                    {selected.rawStatus === "MAINTENANCE"
                      ? "Bàn tạm khóa, không nhận đặt bàn mới."
                      : selected.rawStatus === "OCCUPIED" || selected.rawStatus === "RESERVED"
                        ? "Trạng thái được cập nhật trực tiếp tại sảnh."
                        : "Chưa có booking trong khung giờ này."}
                  </span>
                  <button
                    type="button"
                    className="button secondary full"
                    onClick={() => {
                      setNewTableStatus(selected.rawStatus || "AVAILABLE");
                      setStatusModalOpen(true);
                    }}
                  >
                    Cập nhật tình trạng
                  </button>
                  <button
                    type="button"
                    className="button ghost full"
                    style={{ color: "#C62828", marginTop: "6px" }}
                    onClick={() => handleDeleteTable(selected)}
                  >
                    <Trash2 size={15} /> Xóa bàn này
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="muted">Chọn một bàn trên sơ đồ để xem chi tiết.</p>
          )}
        </aside>
      </div>

      {statusModalOpen && selected && (
        <div className="modal-backdrop" onMouseDown={() => setStatusModalOpen(false)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()} style={{ maxWidth: "420px" }}>
            <div className="modal-head">
              <div>
                <span>TRẠNG THÁI BÀN</span>
                <h2>Cập nhật bàn {selected.id}</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Đóng" onClick={() => setStatusModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: "16px 0" }}>
              <label style={{ fontWeight: 700, display: "block", marginBottom: "8px" }}>
                Chọn trạng thái mới <span style={{ color: "#9E3B28" }}>*</span>
              </label>
              <select
                value={newTableStatus}
                onChange={(e) => setNewTableStatus(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e5ded7", background: "#fff" }}
              >
                <option value="AVAILABLE">Trống (AVAILABLE)</option>
                <option value="RESERVED">Đã đặt trước (RESERVED)</option>
                <option value="OCCUPIED">Đang phục vụ (OCCUPIED)</option>
                <option value="MAINTENANCE">Bảo trì (MAINTENANCE)</option>
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="button secondary" onClick={() => setStatusModalOpen(false)}>Hủy</button>
              <button type="button" className="button primary" onClick={handleSaveStatus}>Lưu trạng thái</button>
            </div>
          </div>
        </div>
      )}

      {addOpen && (
        <div className="modal-backdrop" onMouseDown={() => setAddOpen(false)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()} style={{ maxWidth: "440px" }}>
            <div className="modal-head">
              <div>
                <span>CẤU HÌNH SƠ ĐỒ BÀN</span>
                <h2>Thêm bàn mới</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Đóng" onClick={() => setAddOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddTable} style={{ display: "flex", flexDirection: "column", gap: "12px", padding: "16px 0" }}>
              <div>
                <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>
                  Mã bàn <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <input type="text" required placeholder="VD: SV-07" value={newNumber} onChange={(e) => setNewNumber(e.target.value)} style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>
                    Khu vực <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <select value={newArea} onChange={(e) => { setNewArea(e.target.value); setNewZone(e.target.value); }} style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e5ded7", background: "#fff" }}>
                    <option value="Sân vườn">Sân vườn</option>
                    <option value="Sảnh chính">Sảnh chính</option>
                    <option value="Phòng VIP">Phòng VIP</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "5px" }}>
                    Số chỗ ngồi <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <input type="number" min={1} max={30} required value={newCapacity} onChange={(e) => setNewCapacity(Number(e.target.value))} style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }} />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="button secondary" onClick={() => setAddOpen(false)}>Hủy</button>
                <button type="submit" className="button primary">Thêm bàn</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

