import { useState, useMemo } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PaginationBar, Stepper } from "@/components/common";
import type { Cart, ClientMenuItem, ClientStepPage } from "@/types";
import {
  calculateDepositBreakdown,
  groupDishesBySectionAndCategory,
  money,
  sortMenuCategories,
  type MenuSuperSection,
} from "./clientData";

export function MenuPage({
  cart,
  setCart,
  dishes,
  go,
}: {
  cart: Cart;
  setCart: (c: Cart) => void;
  dishes: ClientMenuItem[];
  go: (p: ClientStepPage) => void;
}) {
  const [sectionFilter, setSectionFilter] = useState<"all" | MenuSuperSection>("all");
  const [category, setCategory] = useState("Tất cả");
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  const grouped = useMemo(() => groupDishesBySectionAndCategory(dishes), [dishes]);

  const categories = useMemo(() => {
    const rawCats = Array.from(new Set(dishes.map((d) => d.category).filter(Boolean)));
    const ordered = sortMenuCategories(rawCats, sectionFilter === "all" ? undefined : sectionFilter);
    return ["Tất cả", ...ordered];
  }, [dishes, sectionFilter]);

  const filtered = useMemo(() => {
    const allowedCats = new Set(categories.filter((c) => c !== "Tất cả"));
    const q = search.trim().toLowerCase();
    return dishes.filter((d) => {
      if (sectionFilter !== "all" && !allowedCats.has(d.category)) return false;
      if (category !== "Tất cả" && d.category !== category) return false;
      if (q && !d.name.toLowerCase().includes(q) && !(d.description || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [dishes, categories, sectionFilter, category, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedDishes = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize]
  );

  const selectedItems = dishes.filter((d) => cart[d.id] && cart[d.id] > 0);
  const totalCount = Object.values(cart).reduce((a, b) => a + b, 0);
  const totalAmount = selectedItems.reduce((sum, d) => sum + d.price * cart[d.id], 0);
  const {
    baseTableDeposit,
    menuDepositAmount,
    totalDeposit: depositAmount,
  } = calculateDepositBreakdown(totalAmount);

  const updateQty = (id: number, delta: number) => {
    const cur = cart[id] || 0;
    const next = cur + delta;
    const copy = { ...cart };
    if (next <= 0) delete copy[id];
    else copy[id] = next;
    setCart(copy);
  };

  return (
    <>
      <section className="wf-hero">
        <div className="wf-container">
          <div className="wf-hero-inner">
            <div className="wf-hero-text">
              <div className="wf-hero-badge">Món Ngon Truyền Thống</div>
              <h1>Chọn món đặt trước</h1>
              <p>Đặt trước các món đặc sản niêu đất để nhà hàng chuẩn bị sẵn sàng, dọn nóng hổi ngay khi quý khách đến nơi.</p>
              <div className="wf-hero-features">
                <span className="wf-hero-tag">Cơm niêu cháy vàng</span>
                <span className="wf-hero-tag">Cá bống kho tộ</span>
                <span className="wf-hero-tag">100% Tươi sạch</span>
              </div>
            </div>
            <div className="wf-hero-card">
              <img src="/menu/30_Cá Bống Kho Tộ.png" alt="Món ngon An Nam Quán" />
              <div className="wf-hero-card-caption">Cá Bống Kho Tộ Đậm Đà · {dishes.length} Món</div>
            </div>
          </div>
        </div>
      </section>

      <div className="wf-container">
        <Stepper page={2} onNavigate={(p) => go(p)} />

        <div className="wf-two-col">
          {/* LEFT COLUMN (65%): Section tabs + Category tabs + Search + 2-Column Grid */}
          <div>
            {/* Section Tabs: Food vs Drink */}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "14px" }}>
              {[
                { key: "all" as const, label: `Tất cả (${dishes.length} món)` },
                { key: "food" as const, label: `Phần Thức Ăn (${grouped.foodCount})` },
                { key: "drink" as const, label: `Phần Thức Uống (${grouped.drinkCount})` },
              ].map((sec) => {
                const active = sectionFilter === sec.key;
                return (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() => {
                      setSectionFilter(sec.key);
                      setCategory("Tất cả");
                      setCurrentPage(1);
                    }}
                    style={{
                      padding: "10px 18px",
                      borderRadius: "12px",
                      fontSize: "15px",
                      fontWeight: active ? 800 : 600,
                      border: active ? "1.5px solid #9E3B28" : "1.5px solid #ebe5df",
                      background: active ? "#9E3B28" : "#fff",
                      color: active ? "#fff" : "#3B1A14",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                  >
                    {sec.label}
                  </button>
                );
              })}
            </div>

            {/* Category tabs */}
            <div style={{ display: "flex", gap: "10px", overflowX: "auto", paddingBottom: "12px", marginBottom: "18px" }}>
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCategory(c);
                    setCurrentPage(1);
                  }}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "12px",
                    fontSize: "14.5px",
                    fontWeight: category === c ? 800 : 600,
                    border: "1.5px solid #ebe5df",
                    background: category === c ? "#3B1A14" : "#fff",
                    color: category === c ? "#fff" : "#2A2421",
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                    boxShadow: category === c ? "0 4px 10px rgba(59,26,20,0.25)" : "none",
                    transition: "all 0.2s",
                  }}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div style={{ position: "relative", marginBottom: "24px" }}>
              <input
                type="text"
                placeholder="Tìm kiếm món ăn theo tên hoặc hương vị truyền thống..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                style={{
                  width: "100%",
                  padding: "14px 18px",
                  borderRadius: "14px",
                  border: "1.5px solid #ebe5df",
                  fontSize: "16.5px",
                  background: "#fff",
                }}
              />
            </div>

            {/* 2-Column Grid of horizontal dish cards (Wireframe 3.3.2) */}
            <div className="wf-dish-grid">
              {pagedDishes.map((dish) => {
                const qty = cart[dish.id] || 0;
                const isSelected = qty > 0;
                return (
                  <div
                    key={dish.id}
                    className={`wf-dish-card ${isSelected ? "selected" : ""}`}
                    onClick={() => {
                      if (!isSelected) updateQty(dish.id, 1);
                    }}
                    style={{
                      border: isSelected ? "2px solid #9E3B28" : "1.5px solid #ebe5df",
                      background: isSelected ? "#FDF8F6" : "#fff",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                  >
                    <img src={dish.image} alt={dish.name} className="wf-dish-thumb" />
                    <div className="wf-dish-body">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span className="wf-dish-badge">{dish.category}</span>
                          {dish.tag && (
                            <span style={{ fontSize: "12px", background: "#FBEAE6", color: "#9E3B28", padding: "2px 8px", borderRadius: "6px", fontWeight: 700 }}>
                              {dish.tag}
                            </span>
                          )}
                        </div>
                        <div className="wf-dish-name">{dish.name}</div>
                        <div className="wf-dish-price">{money(dish.price)}</div>
                        <p style={{ fontSize: "14.5px", color: "#554D48", margin: "6px 0 0", lineHeight: 1.55 }}>
                          {dish.description}
                        </p>
                      </div>

                      {/* Bottom row: Checkbox and Counter controls (Wireframe 3.3.2) */}
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginTop: "14px",
                          borderTop: "1px dashed #ebe5df",
                          paddingTop: "10px",
                        }}
                      >
                        <label
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            cursor: "pointer",
                            fontSize: "15.5px",
                            fontWeight: 700,
                            color: isSelected ? "#9E3B28" : "#554D48",
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) updateQty(dish.id, 1);
                              else {
                                const copy = { ...cart };
                                delete copy[dish.id];
                                setCart(copy);
                              }
                            }}
                            style={{ width: "20px", height: "20px", accentColor: "#9E3B28", cursor: "pointer" }}
                          />
                          <span>{isSelected ? "Đã chọn" : "Chọn món"}</span>
                        </label>

                        {isSelected ? (
                          <div
                            style={{ display: "flex", alignItems: "center", gap: "8px" }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              className="wf-counter-btn"
                              style={{ width: "32px", height: "32px", fontSize: "16px" }}
                              onClick={() => updateQty(dish.id, -1)}
                            >
                              -
                            </button>
                            <span style={{ fontSize: "16.5px", fontWeight: 800, minWidth: "26px", textAlign: "center" }}>
                              {qty}
                            </span>
                            <button
                              type="button"
                              className="wf-counter-btn add"
                              style={{ width: "32px", height: "32px", fontSize: "16px" }}
                              onClick={() => updateQty(dish.id, 1)}
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: "13.5px", color: "#a8a09b" }}>Chạm để chọn</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {filtered.length > 0 && (
              <div className="wf-card" style={{ marginTop: "20px", padding: "14px 18px" }}>
                <PaginationBar
                  currentPage={safePage}
                  totalPages={totalPages}
                  totalItems={filtered.length}
                  pagedCount={pagedDishes.length}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={setPageSize}
                  itemLabel="món ăn"
                  pageSizeOptions={[8, 12, 24, 120]}
                />
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (35%): Card Món đã chọn (Wireframe 3.3.2) */}
          <aside className="wf-card">
            <div className="wf-card-header">
              <h3>Món đã chọn</h3>
              <span
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  background: "#3B1A14",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "15px",
                  fontWeight: 800,
                }}
              >
                {totalCount}
              </span>
            </div>

            {selectedItems.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px 10px" }}>
                <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "1.5px", color: "#9E3B28", marginBottom: "8px", textTransform: "uppercase" }}>Chưa có món phù hợp</div>
                <p style={{ color: "#786F6A", fontSize: "16px", fontStyle: "italic", margin: 0 }}>
                  Chưa có món ăn nào được chọn
                </p>
                <small style={{ color: "#a8a09b", fontSize: "14px", marginTop: "6px", display: "block" }}>
                  Quý khách có thể tích chọn món hoặc tiếp tục xác nhận đặt bàn
                </small>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px", maxHeight: "360px", overflowY: "auto", paddingRight: "6px" }}>
                {selectedItems.map((d) => (
                  <div key={d.id} style={{ display: "flex", alignItems: "center", gap: "14px", paddingBottom: "14px", borderBottom: "1.5px solid #ebe5df" }}>
                    <img src={d.image} alt={d.name} style={{ width: "52px", height: "52px", borderRadius: "12px", objectFit: "cover" }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: "16.5px", fontWeight: 800, color: "#2A2421", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {d.name}
                      </div>
                      <div style={{ fontSize: "15px", color: "#554D48", fontWeight: 600 }}>{money(d.price)}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <button type="button" className="wf-counter-btn" style={{ width: "28px", height: "28px", fontSize: "15px" }} onClick={() => updateQty(d.id, -1)}>
                        -
                      </button>
                      <span style={{ fontSize: "16px", fontWeight: 800 }}>{cart[d.id]}</span>
                      <button type="button" className="wf-counter-btn add" style={{ width: "28px", height: "28px", fontSize: "15px" }} onClick={() => updateQty(d.id, 1)}>
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ borderTop: "1.5px solid #ebe5df", paddingTop: "18px", marginTop: "18px", display: "flex", flexDirection: "column", gap: "12px", fontSize: "16.5px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#554D48" }}>Tổng tiền món ăn:</span>
                <strong style={{ color: "#2A2421", fontSize: "17.5px" }}>{money(totalAmount)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px" }}>
                <span style={{ color: "#554D48" }}>Cọc giữ bàn cố định:</span>
                <strong style={{ color: "#2A2421" }}>{money(baseTableDeposit)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px" }}>
                <span style={{ color: "#554D48" }}>Cọc món đặt trước (20%):</span>
                <strong style={{ color: "#2A2421" }}>{money(menuDepositAmount)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px dashed #ebe5df", paddingTop: "10px" }}>
                <span style={{ color: "#2A2421", fontWeight: 700 }}>Tổng tiền cọc cần trả:</span>
                <strong style={{ color: "#228b45", fontSize: "18px" }}>{money(depositAmount)}</strong>
              </div>
            </div>

            <div style={{ marginTop: "26px", display: "flex", flexDirection: "column", gap: "14px" }}>
              <button
                type="button"
                className="wf-btn-primary"
                onClick={() => go(3)}
              >
                <span>Tiếp tục xác nhận đặt bàn</span>
                <ArrowRight size={18} />
              </button>

              <button
                type="button"
                className="wf-btn-secondary"
                onClick={() => go(1)}
              >
                <ArrowLeft size={16} />
                <span>Quay lại chọn bàn</span>
              </button>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

// =========================================================================
// STEP 3: XÁC NHẬN MÓN VÀ HIỂN THỊ TIỀN CỌC (Wireframe 3.3.3)
// =========================================================================
