import { useEffect, useMemo, useState } from "react";
import { Armchair, LayoutGrid, Mail, Map as MapIcon, RefreshCw, Search, X } from "lucide-react";
import { staffApi } from "@/services/api";
import { Badge, Button, InteractiveTableMap, Modal, PaginationBar } from "@/components/common";
import type { TableItem } from "@/types";

type TableStatusFilter = "ALL" | "AVAILABLE" | "OCCUPIED" | "RESERVED" | "COMPLETED";

const STATUS_DISPLAY: Record<
  string,
  {
    label: string;
    cardBg: string;
    cardBorder: string;
    iconBg: string;
    iconText: string;
    badgeBg: string;
    badgeText: string;
    detailColor: string;
  }
> = {
  AVAILABLE: {
    label: "Có sẵn",
    cardBg: "bg-white",
    cardBorder: "border-[#EBE5DF]",
    iconBg: "bg-[#EAF5EC]",
    iconText: "text-[#228B45]",
    badgeBg: "bg-[#EAF5EC]",
    badgeText: "text-[#228B45]",
    detailColor: "text-[#228B45]",
  },
  OCCUPIED: {
    label: "Đang phục vụ",
    cardBg: "bg-[#FDECEE]/40",
    cardBorder: "border-[#C83838]/40",
    iconBg: "bg-[#FDECEE]",
    iconText: "text-[#C83838]",
    badgeBg: "bg-[#FDECEE]",
    badgeText: "text-[#C83838]",
    detailColor: "text-[#C83838]",
  },
  RESERVED: {
    label: "Đã đặt",
    cardBg: "bg-[#FDF6E7]/40",
    cardBorder: "border-[#C87A14]/40",
    iconBg: "bg-[#FDF6E7]",
    iconText: "text-[#C87A14]",
    badgeBg: "bg-[#FDF6E7]",
    badgeText: "text-[#C87A14]",
    detailColor: "text-[#C87A14]",
  },
  HOLDING: {
    label: "Đã đặt",
    cardBg: "bg-[#FDF6E7]/40",
    cardBorder: "border-[#C87A14]/40",
    iconBg: "bg-[#FDF6E7]",
    iconText: "text-[#C87A14]",
    badgeBg: "bg-[#FDF6E7]",
    badgeText: "text-[#C87A14]",
    detailColor: "text-[#C87A14]",
  },
  COMPLETED: {
    label: "Đã hoàn tất",
    cardBg: "bg-[#F4EEFB]/40",
    cardBorder: "border-[#7E3BB0]/40",
    iconBg: "bg-[#F4EEFB]",
    iconText: "text-[#7E3BB0]",
    badgeBg: "bg-[#F4EEFB]",
    badgeText: "text-[#7E3BB0]",
    detailColor: "text-[#7E3BB0]",
  },
  MAINTENANCE: {
    label: "Bảo trì",
    cardBg: "bg-[#F5F3F0]",
    cardBorder: "border-[#D6CEC5]",
    iconBg: "bg-[#EBE5DF]",
    iconText: "text-[#6D655E]",
    badgeBg: "bg-[#EBE5DF]",
    badgeText: "text-[#6D655E]",
    detailColor: "text-[#6D655E]",
  },
};

export function StaffFloorMapPage({ onToast }: { onToast: (msg: string) => void }) {
  const [tables, setTables] = useState<TableItem[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [activeArea, setActiveArea] = useState<string>("Sảnh chính");
  const [viewMode, setViewMode] = useState<"visual" | "grid">("visual");
  const [statusFilter, setStatusFilter] = useState<TableStatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedTable, setSelectedTable] = useState<TableItem | null>(null);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingPageSize, setBookingPageSize] = useState(15);
  const [remindTarget, setRemindTarget] = useState<any | null>(null);
  const [remindNote, setRemindNote] = useState("");
  const [remindSending, setRemindSending] = useState(false);
  const [remindError, setRemindError] = useState("");

  const loadAll = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [tblRes, bkgRes] = await Promise.all([staffApi.getTables(), staffApi.getBookings()]);
      if (tblRes.success && Array.isArray(tblRes.tables)) {
        setTables(tblRes.tables);
        setSelectedTable((prev) =>
          prev
            ? tblRes.tables.find((t: TableItem) => t.id === prev.id) || tblRes.tables[0] || null
            : tblRes.tables[0] || null
        );
      }
      if (bkgRes.success && Array.isArray(bkgRes.bookings)) {
        setBookings(bkgRes.bookings);
      }
    } catch {
      if (!silent) onToast("Không thể tải dữ liệu sơ đồ bàn từ máy chủ.");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(() => loadAll(true), 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        loadAll(true);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const counts = useMemo(() => {
    const total = tables.length;
    const available = tables.filter((t) => t.status === "AVAILABLE").length;
    const occupied = tables.filter((t) => t.status === "OCCUPIED").length;
    const reserved = tables.filter((t) => t.status === "RESERVED" || t.status === "HOLDING").length;
    const completed = tables.filter((t) => t.status === "COMPLETED").length;
    return { total, available, occupied, reserved, completed };
  }, [tables]);

  const areas = useMemo(() => {
    const standardOrder = ["Sân vườn", "Sảnh chính", "Phòng VIP"];
    const found = Array.from(new Set(tables.map((t) => t.area).filter(Boolean)));
    const ordered = standardOrder.filter((a) => found.includes(a));
    for (const a of found) {
      if (!ordered.includes(a)) ordered.push(a);
    }
    return ordered.length > 0 ? ordered : standardOrder;
  }, [tables]);

  const visibleTables = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return tables.filter((t) => {
      if (activeArea !== "ALL" && t.area !== activeArea) return false;
      if (statusFilter === "RESERVED") {
        if (t.status !== "RESERVED" && t.status !== "HOLDING") return false;
      } else if (statusFilter !== "ALL" && t.status !== statusFilter) {
        return false;
      }
      if (q && !t.table_number.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tables, activeArea, statusFilter, searchQuery]);

  const handleTableStatus = async (tableId: number, status: TableItem["status"]) => {
    try {
      const res = await staffApi.updateTableStatus(tableId, status);
      if (res.success) {
        setTables((prev) =>
          prev.map((t) => (t.id === tableId ? { ...t, status, slot_effective_status: status } : t))
        );
        setSelectedTable((prev) =>
          prev && prev.id === tableId ? { ...prev, status } : prev
        );
        onToast(`Đã cập nhật trạng thái bàn ${res.table?.table_number || ""} sang ${status}`);
        setIsStatusModalOpen(false);
        await loadAll(true);
      } else {
        onToast(res.message || "Lỗi cập nhật trạng thái bàn");
      }
    } catch (err: any) {
      onToast(err?.message || "Không thể cập nhật trạng thái bàn.");
    }
  };

  const handleToggleQuickStatus = () => {
    if (!selectedTable) return;
    const nextStatus = selectedTable.status === "AVAILABLE" ? "OCCUPIED" : "AVAILABLE";
    handleTableStatus(selectedTable.id, nextStatus);
  };

  const handleBookingAction = async (
    bookingId: number,
    action: "checkin" | "complete" | "cancel" | "confirm-deposit"
  ) => {
    try {
      const res = await staffApi.bookingAction(bookingId, action);
      if (res.success) {
        onToast("Đã xử lý trạng thái đơn đặt bàn!");
        await loadAll();
      } else {
        onToast(res.message || "Không thể xử lý đơn đặt bàn.");
      }
    } catch (err: any) {
      onToast(err?.message || "Không thể xử lý đơn đặt bàn.");
    }
  };

  const handleSendReminder = async () => {
    if (!remindTarget) return;
    setRemindSending(true);
    setRemindError("");
    try {
      const res = await staffApi.remindBooking(remindTarget.id, remindNote.trim() || undefined);
      if (res.success) {
        onToast(
          `Đã gửi email nhắc lịch đơn #${remindTarget.booking_code} lúc ${res.reminded_at || "vừa xong"}`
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

  const bookingTotalPages = Math.max(1, Math.ceil(bookings.length / bookingPageSize));
  const safeBookingPage = Math.min(bookingPage, bookingTotalPages);
  const pagedBookings = useMemo(
    () => bookings.slice((safeBookingPage - 1) * bookingPageSize, safeBookingPage * bookingPageSize),
    [bookings, safeBookingPage, bookingPageSize]
  );

  const selectedMeta = selectedTable
    ? STATUS_DISPLAY[selectedTable.status] || STATUS_DISPLAY.AVAILABLE
    : STATUS_DISPLAY.AVAILABLE;

  return (
    <div className="space-y-6">
      {/* Header Title (Wireframe 3.3.6 / floor_map.html) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#2A2421] m-0">Tình trạng bàn</h1>
          <p className="text-sm sm:text-base text-[#786F6A] mt-1 font-medium mb-0">
            Sơ đồ mặt bằng bàn ăn thời gian thực và quản lý phục vụ tại chỗ
          </p>
        </div>
        <Button size="sm" onClick={() => loadAll()}>
          <RefreshCw size={15} /> Làm mới sơ đồ
        </Button>
      </div>

      {/* 5 KPI Cards Row matching floor_map.html */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="bg-white p-4.5 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-sm sm:text-base text-[#786F6A] font-bold block">Tổng số bàn</span>
          <div className="text-3xl font-black text-[#2A2421] mt-1">{counts.total}</div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-sm sm:text-base text-[#228B45] font-bold block">Có sẵn</span>
          <div className="text-3xl font-black text-[#228B45] mt-1">{counts.available}</div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-sm sm:text-base text-[#C83838] font-bold block">Đang phục vụ</span>
          <div className="text-3xl font-black text-[#C83838] mt-1">{counts.occupied}</div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-sm sm:text-base text-[#C87A14] font-bold block">Đã đặt</span>
          <div className="text-3xl font-black text-[#C87A14] mt-1">{counts.reserved}</div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-[#EBE5DF] shadow-xs col-span-2 md:col-span-1">
          <span className="text-sm sm:text-base text-[#7E3BB0] font-bold block">Đã hoàn tất</span>
          <div className="text-3xl font-black text-[#7E3BB0] mt-1">{counts.completed}</div>
        </div>
      </div>

      {/* Filter Bar (Radios Left + Search & Select Right) */}
      <div className="bg-white rounded-2xl border border-[#EBE5DF] p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-base font-semibold">
          {(
            [
              { value: "ALL", label: "Tất cả" },
              { value: "AVAILABLE", label: "Có sẵn" },
              { value: "OCCUPIED", label: "Đang phục vụ" },
              { value: "RESERVED", label: "Đã đặt" },
              { value: "COMPLETED", label: "Đã hoàn tất" },
            ] as Array<{ value: TableStatusFilter; label: string }>
          ).map((opt) => (
            <label key={opt.value} className="flex items-center space-x-2 cursor-pointer">
              <input
                type="radio"
                name="tableFilterRadio"
                value={opt.value}
                checked={statusFilter === opt.value}
                onChange={() => setStatusFilter(opt.value)}
                className="w-4 h-4 text-[#3B1A14] focus:ring-[#3B1A14]"
              />
              <span className={statusFilter === opt.value ? "text-[#2A2421] font-bold" : "text-[#786F6A]"}>
                {opt.label}
              </span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-3 text-[#786F6A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã bàn..."
              className="bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl pl-9 pr-3 py-2 text-base text-[#2A2421] focus:outline-none focus:border-[#3B1A14] w-44 sm:w-48"
            />
          </div>

          <select
            value={statusFilter === "COMPLETED" ? "ALL" : statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TableStatusFilter)}
            className="bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl px-3.5 py-2 text-base font-semibold text-[#2A2421] focus:outline-none focus:border-[#3B1A14]"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="AVAILABLE">Có sẵn</option>
            <option value="OCCUPIED">Đang phục vụ</option>
            <option value="RESERVED">Đã đặt / Giữ chỗ</option>
          </select>
        </div>
      </div>

      {/* Main 2 Columns: Left Tables Grid (col-span-8) / Right Table Detail Card (col-span-4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#EBE5DF] p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EBE5DF]">
            <div>
              <h2 className="font-black text-lg sm:text-xl text-[#2A2421] m-0">
                Sơ đồ mặt bằng bàn ăn ({tables.length} bàn)
              </h2>
              <p className="text-sm sm:text-base text-[#786F6A] mt-0.5 mb-0">
                Nhấp trực tiếp vào bàn trên ảnh hoặc lưới thẻ để xem khách và đổi trạng thái
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-[#EBE5DF] bg-[#F8F6F3] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("visual")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold cursor-pointer border-0 transition-all ${
                    viewMode === "visual"
                      ? "bg-[#3B1A14] text-white shadow-xs"
                      : "bg-transparent text-[#675A53] hover:text-[#2A2421]"
                  }`}
                >
                  <MapIcon size={15} /> Sơ đồ ảnh
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-bold cursor-pointer border-0 transition-all ${
                    viewMode === "grid"
                      ? "bg-[#3B1A14] text-white shadow-xs"
                      : "bg-transparent text-[#675A53] hover:text-[#2A2421]"
                  }`}
                >
                  <LayoutGrid size={15} /> Dạng thẻ
                </button>
              </div>
            </div>
          </div>

          {viewMode === "visual" ? (
            <InteractiveTableMap
              tables={visibleTables.length > 0 || statusFilter !== "ALL" || searchQuery.trim() ? visibleTables : tables}
              selectedTableNumber={selectedTable?.table_number}
              activeArea={activeArea}
              onAreaChange={setActiveArea}
              onSelectTable={(t) => setSelectedTable(t)}
              mode="staff"
              loading={loading}
              showAreaTabs
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveArea("ALL")}
                  className={`px-4 py-1.5 rounded-xl text-base font-bold transition-all cursor-pointer border ${
                    activeArea === "ALL"
                      ? "bg-[#3B1A14] text-white border-[#3B1A14] shadow-xs"
                      : "bg-[#F8F6F3] text-[#786F6A] hover:bg-[#EBE5DF] border-[#EBE5DF]"
                  }`}
                >
                  Tất cả
                </button>
                {areas.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setActiveArea(a)}
                    className={`px-4 py-1.5 rounded-xl text-base transition-all cursor-pointer border ${
                      activeArea === a
                        ? "bg-[#3B1A14] text-white border-[#3B1A14] font-bold shadow-xs"
                        : "bg-[#F8F6F3] text-[#786F6A] font-semibold hover:bg-[#EBE5DF] border-[#EBE5DF]"
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="py-10 text-center text-[#786F6A]">Đang đồng bộ sơ đồ bàn...</div>
              ) : visibleTables.length === 0 ? (
                <div className="py-10 text-center text-[#786F6A]">
                  Không tìm thấy bàn nào phù hợp với bộ lọc hiện tại.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                  {visibleTables.map((t) => {
                    const meta = STATUS_DISPLAY[t.status] || STATUS_DISPLAY.AVAILABLE;
                    const isSelected = selectedTable?.id === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTable(t)}
                        className={`cursor-pointer rounded-2xl p-3.5 border-2 transition-all hover:border-[#3B1A14] hover:shadow-md text-center flex flex-col items-center justify-between ${meta.cardBg} ${meta.cardBorder} ${
                          isSelected ? "ring-2 ring-[#3B1A14]" : ""
                        }`}
                      >
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold mb-2 border border-[#EBE5DF] ${meta.iconBg} ${meta.iconText}`}
                        >
                          <Armchair size={20} />
                        </div>

                        <div className="font-black text-lg text-[#2A2421]">Bàn {t.table_number}</div>
                        <div className="text-base font-semibold text-[#786F6A] mt-0.5">
                          {t.capacity_label || `${t.capacity} người`}
                        </div>

                        <div className="mt-2.5 w-full pt-2 border-t border-[#EBE5DF]/80">
                          <span
                            className={`text-sm font-bold px-2.5 py-1 rounded-lg block uppercase tracking-wide ${meta.badgeBg} ${meta.badgeText}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Panel: Card Chi tiết bàn matching floor_map.html */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-[#EBE5DF] p-6 shadow-xs">
            <h3 className="font-black text-xl text-[#2A2421] pb-3 border-b border-[#EBE5DF] mb-4 mt-0">
              Chi tiết bàn
            </h3>

            {/* Banner Image */}
            <div className="w-full h-36 rounded-xl bg-[#F8F6F3] border border-[#EBE5DF] overflow-hidden flex items-center justify-center relative mb-4">
              <img src="/assets/image/logo.jpg" alt="Bàn ăn" className="w-full h-full object-cover" />
              <span className="absolute top-2.5 right-2.5 bg-[#3B1A14]/85 text-white text-sm font-bold px-3 py-1 rounded-lg">
                {selectedTable ? selectedMeta.label : "Chưa chọn"}
              </span>
            </div>

            {selectedTable ? (
              <>
                {/* 5 Detail Info Lines */}
                <div className="space-y-3.5 text-base pb-4 border-b border-[#EBE5DF]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#786F6A] font-medium">Tên bàn:</span>
                    <strong className="text-[#2A2421] font-bold">
                      Bàn {selectedTable.table_number}
                    </strong>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#786F6A] font-medium">Khu vực:</span>
                    <span className="font-bold text-[#2A2421]">{selectedTable.area}</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#786F6A] font-medium">Sức chứa:</span>
                    <span className="font-bold text-[#2A2421]">
                      {selectedTable.capacity} người
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#786F6A] font-medium">Trạng thái:</span>
                    <span className={`font-black ${selectedMeta.detailColor}`}>
                      {selectedMeta.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#786F6A] font-medium">Khách đang đặt:</span>
                    {selectedTable.current_customer_name || selectedTable.current_booking_code ? (
                      <span className="font-bold text-[#3B1A14] text-right">
                        {selectedTable.current_customer_name || "Khách đặt bàn"}
                        {selectedTable.current_booking_code
                          ? ` (#${selectedTable.current_booking_code})`
                          : ""}
                      </span>
                    ) : (
                      <span className="italic text-[#786F6A] font-semibold">Trống</span>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => setIsStatusModalOpen(true)}
                    className="w-full py-3.5 rounded-xl bg-[#786F6A] hover:bg-[#3B1A14] text-white font-bold text-base shadow-xs transition-colors text-center border-0 cursor-pointer"
                  >
                    Đổi trạng thái bàn
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleQuickStatus}
                    className="w-full py-3.5 rounded-xl border-2 border-[#786F6A] bg-white hover:bg-[#F8F6F3] text-[#2A2421] font-bold text-base transition-colors text-center cursor-pointer"
                  >
                    Nhận bàn / Giải phóng bàn
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#786F6A] m-0">
                Nhấp chọn một bàn trên sơ đồ để xem chi tiết và thao tác.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bookings Operational Table for Staff Check-in / Complete / Deposit / Cancel */}
      <section className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-extrabold text-[#3B1A14] m-0">
            Danh sách khách nhận bàn &amp; xử lý nhanh ({bookings.length})
          </h2>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="text-center align-middle">Mã đơn</th>
                <th className="text-left align-middle">Khách hàng</th>
                <th className="text-center align-middle">Bàn / Ca</th>
                <th className="text-center align-middle">Món đặt trước</th>
                <th className="text-center align-middle">Trạng thái</th>
                <th className="text-center align-middle">Thao tác nhanh</th>
              </tr>
            </thead>
            <tbody>
              {pagedBookings.map((b) => (
                <tr key={b.id}>
                  <td className="text-center align-middle font-bold text-[#3B1A14]">
                    {b.booking_code}
                  </td>
                  <td className="text-left align-middle">
                    <div className="font-semibold">{b.customer_name}</div>
                    <div className="text-sm text-[#786F6A]">{b.customer_phone}</div>
                  </td>
                  <td className="text-center align-middle">
                    <div className="font-bold">{b.table_number || `Bàn ${b.table_id}`}</div>
                    <div className="text-sm text-[#786F6A]">
                      {b.booking_date} • {b.time_slot}
                    </div>
                  </td>
                  <td className="text-center align-middle">{b.items?.length || 0} món</td>
                  <td className="text-center align-middle">
                    <Badge
                      tone={
                        b.booking_status === "CONFIRMED"
                          ? "success"
                          : b.booking_status === "OCCUPIED"
                            ? "purple"
                            : b.booking_status === "HOLDING"
                              ? "warning"
                              : "neutral"
                      }
                    >
                      {b.booking_status} ({b.payment_status})
                    </Badge>
                  </td>
                  <td className="text-center align-middle">
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {b.payment_status !== "PAID" && b.booking_status === "HOLDING" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleBookingAction(b.id, "confirm-deposit")}
                        >
                          Xác nhận cọc
                        </Button>
                      )}
                      {(b.booking_status === "CONFIRMED" || b.booking_status === "HOLDING") && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setRemindTarget(b);
                              setRemindNote("");
                              setRemindError("");
                            }}
                          >
                            <Mail size={14} /> Nhắc lịch
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleBookingAction(b.id, "checkin")}
                          >
                            Check-in
                          </Button>
                        </>
                      )}
                      {b.booking_status === "OCCUPIED" && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleBookingAction(b.id, "complete")}
                        >
                          Hoàn tất
                        </Button>
                      )}
                      {b.booking_status !== "CANCELLED" && b.booking_status !== "COMPLETED" && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleBookingAction(b.id, "cancel")}
                        >
                          Hủy
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {bookings.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-[#786F6A] py-6">
                    Chưa có booking nào cần xử lý.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {bookings.length > 0 && (
          <PaginationBar
            currentPage={safeBookingPage}
            totalPages={bookingTotalPages}
            totalItems={bookings.length}
            pagedCount={pagedBookings.length}
            pageSize={bookingPageSize}
            onPageChange={setBookingPage}
            onPageSizeChange={setBookingPageSize}
            itemLabel="đơn đặt bàn"
          />
        )}
      </section>

      {/* Table Status Modal matching #tableStatusModal in floor_map.html */}
      {isStatusModalOpen && selectedTable && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4"
          onClick={() => setIsStatusModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-[#EBE5DF] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#EBE5DF]">
              <h3 className="text-base sm:text-lg font-bold text-[#2A2421] m-0">
                Bàn {selectedTable.table_number} ({selectedTable.area} - {selectedTable.capacity}{" "}
                khách)
              </h3>
              <button
                type="button"
                onClick={() => setIsStatusModalOpen(false)}
                aria-label="Đóng"
                className="text-[#786F6A] hover:text-[#2A2421] bg-transparent border-0 cursor-pointer p-1"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-sm text-[#786F6A] m-0">
              Chọn trạng thái vận hành mới cho bàn này:
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleTableStatus(selectedTable.id, "AVAILABLE")}
                className="w-full py-3 px-4 rounded-xl border border-[#228B45]/40 bg-[#EAF5EC] hover:bg-emerald-100 text-[#228B45] text-sm sm:text-base font-bold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Có sẵn (AVAILABLE)</span>
                <span className="text-xs font-semibold">Chọn</span>
              </button>

              <button
                type="button"
                onClick={() => handleTableStatus(selectedTable.id, "OCCUPIED")}
                className="w-full py-3 px-4 rounded-xl border border-[#C83838]/40 bg-[#FDECEE] hover:bg-rose-100 text-[#C83838] text-sm sm:text-base font-bold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Đang phục vụ (OCCUPIED)</span>
                <span className="text-xs font-semibold">Chọn</span>
              </button>

              <button
                type="button"
                onClick={() => handleTableStatus(selectedTable.id, "RESERVED")}
                className="w-full py-3 px-4 rounded-xl border border-[#C87A14]/40 bg-[#FDF6E7] hover:bg-amber-100 text-[#C87A14] text-sm sm:text-base font-bold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Đã đặt trước (RESERVED)</span>
                <span className="text-xs font-semibold">Chọn</span>
              </button>

              <button
                type="button"
                onClick={() => handleTableStatus(selectedTable.id, "MAINTENANCE")}
                className="w-full py-3 px-4 rounded-xl border border-[#D6CEC5] bg-[#F5F3F0] hover:bg-[#EBE5DF] text-[#554D48] text-sm sm:text-base font-bold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span>Bảo trì (MAINTENANCE)</span>
                <span className="text-xs font-semibold">Chọn</span>
              </button>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsStatusModalOpen(false)}
                className="w-full py-2.5 rounded-xl bg-[#F8F6F3] hover:bg-[#EBE5DF] text-[#786F6A] text-sm sm:text-base font-bold transition-colors border-0 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(remindTarget)}
        onClose={() => {
          if (!remindSending) setRemindTarget(null);
        }}
        title={remindTarget ? `Gửi email nhắc lịch · #${remindTarget.booking_code}` : "Gửi email nhắc lịch"}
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
              Khách hàng: <strong>{remindTarget.customer_name}</strong> ({remindTarget.customer_email || remindTarget.customer_phone})
            </p>
            <p className="m-0 text-[#675A53]">
              Lịch hẹn: <strong>{remindTarget.booking_date}</strong> · Khung giờ{" "}
              <strong>{remindTarget.time_slot}</strong> · Bàn{" "}
              <strong>{remindTarget.table_number || remindTarget.table_id}</strong>
            </p>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-[#786F6A] mb-1.5">
                Lời nhắn đính kèm cho khách (Tùy chọn)
              </label>
              <textarea
                rows={3}
                value={remindNote}
                onChange={(e) => setRemindNote(e.target.value)}
                placeholder="VD: Bàn đã sẵn sàng đón quý khách, vui lòng đến đúng giờ..."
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
    </div>
  );
}
