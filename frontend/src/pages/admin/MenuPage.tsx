import { useEffect, useMemo, useState } from "react";
import { Edit3, Plus, Search, Trash2, X } from "lucide-react";
import { Badge, PageIntro, PaginationBar, StatCard } from "@/components/common";
import { adminApi } from "@/services/api";
import {
  FOOD_CATEGORY_ORDER,
  DRINK_CATEGORY_ORDER,
  isDrinkCategory,
  sortMenuCategories,
  type MenuSuperSection,
} from "../client/clientData";
import { money } from "./adminData";

interface AdminMenuItem {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
  image_url: string;
  is_available: boolean;
}

const DEFAULT_CATEGORIES: string[] = [...FOOD_CATEGORY_ORDER, ...DRINK_CATEGORY_ORDER];

export function MenuPage({ setToast }: { setToast: (msg: string) => void }) {
  const [items, setItems] = useState<AdminMenuItem[]>([]);
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState<"ALL" | MenuSuperSection>("ALL");
  const [catFilter, setCatFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminMenuItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState<string>(DEFAULT_CATEGORIES[0]);
  const [formPrice, setFormPrice] = useState("85000");
  const [formDesc, setFormDesc] = useState("");
  const [formImg, setFormImg] = useState("");
  const [formAvail, setFormAvail] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadMenu = () => {
    setLoading(true);
    adminApi
      .getMenu()
      .then((res) => {
        if (res.success) {
          setItems(res.menu || []);
          if (res.categories?.length) setCategories(sortMenuCategories(res.categories));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMenu();
  }, []);

  const visibleCategories = useMemo(
    () =>
      sortMenuCategories(
        Array.from(new Set([...categories, ...items.map((i) => i.category).filter(Boolean)])),
        sectionFilter === "ALL" ? undefined : sectionFilter
      ),
    [categories, items, sectionFilter]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (sectionFilter === "food" && isDrinkCategory(it.category)) return false;
      if (sectionFilter === "drink" && !isDrinkCategory(it.category)) return false;
      if (catFilter !== "ALL" && it.category !== catFilter) return false;
      if (q && !it.name.toLowerCase().includes(q) && !(it.description || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, sectionFilter, catFilter, search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, sectionFilter, catFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const openAdd = () => {
    setEditing(null);
    setFormName("");
    setFormCategory(visibleCategories[0] || DEFAULT_CATEGORIES[0]);
    setFormPrice("85000");
    setFormDesc("");
    setFormImg("");
    setFormAvail(true);
    setModalOpen(true);
  };

  const openEdit = (it: AdminMenuItem) => {
    setEditing(it);
    setFormName(it.name);
    setFormCategory(it.category);
    setFormPrice(String(it.price));
    setFormDesc(it.description || "");
    setFormImg(it.image_url || "");
    setFormAvail(it.is_available);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(formPrice);
    if (!formName.trim() || !formCategory.trim() || Number.isNaN(numericPrice) || numericPrice <= 0) {
      alert("Vui lòng nhập đầy đủ Tên món, Danh mục và Giá bán hợp lệ (> 0)!");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: formName.trim(),
        category: formCategory.trim(),
        price: numericPrice,
        description: formDesc.trim() || null,
        image_url: formImg.trim() || null,
        is_available: formAvail,
      };
      const res = editing
        ? await adminApi.updateMenuItem(editing.id, payload)
        : await adminApi.createMenuItem(payload);
      if (res.success) {
        setToast(editing ? `Đã cập nhật món '${formName}'!` : `Đã thêm món '${formName}'!`);
        setModalOpen(false);
        loadMenu();
      } else {
        alert(res.message || "Không thể lưu món ăn!");
      }
    } catch (err: any) {
      alert(err?.message || "Lỗi kết nối khi lưu món ăn!");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (it: AdminMenuItem) => {
    try {
      const res = await adminApi.toggleMenuItem(it.id);
      if (res.success) {
        setItems((prev) =>
          prev.map((m) => (m.id === it.id ? { ...m, is_available: res.is_available } : m))
        );
        setToast(
          `Món '${it.name}' đã chuyển sang ${res.is_available ? "Đang phục vụ" : "Tạm hết hàng"}.`
        );
      }
    } catch (err: any) {
      alert(err?.message || "Không thể đổi trạng thái món!");
    }
  };

  const handleDelete = async (it: AdminMenuItem) => {
    if (!window.confirm(`Bạn chắc chắn muốn xóa món '${it.name}' khỏi thực đơn?`)) return;
    try {
      const res = await adminApi.deleteMenuItem(it.id);
      if (res.success) {
        setToast(res.message || `Đã xóa món '${it.name}'.`);
        loadMenu();
      } else {
        alert(res.message || "Không thể xóa món này!");
      }
    } catch (err: any) {
      alert(err?.message || "Không thể xóa món (có thể món đã gắn trong lịch sử đặt bàn).");
    }
  };

  const availCount = items.filter((i) => i.is_available).length;

  return (
    <>
      <PageIntro
        title="Quản lý Thực đơn"
        description="Thêm, chỉnh sửa, tạm ngưng phục vụ hoặc xóa món ăn đồng bộ trực tiếp với trang đặt món."
        actions={
          <button type="button" className="button primary" onClick={openAdd}>
            <Plus size={16} /> Thêm món mới
          </button>
        }
      />

      <div className="stats-grid three" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        <StatCard label="Tổng số món" value={items.length} note="Toàn thực đơn" tone="brown" />
        <StatCard label="Đang phục vụ" value={availCount} note="Hiển thị cho khách" tone="green" />
        <StatCard label="Tạm hết hàng" value={items.length - availCount} note="Ẩn khỏi đặt trước" tone="orange" />
      </div>

      <section className="card filter-card">
        <div className="filters booking-filters">
          <label className="search-field">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên món ăn, thức uống hoặc mô tả..."
            />
          </label>
          <label className="select-field">
            <select
              value={sectionFilter}
              onChange={(e) => {
                setSectionFilter(e.target.value as "ALL" | MenuSuperSection);
                setCatFilter("ALL");
              }}
            >
              <option value="ALL">Tất cả nhóm (Thức ăn &amp; Thức uống)</option>
              <option value="food">Phần Thức ăn</option>
              <option value="drink">Phần Thức uống</option>
            </select>
          </label>
          <label className="select-field">
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
              <option value="ALL">Tất cả loại món</option>
              {visibleCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="card table-card">
        <div className="card-heading">
          <div>
            <h2>Danh sách thực đơn ({filtered.length})</h2>
            <p>{loading ? "Đang tải dữ liệu..." : "Nhấn nút trạng thái để bật/tắt phục vụ tức thì"}</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="text-left align-middle">Món ăn / Thức uống</th>
                <th className="text-center align-middle">Phân loại</th>
                <th className="text-center align-middle">Đơn giá</th>
                <th className="text-center align-middle">Trạng thái</th>
                <th className="text-center align-middle">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {pagedItems.map((it) => (
                <tr key={it.id}>
                  <td className="text-left align-middle">
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <img
                        src={it.image_url || "/menu/49_Cơm Niêu Cháy.png"}
                        alt={it.name}
                        loading="lazy"
                        style={{
                          width: "44px",
                          height: "44px",
                          borderRadius: "8px",
                          objectFit: "cover",
                          border: "1px solid #e5ded7",
                          flexShrink: 0,
                          background: "#f5eee4",
                        }}
                      />
                      <div className="customer-cell">
                        <strong>{it.name}</strong>
                        <small>{it.description || "Không có mô tả"}</small>
                      </div>
                    </div>
                  </td>
                  <td className="text-center align-middle">
                    <div style={{ display: "inline-flex", flexDirection: "column", gap: "4px", alignItems: "center" }}>
                      <Badge tone="brown">{it.category}</Badge>
                      <small style={{ color: "#8f7c71", fontSize: "11.5px" }}>
                        {isDrinkCategory(it.category) ? "Thức uống" : "Thức ăn"}
                      </small>
                    </div>
                  </td>
                  <td className="text-center align-middle">
                    <strong>{money(it.price)}</strong>
                  </td>
                  <td className="text-center align-middle">
                    <button
                      type="button"
                      className="table-action"
                      onClick={() => handleToggle(it)}
                      style={{
                        background: it.is_available ? "#EAF5EC" : "#FEF2F2",
                        color: it.is_available ? "#228B45" : "#C62828",
                      }}
                    >
                      {it.is_available ? "Còn phục vụ" : "Tạm hết"}
                    </button>
                  </td>
                  <td className="text-center align-middle">
                    <div style={{ display: "inline-flex", gap: "8px" }}>
                      <button type="button" className="table-action" onClick={() => openEdit(it)}>
                        <Edit3 size={14} /> Sửa
                      </button>
                      <button
                        type="button"
                        className="table-action"
                        onClick={() => handleDelete(it)}
                        style={{ color: "#C62828" }}
                      >
                        <Trash2 size={14} /> Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pagedCount={pagedItems.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="món ăn"
          pageSizeOptions={[15, 30, 60, 120]}
        />
      </section>

      {modalOpen && (
        <div className="modal-backdrop" onMouseDown={() => setModalOpen(false)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span>THỰC ĐƠN NHÀ HÀNG</span>
                <h2>{editing ? `Sửa món: ${editing.name}` : "Thêm món ăn mới"}</h2>
              </div>
              <button type="button" className="icon-button" aria-label="Đóng" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "16px 0" }}>
              <div>
                <label style={{ fontWeight: 700, display: "block", marginBottom: "6px" }}>
                  Tên món <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }}
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "6px" }}>
                    Danh mục <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e5ded7", background: "#fff" }}
                  >
                    {sortMenuCategories(Array.from(new Set([...DEFAULT_CATEGORIES, ...categories]))).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontWeight: 700, display: "block", marginBottom: "6px" }}>
                    Giá bán (VNĐ) <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }}
                  />
                </div>
              </div>
              <div>
                <label style={{ fontWeight: 700, display: "block", marginBottom: "6px" }}>Mô tả món ăn</label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }}
                />
              </div>
              <div>
                <label style={{ fontWeight: 700, display: "block", marginBottom: "6px" }}>Đường dẫn ảnh</label>
                <input
                  type="text"
                  value={formImg}
                  onChange={(e) => setFormImg(e.target.value)}
                  placeholder="/menu/1_Khoai Tây Chiên.png"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "10px", border: "1px solid #e5ded7" }}
                />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 600 }}>
                <input type="checkbox" checked={formAvail} onChange={(e) => setFormAvail(e.target.checked)} />
                Đang phục vụ trên thực đơn trực tuyến
              </label>
              <div className="modal-actions">
                <button type="button" className="button secondary" onClick={() => setModalOpen(false)}>Hủy</button>
                <button type="submit" className="button primary" disabled={saving}>
                  {saving ? "Đang lưu..." : editing ? "Cập nhật món" : "Thêm món mới"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

