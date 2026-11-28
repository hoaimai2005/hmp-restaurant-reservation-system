import { useEffect, useMemo, useState } from "react";
import { Printer, RotateCw, Search, UtensilsCrossed } from "lucide-react";
import { staffApi } from "@/services/api";
import { PaginationBar } from "@/components/common";
import type { PreorderDishSummary } from "@/types";

export function StaffPreordersPage() {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [dishes, setDishes] = useState<PreorderDishSummary[]>([]);
  const [bookingCount, setBookingCount] = useState(0);
  const [preparedMap, setPreparedMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const loadPreorders = async (targetDate = date, targetSlot = slot) => {
    setLoading(true);
    try {
      const res = await staffApi.getPreorders(targetDate, targetSlot);
      if (res.success) {
        setDishes(res.dishes || []);
        setBookingCount(res.booking_count || 0);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPreorders(date, slot);
  }, [date, slot]);

  const dishKey = (dishName: string) => `${date}|${slot}|${dishName}`;

  const toggleDishPrepared = (dishName: string) => {
    const key = dishKey(dishName);
    setPreparedMap((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const totalDishesCount = useMemo(
    () => dishes.reduce((sum, d) => sum + (d.total_quantity || 0), 0),
    [dishes]
  );

  const doneCount = useMemo(
    () =>
      dishes.reduce(
        (sum, d) => (preparedMap[dishKey(d.name)] ? sum + (d.total_quantity || 0) : sum),
        0
      ),
    [dishes, preparedMap, date, slot]
  );

  const pendingCount = Math.max(0, totalDishesCount - doneCount);

  const filteredDishes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return dishes;
    return dishes.filter((d) => {
      if (d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q)) {
        return true;
      }
      return d.orders.some(
        (o) =>
          o.table_number.toLowerCase().includes(q) ||
          o.booking_code.toLowerCase().includes(q) ||
          o.customer_name.toLowerCase().includes(q) ||
          o.time_slot.toLowerCase().includes(q)
      );
    });
  }, [dishes, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredDishes.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedDishes = useMemo(
    () => filteredDishes.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredDishes, safePage, pageSize]
  );

  const handleResetToday = () => {
    setSearchQuery("");
    if (date === today && slot === "") {
      loadPreorders(today, "");
    } else {
      setDate(today);
      setSlot("");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Title (Wireframe 3.3.7 / preorders.html) */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-[#2A2421] m-0">
          Quản lý món đặt trước
        </h1>
        <p className="text-base text-[#786F6A] mt-1 font-medium mb-0">
          Theo dõi số lượng món ăn khách đặt trước để nhà bếp chuẩn bị kịp giờ phục vụ
        </p>
      </div>

      {/* 4 KPI Cards Row matching preorders.html */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4.5 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-base text-[#786F6A] font-bold block">Tổng suất món</span>
          <div className="text-3xl font-black text-[#2A2421] mt-1">{totalDishesCount}</div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-base text-[#228B45] font-bold block">Đã chuẩn bị</span>
          <div className="text-3xl font-black text-[#228B45] mt-1">{doneCount}</div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-base text-[#C87A14] font-bold block">Chờ chuẩn bị</span>
          <div className="text-3xl font-black text-[#C87A14] mt-1">{pendingCount}</div>
        </div>

        <div className="bg-white p-4.5 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-base text-[#7E3BB0] font-bold block">Số bàn đặt trước</span>
          <div className="text-3xl font-black text-[#7E3BB0] mt-1">{bookingCount}</div>
        </div>
      </div>

      {/* Filter Bar matching preorders.html */}
      <div className="bg-white rounded-2xl border border-[#EBE5DF] p-5 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center">
          {/* Search */}
          <div className="sm:col-span-4 relative">
            <Search size={16} className="absolute left-3.5 top-3.5 text-[#786F6A]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên món, mã bàn..."
              className="w-full bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl pl-10 pr-4 py-2.5 text-base text-[#2A2421] focus:outline-none focus:border-[#3B1A14]"
            />
          </div>

          {/* Date Picker */}
          <div className="sm:col-span-3">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl px-4 py-2.5 text-base text-[#2A2421] focus:outline-none focus:border-[#3B1A14]"
            />
          </div>

          {/* Ca phục vụ Dropdown */}
          <div className="sm:col-span-3">
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value)}
              className="w-full bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl px-4 py-2.5 text-base font-semibold text-[#2A2421] focus:outline-none focus:border-[#3B1A14]"
            >
              <option value="">Tất cả khung giờ (08:00 – 22:00)</option>
              <option value="08:00-10:00">08:00 - 10:00 (Sáng)</option>
              <option value="10:00-12:00">10:00 - 12:00 (Gần trưa)</option>
              <option value="12:00-14:00">12:00 - 14:00 (Trưa)</option>
              <option value="14:00-16:00">14:00 - 16:00 (Đầu chiều)</option>
              <option value="16:00-18:00">16:00 - 18:00 (Chiều)</option>
              <option value="18:00-20:00">18:00 - 20:00 (Tối)</option>
              <option value="20:00-22:00">20:00 - 22:00 (Khuya)</option>
            </select>
          </div>

          {/* Actions: In lệnh bếp + Hôm nay / Làm mới */}
          <div className="sm:col-span-2 flex items-center space-x-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#786F6A] hover:bg-[#3B1A14] text-white font-bold text-base shadow-xs transition-colors flex items-center justify-center gap-2 border-0 cursor-pointer"
            >
              <Printer size={16} />
              <span>In lệnh bếp</span>
            </button>
            <button
              type="button"
              onClick={handleResetToday}
              title="Làm mới hôm nay"
              className="p-2.5 rounded-xl border border-[#EBE5DF] bg-white text-[#786F6A] hover:bg-[#F8F6F3] flex items-center justify-center cursor-pointer"
            >
              <RotateCw size={17} />
            </button>
          </div>
        </div>
      </div>

      {/* Table Card: Danh sách món theo booking (6 columns matching preorders.html) */}
      <div className="bg-white rounded-2xl border border-[#EBE5DF] shadow-xs overflow-hidden">
        <div className="p-5 border-b border-[#EBE5DF] flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-black text-lg sm:text-xl text-[#2A2421] m-0">
            Danh sách món theo booking
          </h2>
          <span className="text-base font-semibold text-[#786F6A]">Ngày phục vụ: {date}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-base">
            <thead>
              <tr className="bg-[#F8F6F3] text-[#786F6A] font-bold border-b border-[#EBE5DF] text-base uppercase">
                <th className="p-4 w-16 text-center">Xong</th>
                <th className="p-4">Món ăn</th>
                <th className="p-4">Phân loại</th>
                <th className="p-4 text-center">Số lượng</th>
                <th className="p-4">Bàn &amp; Khung giờ</th>
                <th className="p-4">Trạng thái bếp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBE5DF]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#786F6A] text-base">
                    Đang tổng hợp phiếu bếp...
                  </td>
                </tr>
              ) : filteredDishes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#786F6A] text-base">
                    Không có món ăn nào được đặt trước trong ngày {date}.
                  </td>
                </tr>
              ) : (
                pagedDishes.map((dish) => {
                  const isDone = Boolean(preparedMap[dishKey(dish.name)]);
                  return (
                    <tr
                      key={dish.name}
                      className={`hover:bg-[#F8F6F3]/50 transition-colors ${isDone ? "opacity-60" : ""}`}
                    >
                      {/* Checkbox Xong */}
                      <td className="p-4 text-center">
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => toggleDishPrepared(dish.name)}
                          aria-label={`Đánh dấu đã chuẩn bị ${dish.name}`}
                          className="w-5 h-5 rounded text-[#3B1A14] focus:ring-[#3B1A14] border-[#EBE5DF] cursor-pointer"
                        />
                      </td>

                      {/* Món ăn */}
                      <td className="p-4">
                        <div className="flex items-center space-x-3.5">
                          <div className="w-12 h-12 rounded-xl bg-[#F8F6F3] overflow-hidden border border-[#EBE5DF] flex-shrink-0 flex items-center justify-center">
                            {dish.image_url ? (
                              <img
                                src={dish.image_url}
                                alt={dish.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <UtensilsCrossed size={18} className="text-[#786F6A]" />
                            )}
                          </div>
                          <span className="font-bold text-[#2A2421] text-base sm:text-lg">
                            {dish.name}
                          </span>
                        </div>
                      </td>

                      {/* Phân loại */}
                      <td className="p-4">
                        <span className="text-sm font-bold px-3 py-1 rounded-lg bg-[#F8F6F3] text-[#786F6A] border border-[#EBE5DF]">
                          {dish.category}
                        </span>
                      </td>

                      {/* Số lượng */}
                      <td className="p-4 text-center">
                        <span className="text-base font-black px-3 py-1 rounded-lg bg-[#F8F6F3] text-[#3B1A14] border border-[#EBE5DF]">
                          x{dish.total_quantity}
                        </span>
                      </td>

                      {/* Bàn & Khung giờ */}
                      <td className="p-4">
                        <div className="flex flex-wrap gap-2">
                          {dish.orders.map((o, idx) => (
                            <span
                              key={`${o.booking_code}-${idx}`}
                              className="bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl px-2.5 py-1 text-sm font-semibold text-[#2A2421]"
                              title={`${o.booking_code} • ${o.customer_name}`}
                            >
                              Bàn {o.table_number} (x{o.quantity}) • {o.time_slot}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Trạng thái bếp */}
                      <td className="p-4">
                        {isDone ? (
                          <span className="text-sm font-bold px-3 py-1 rounded-full bg-[#EAF5EC] text-[#228B45] border border-[#228B45]/20 inline-block">
                            Đã xong
                          </span>
                        ) : (
                          <span className="text-sm font-bold px-3 py-1 rounded-full bg-[#FDF6E7] text-[#C87A14] border border-[#C87A14]/20 inline-block">
                            Chờ nấu
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filteredDishes.length > 0 && (
          <div className="px-5 pb-4">
            <PaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredDishes.length}
              pagedCount={pagedDishes.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={setPageSize}
              itemLabel="món đặt trước"
            />
          </div>
        )}
      </div>
    </div>
  );
}
