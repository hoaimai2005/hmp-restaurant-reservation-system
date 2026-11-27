import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, UtensilsCrossed } from "lucide-react";
import { staffApi } from "@/services/api";
import { Badge, Button, PaginationBar } from "@/components/common";

interface StaffMenuItem {
  id: number;
  name: string;
  category: string;
  price: number;
  formatted_price?: string;
  description?: string | null;
  image_url?: string | null;
  is_available: boolean;
}

const formatVnd = (n: number) => `${Number(n || 0).toLocaleString("vi-VN")}đ`;

export function StaffMenuPage() {
  const [items, setItems] = useState<StaffMenuItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState<"ALL" | "AVAILABLE" | "UNAVAILABLE">("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const loadMenu = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await staffApi.getMenu();
      if (res.success) {
        setItems(Array.isArray(res.menu) ? res.menu : []);
        setCategories(Array.isArray(res.categories) ? res.categories : []);
      } else {
        setError("Không thể tải danh sách thực đơn.");
      }
    } catch (err: any) {
      setError(err?.message || "Không thể kết nối máy chủ để tải thực đơn.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMenu();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (categoryFilter !== "ALL" && it.category !== categoryFilter) return false;
      if (availabilityFilter === "AVAILABLE" && !it.is_available) return false;
      if (availabilityFilter === "UNAVAILABLE" && it.is_available) return false;
      if (
        q &&
        !`${it.name} ${it.category} ${it.description || ""}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, search, categoryFilter, availabilityFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, availabilityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const availableCount = useMemo(() => items.filter((i) => i.is_available).length, [items]);
  const unavailableCount = items.length - availableCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#2A2421] m-0">
            Thực đơn nhà hàng
          </h1>
          <p className="text-sm sm:text-base text-[#786F6A] mt-1 font-medium mb-0">
            Tra cứu nhanh món ăn, giá bán và trạng thái còn món để tư vấn trực tiếp cho thực khách
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">Chế độ xem · Không chỉnh sửa</Badge>
          <Button size="sm" onClick={loadMenu}>
            <RefreshCw size={15} /> Làm mới
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-sm text-[#786F6A] font-bold block">Tổng số món</span>
          <div className="text-3xl font-black text-[#2A2421] mt-1">{items.length}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-sm text-[#228B45] font-bold block">Còn món</span>
          <div className="text-3xl font-black text-[#228B45] mt-1">{availableCount}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-sm text-[#C83838] font-bold block">Tạm hết</span>
          <div className="text-3xl font-black text-[#C83838] mt-1">{unavailableCount}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#EBE5DF] shadow-xs">
          <span className="text-sm text-[#3B1A14] font-bold block">Số danh mục</span>
          <div className="text-3xl font-black text-[#3B1A14] mt-1">{categories.length}</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE5DF] p-5 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
          <div className="md:col-span-5 relative">
            <Search size={16} className="absolute left-3.5 top-3.5 text-[#786F6A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên món, danh mục hoặc mô tả..."
              className="w-full bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl pl-10 pr-4 py-2.5 text-base text-[#2A2421] focus:outline-none focus:border-[#3B1A14]"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl px-4 py-2.5 text-base font-semibold text-[#2A2421] focus:outline-none focus:border-[#3B1A14]"
            >
              <option value="ALL">Tất cả danh mục ({items.length})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value as "ALL" | "AVAILABLE" | "UNAVAILABLE")}
              className="w-full bg-[#F8F6F3] border border-[#EBE5DF] rounded-xl px-4 py-2.5 text-base font-semibold text-[#2A2421] focus:outline-none focus:border-[#3B1A14]"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="AVAILABLE">Còn món</option>
              <option value="UNAVAILABLE">Tạm hết</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#EBE5DF] shadow-xs overflow-hidden">
        <div className="p-5 border-b border-[#EBE5DF] flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-black text-lg sm:text-xl text-[#2A2421] m-0">
            Bảng thực đơn niêm yết ({filtered.length} món)
          </h2>
          <span className="text-sm font-semibold text-[#786F6A]">
            Mọi thay đổi giá hoặc món mới do Quản trị viên cập nhật
          </span>
        </div>

        {error && (
          <div className="m-5 p-3.5 rounded-xl bg-[#FDECEC] border border-[#C83838]/30 text-[#C83838] text-sm font-semibold">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-base">
            <thead>
              <tr className="bg-[#F8F6F3] text-[#786F6A] font-bold border-b border-[#EBE5DF] text-sm uppercase">
                <th className="p-4">Món ăn</th>
                <th className="p-4">Danh mục</th>
                <th className="p-4">Mô tả chi tiết</th>
                <th className="p-4 text-right">Giá bán</th>
                <th className="p-4 text-center">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBE5DF]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#786F6A]">
                    Đang tải thực đơn nhà hàng...
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#786F6A]">
                    Không tìm thấy món ăn nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                paged.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8F6F3]/60 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-[#F8F6F3] overflow-hidden border border-[#EBE5DF] shrink-0 flex items-center justify-center text-xs font-bold text-[#786F6A]">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <UtensilsCrossed size={18} className="text-[#786F6A]" />
                          )}
                        </div>
                        <span className="font-bold text-[#2A2421]">{item.name}</span>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#F8F6F3] text-[#554D48] border border-[#EBE5DF]">
                        {item.category}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-[#675A53] max-w-md">
                      {item.description || "Đang cập nhật mô tả."}
                    </td>
                    <td className="p-4 text-right font-extrabold text-[#9E3B28] whitespace-nowrap">
                      {item.formatted_price || formatVnd(item.price)}
                    </td>
                    <td className="p-4 text-center whitespace-nowrap">
                      <Badge tone={item.is_available ? "success" : "danger"}>
                        {item.is_available ? "Còn món" : "Tạm hết"}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > 0 && (
          <div className="px-5 pb-4">
            <PaginationBar
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filtered.length}
              pagedCount={paged.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              itemLabel="món ăn"
            />
          </div>
        )}
      </div>
    </div>
  );
}
