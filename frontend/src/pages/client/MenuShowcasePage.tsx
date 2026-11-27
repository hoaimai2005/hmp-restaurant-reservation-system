import { useState, useMemo, useEffect } from "react";
import { PaginationBar } from "@/components/common";
import type { ClientMenuItem } from "@/types";
import {
  groupDishesBySectionAndCategory,
  money,
  sortMenuCategories,
  type MenuCategoryGroup,
  type MenuSuperSection,
} from "./clientData";

interface FlipbookSectionBlock {
  category: string;
  section: MenuSuperSection;
  isContinuation: boolean;
  totalInCategory: number;
  items: ClientMenuItem[];
}

type FlipbookPageData =
  | {
      pageNumber: number;
      kind: "toc";
      section: "toc";
    }
  | {
      pageNumber: number;
      kind: "items";
      section: MenuSuperSection;
      blocks: FlipbookSectionBlock[];
    }
  | {
      pageNumber: number;
      kind: "closing";
      section: "closing";
    };

type PageDensityMode = "compact" | "comfortable" | "medium" | "sparse";

function splitOversizedCategory(items: ClientMenuItem[], maxPerPage: number): ClientMenuItem[][] {
  const total = items.length;
  const pageCount = Math.ceil(total / maxPerPage);
  const baseSize = Math.floor(total / pageCount);
  const extraCount = total % pageCount;
  const slices: ClientMenuItem[][] = [];
  let cursor = 0;

  for (let i = 0; i < pageCount; i += 1) {
    const chunkSize = baseSize + (i < extraCount ? 1 : 0);
    slices.push(items.slice(cursor, cursor + chunkSize));
    cursor += chunkSize;
  }

  return slices;
}

function getPageDensityMode(pageItemCount: number, blockCount: number): PageDensityMode {
  if (pageItemCount >= 7 || (blockCount >= 2 && pageItemCount >= 6)) return "compact";
  if (pageItemCount === 6) return "comfortable";
  if (pageItemCount === 5) return "medium";
  return "sparse";
}

function getPageColophonNote(blocks: FlipbookSectionBlock[], isDrink: boolean): string {
  if (isDrink) {
    return "Thức uống pha chế từ trái cây tươi theo mùa • Bia ướp lạnh phục vụ tận bàn.";
  }
  const cats = new Set(blocks.map((b) => b.category));
  if (cats.has("Tôm sú") || cats.has("Mực")) {
    return "Hải sản tươi tuyển chọn chế biến ngay khi gọi món • Phục vụ kèm nước chấm đặc trưng An Nam.";
  }
  if (cats.has("Lẩu")) {
    return "Nước dùng ninh xương tự nhiên nhiều giờ • Thưởng thức trọn vị ấm cúng bên gia đình.";
  }
  return "Tinh hoa ẩm thực Việt truyền thống • Chế biến nóng hổi, giữ trọn vị ngon tự nhiên.";
}

function buildMenuBook(dishes: ClientMenuItem[]) {
  const { foodGroups, drinkGroups, foodCount, drinkCount } = groupDishesBySectionAndCategory(dishes);
  const pages: FlipbookPageData[] = [
    {
      pageNumber: 1,
      kind: "toc",
      section: "toc",
    },
  ];

  const categoryFirstPage: Record<string, number> = {};
  const MAX_UNITS_PER_PAGE = 7.8;
  const MAX_ITEMS_PER_PAGE = 7;
  const HEADER_UNITS = 0.7;
  const BLOCK_GAP_UNITS = 0.25;
  const ITEM_UNITS = 1.0;

  const paginateGroups = (groups: MenuCategoryGroup[], section: MenuSuperSection) => {
    let currentBlocks: FlipbookSectionBlock[] = [];
    let currentUnits = 0;
    let currentItemCount = 0;

    const flushPage = () => {
      if (currentBlocks.length === 0) return;
      pages.push({
        pageNumber: pages.length + 1,
        kind: "items",
        section,
        blocks: currentBlocks,
      });
      currentBlocks = [];
      currentUnits = 0;
      currentItemCount = 0;
    };

    for (const group of groups) {
      const count = group.items.length;
      if (count === 0) continue;

      const singleCategoryUnits = HEADER_UNITS + count * ITEM_UNITS;
      if (count <= MAX_ITEMS_PER_PAGE && singleCategoryUnits <= MAX_UNITS_PER_PAGE + 0.05) {
        const gapUnits = currentBlocks.length > 0 ? BLOCK_GAP_UNITS : 0;
        const neededUnits = gapUnits + HEADER_UNITS + count * ITEM_UNITS;
        const fitsOnCurrentPage =
          currentBlocks.length === 0 ||
          (currentUnits + neededUnits <= MAX_UNITS_PER_PAGE + 0.05 &&
            currentItemCount + count <= MAX_ITEMS_PER_PAGE);

        if (!fitsOnCurrentPage) {
          flushPage();
        }

        const targetPageNo = pages.length + 1;
        if (!categoryFirstPage[group.category]) {
          categoryFirstPage[group.category] = targetPageNo;
        }

        const appliedGap = currentBlocks.length > 0 ? BLOCK_GAP_UNITS : 0;
        currentBlocks.push({
          category: group.category,
          section,
          isContinuation: false,
          totalInCategory: count,
          items: group.items,
        });
        currentUnits += appliedGap + HEADER_UNITS + count * ITEM_UNITS;
        currentItemCount += count;
        continue;
      }

      // Only split when a single category exceeds single-page capacity (> 7 items)
      flushPage();
      const chunks = splitOversizedCategory(group.items, MAX_ITEMS_PER_PAGE);
      chunks.forEach((chunk, chunkIdx) => {
        if (chunkIdx > 0) {
          flushPage();
        }

        const targetPageNo = pages.length + 1;
        if (!categoryFirstPage[group.category]) {
          categoryFirstPage[group.category] = targetPageNo;
        }

        currentBlocks.push({
          category: group.category,
          section,
          isContinuation: chunkIdx > 0,
          totalInCategory: count,
          items: chunk,
        });
        currentUnits = HEADER_UNITS + chunk.length * ITEM_UNITS;
        currentItemCount = chunk.length;
      });
    }

    flushPage();
  };

  paginateGroups(foodGroups, "food");
  paginateGroups(drinkGroups, "drink");

  if (pages.length % 2 === 1) {
    pages.push({
      pageNumber: pages.length + 1,
      kind: "closing",
      section: "closing",
    });
  }

  const firstFoodPage = foodGroups.length > 0 ? categoryFirstPage[foodGroups[0].category] ?? 2 : 2;
  const firstDrinkPage =
    drinkGroups.length > 0 ? categoryFirstPage[drinkGroups[0].category] ?? pages.length : pages.length;

  return {
    pages,
    foodGroups,
    drinkGroups,
    foodCount,
    drinkCount,
    categoryFirstPage,
    firstFoodSpread: Math.ceil(firstFoodPage / 2),
    firstDrinkSpread: Math.ceil(firstDrinkPage / 2),
    maxSpread: pages.length / 2,
  };
}

function FlipbookMenu({ dishes }: { dishes: ClientMenuItem[] }) {
  const [spread, setSpread] = useState(0); // 0: Bìa, 1..maxSpread: cặp trang 2s-1 & 2s
  const [isFlipping, setIsFlipping] = useState(false);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [leafTurned, setLeafTurned] = useState(false);

  const book = useMemo(() => buildMenuBook(dishes), [dishes]);

  useEffect(() => {
    setSpread((prev) => Math.min(prev, book.maxSpread));
  }, [book.maxSpread]);

  const turnPage = (dir: "next" | "prev") => {
    if (isFlipping) return;
    if (dir === "next" && spread >= book.maxSpread) return;
    if (dir === "prev" && spread <= 0) return;

    if (dir === "prev" && spread === 1) {
      setSpread(0);
      return;
    }

    setDirection(dir);
    setIsFlipping(true);
    setLeafTurned(false);

    setTimeout(() => {
      setLeafTurned(true);
    }, 25);

    setTimeout(() => {
      setSpread((prev) => (dir === "next" ? Math.min(book.maxSpread, prev + 1) : Math.max(0, prev - 1)));
      setIsFlipping(false);
      setLeafTurned(false);
    }, 920);
  };

  const jumpTo = (targetSpread: number) => {
    const clamped = Math.max(0, Math.min(book.maxSpread, targetSpread));
    if (isFlipping || clamped === spread) return;

    if (spread === 0 || clamped === 0) {
      setSpread(clamped);
      return;
    }

    const dir = clamped > spread ? "next" : "prev";
    setDirection(dir);
    setIsFlipping(true);
    setLeafTurned(false);

    setTimeout(() => {
      setLeafTurned(true);
    }, 25);

    setTimeout(() => {
      setSpread(clamped);
      setIsFlipping(false);
      setLeafTurned(false);
    }, 920);
  };

  const currentLeftPage = spread > 0 ? book.pages[spread * 2 - 2] : null;
  const currentRightPage = spread > 0 ? book.pages[spread * 2 - 1] : null;
  const activeCategories = new Set<string>([
    ...(currentLeftPage?.kind === "items" ? currentLeftPage.blocks.map((b) => b.category) : []),
    ...(currentRightPage?.kind === "items" ? currentRightPage.blocks.map((b) => b.category) : []),
  ]);
  const activeSection =
    spread === 0
      ? "cover"
      : currentLeftPage?.section === "drink" || currentRightPage?.section === "drink"
        ? "drink"
        : currentLeftPage?.kind === "toc"
          ? "toc"
          : "food";

  const renderDishRow = (item: ClientMenuItem, isLastInBlock: boolean) => (
    <div key={item.id} className={`flipbook-dish-row${isLastInBlock ? " last" : ""}`}>
      <img src={item.image} alt={item.name} loading="lazy" className="flipbook-dish-thumb" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px" }}>
          <h4 className="flipbook-dish-title">{item.name}</h4>
          <span className="flipbook-dish-price">{money(item.price)}</span>
        </div>
        <p className="flipbook-dish-desc">{item.description}</p>
      </div>
    </div>
  );

  const renderSinglePage = (pageNo: number) => {
    const pageData = book.pages[pageNo - 1];
    if (!pageData) {
      return <div className="flipbook-page-border" />;
    }

    if (pageData.kind === "toc") {
      const renderTocGroup = (title: string, badge: string, groups: MenuCategoryGroup[], accent: string) => (
        <div style={{ marginBottom: "12px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottom: `1.5px solid ${accent}`,
              paddingBottom: "4px",
              marginBottom: "6px",
            }}
          >
            <span style={{ fontSize: "12.5px", fontWeight: 900, color: accent, letterSpacing: "1px", textTransform: "uppercase" }}>
              {title}
            </span>
            <span style={{ fontSize: "12px", fontWeight: 700, color: "#6e6259" }}>{badge}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 12px" }}>
            {groups.map((g) => {
              const pNo = book.categoryFirstPage[g.category] ?? 2;
              const targetSpread = Math.ceil(pNo / 2);
              return (
                <button
                  key={g.category}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpTo(targetSpread);
                  }}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "4px",
                    padding: "4px 6px",
                    borderRadius: "6px",
                    border: "1px solid transparent",
                    background: "rgba(245, 238, 228, 0.7)",
                    cursor: "pointer",
                    fontSize: "12.5px",
                    color: "#3B1A14",
                    textAlign: "left",
                  }}
                >
                  <span style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {g.category} <small style={{ color: "#8f7c71", fontWeight: 600 }}>({g.items.length})</small>
                  </span>
                  <span style={{ fontSize: "11.5px", fontWeight: 800, color: accent, whiteSpace: "nowrap" }}>
                    Tr.{pNo}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );

      return (
        <div className="flipbook-page-border">
          <div>
            <div style={{ textAlign: "center", borderBottom: "1.5px solid #d4c4b5", paddingBottom: "8px", marginBottom: "12px" }}>
              <span style={{ fontSize: "11.5px", color: "#9E3B28", fontWeight: 800, letterSpacing: "2px", textTransform: "uppercase" }}>
                CƠM NIÊU AN NAM • TRỌN VẸN {dishes.length} MÓN
              </span>
              <h3 style={{ margin: "2px 0 0", fontSize: "21px", fontWeight: 900, color: "#3B1A14" }}>
                Mục Lục Thực Đơn
              </h3>
            </div>

            {renderTocGroup("Phần I • Thức Ăn", `${book.foodCount} món • ${book.foodGroups.length} nhóm`, book.foodGroups, "#9E3B28")}
            {renderTocGroup("Phần II • Thức Uống", `${book.drinkCount} món • ${book.drinkGroups.length} nhóm`, book.drinkGroups, "#8A5A12")}

            <div
              style={{
                background: "#f5eee4",
                padding: "9px 12px",
                borderRadius: "10px",
                border: "1px solid #e5d9ca",
                fontStyle: "italic",
                fontSize: "12.5px",
                color: "#6a5c53",
                lineHeight: 1.45,
              }}
            >
              Nhấp vào từng loại món ở trên hoặc dùng các nút lọc bên trên cuốn sổ để mở nhanh đến trang món yêu thích.
            </div>
          </div>

          <div style={{ textAlign: "center", fontSize: "12.5px", color: "#8f7c71", fontWeight: 700, paddingTop: "6px" }}>
            — Trang {pageData.pageNumber} / {book.pages.length} • Mục lục —
          </div>
        </div>
      );
    }

    if (pageData.kind === "closing") {
      return (
        <div className="flipbook-page-border">
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: "16px", textAlign: "center" }}>
            <div>
              <span style={{ fontSize: "12px", color: "#9E3B28", fontWeight: 800, letterSpacing: "2px", textTransform: "uppercase" }}>
                CƠM NIÊU AN NAM • NIÊU ĐẤT TRUYỀN THỐNG
              </span>
              <h3 style={{ margin: "6px 0 0", fontSize: "22px", fontWeight: 900, color: "#3B1A14" }}>
                Kính Chúc Quý Khách Ngon Miệng
              </h3>
            </div>

            <div style={{ background: "#f5eee4", padding: "18px", borderRadius: "12px", border: "1px dashed #d4c4b5" }}>
              <p style={{ margin: "0 0 10px", fontSize: "14px", color: "#554D48", lineHeight: 1.6 }}>
                Toàn bộ <strong>{book.foodCount} món ăn</strong> và <strong>{book.drinkCount} thức uống</strong> được chế biến tươi mới mỗi ngày theo chuẩn vị gia đình Việt.
              </p>
              <p style={{ margin: 0, fontSize: "13.5px", color: "#6e6259", lineHeight: 1.5 }}>
                Quý khách có thể đặt bàn & chọn món trước trực tiếp ở mục <strong>“Đặt bàn trực tuyến”</strong> để nhà hàng chuẩn bị chu đáo nhất.
              </p>
            </div>
          </div>

          <div style={{ textAlign: "center", fontSize: "12.5px", color: "#8f7c71", fontWeight: 700, paddingTop: "6px" }}>
            — Trang {pageData.pageNumber} / {book.pages.length} (Hết) —
          </div>
        </div>
      );
    }

    const isDrink = pageData.section === "drink";
    const sectionAccent = isDrink ? "#8A5A12" : "#9E3B28";
    const sectionLabel = isDrink ? "PHẦN II • THỰC ĐƠN THỨC UỐNG" : "PHẦN I • THỰC ĐƠN THỨC ĂN";
    const headerCategories = Array.from(
      new Set(pageData.blocks.map((b) => (b.isContinuation ? `${b.category} (tiếp theo)` : b.category)))
    );
    const pageItemCount = pageData.blocks.reduce((sum, block) => sum + block.items.length, 0);
    const density = getPageDensityMode(pageItemCount, pageData.blocks.length);

    return (
      <div className={`flipbook-page-border flipbook-density-${density}`}>
        <div className="flipbook-page-content">
          <div className="flipbook-section-header" style={{ borderBottom: `1.5px solid ${sectionAccent}` }}>
            <span className="flipbook-section-label" style={{ color: sectionAccent }}>
              {sectionLabel}
            </span>
            <span className="flipbook-section-cats">{headerCategories.join(" • ")}</span>
          </div>

          <div className="flipbook-blocks-wrap">
            {pageData.blocks.map((block, bIdx) => (
              <div key={`${block.category}-${bIdx}`}>
                <div
                  className="flipbook-cat-header"
                  style={{
                    background: isDrink ? "#f6f0e4" : "#f7ede8",
                    borderLeft: `3px solid ${sectionAccent}`,
                  }}
                >
                  <span style={{ fontSize: "13.5px", fontWeight: 900, color: "#3B1A14" }}>
                    {block.category}{" "}
                    {block.isContinuation && (
                      <span style={{ fontSize: "11.5px", fontWeight: 600, color: "#8f7c71" }}>(tiếp theo)</span>
                    )}
                  </span>
                  <span style={{ fontSize: "11.5px", fontWeight: 700, color: sectionAccent, whiteSpace: "nowrap" }}>
                    {block.items.length === block.totalInCategory
                      ? `${block.totalInCategory} món`
                      : `${block.items.length}/${block.totalInCategory} món`}
                  </span>
                </div>
                {block.items.map((item, idx) => renderDishRow(item, idx === block.items.length - 1))}
              </div>
            ))}
          </div>

          {(density === "sparse" || density === "medium") && (
            <div className="flipbook-page-colophon">
              <div className="flipbook-page-colophon-ornament" style={{ color: sectionAccent }}>
                AN NAM QUÁN
              </div>
              <p className="flipbook-page-colophon-text">{getPageColophonNote(pageData.blocks, isDrink)}</p>
            </div>
          )}
        </div>

        <div className="flipbook-page-footer">— Trang {pageData.pageNumber} / {book.pages.length} —</div>
      </div>
    );
  };

  return (
    <div style={{ margin: "12px 0 60px" }}>
      {/* Level 1: Book Section Navigation Tabs */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          gap: "10px",
          flexWrap: "wrap",
          marginBottom: "14px",
        }}
      >
        {[
          { key: "cover", label: `Bìa Thực Đơn (${dishes.length} món)`, target: 0 },
          { key: "toc", label: "Trang Mục Lục", target: 1 },
          { key: "food", label: `Phần I: Thức Ăn (${book.foodCount})`, target: book.firstFoodSpread },
          { key: "drink", label: `Phần II: Thức Uống (${book.drinkCount})`, target: book.firstDrinkSpread },
        ].map((btn) => {
          const isActive = activeSection === btn.key;
          return (
            <button
              key={btn.key}
              type="button"
              onClick={() => jumpTo(btn.target)}
              style={{
                padding: "10px 18px",
                borderRadius: "12px",
                fontSize: "14.5px",
                fontWeight: isActive ? 800 : 600,
                background: isActive ? "#3B1A14" : "#fff",
                color: isActive ? "#fff" : "#554D48",
                border: "1.5px solid #d4c4b5",
                cursor: "pointer",
                boxShadow: isActive ? "0 4px 10px rgba(59,26,20,0.2)" : "none",
                transition: "all 0.2s",
              }}
            >
              {btn.label}
            </button>
          );
        })}
      </div>

      {/* Level 2: Category Jump TOC separated into Food & Drink */}
      <div
        style={{
          maxWidth: "1060px",
          margin: "0 auto 24px",
          padding: "14px 18px",
          background: "#fdfbf7",
          border: "1px solid #e5d8ca",
          borderRadius: "14px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "12.5px", fontWeight: 900, color: "#9E3B28", minWidth: "92px", textTransform: "uppercase" }}>
            Thức ăn:
          </span>
          {book.foodGroups.map((g) => {
            const pNo = book.categoryFirstPage[g.category] ?? 2;
            const targetSpread = Math.ceil(pNo / 2);
            const active = activeCategories.has(g.category);
            return (
              <button
                key={g.category}
                type="button"
                onClick={() => jumpTo(targetSpread)}
                style={{
                  padding: "5px 11px",
                  borderRadius: "9999px",
                  fontSize: "12.5px",
                  fontWeight: active ? 800 : 600,
                  border: active ? "1.5px solid #9E3B28" : "1px solid #dfd2c4",
                  background: active ? "#9E3B28" : "#fff",
                  color: active ? "#fff" : "#3B1A14",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {g.category} ({g.items.length}) • Tr.{pNo}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", paddingTop: "6px", borderTop: "1px dashed #e7ddce" }}>
          <span style={{ fontSize: "12.5px", fontWeight: 900, color: "#8A5A12", minWidth: "92px", textTransform: "uppercase" }}>
            Thức uống:
          </span>
          {book.drinkGroups.map((g) => {
            const pNo = book.categoryFirstPage[g.category] ?? book.pages.length;
            const targetSpread = Math.ceil(pNo / 2);
            const active = activeCategories.has(g.category);
            return (
              <button
                key={g.category}
                type="button"
                onClick={() => jumpTo(targetSpread)}
                style={{
                  padding: "5px 11px",
                  borderRadius: "9999px",
                  fontSize: "12.5px",
                  fontWeight: active ? 800 : 600,
                  border: active ? "1.5px solid #8A5A12" : "1px solid #dfd2c4",
                  background: active ? "#8A5A12" : "#fff",
                  color: active ? "#fff" : "#3B1A14",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {g.category} ({g.items.length}) • Tr.{pNo}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 3D Flipbook Stage */}
      <div className="flipbook-stage">
        <div className="flipbook-book">
          {spread > 0 && <div className="flipbook-spine" />}

          {/* SPREAD 0: BÌA SỔ THỰC ĐƠN DA NUNG SA HUỲNH */}
          {spread === 0 && (
            <div className="flipbook-cover-wrap">
              <div className="flipbook-cover-border">
                <div
                  style={{
                    width: "78px",
                    height: "78px",
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.08)",
                    border: "2px solid #C87A14",
                    display: "grid",
                    placeItems: "center",
                    margin: "0 auto 18px",
                    boxShadow: "0 0 20px rgba(200, 122, 20, 0.4)",
                  }}
                >
                  <img
                    src="/assets/image/logo.jpg"
                    alt="Logo An Nam"
                    style={{ width: "56px", height: "56px", borderRadius: "50%", objectFit: "cover" }}
                  />
                </div>

                <span style={{ color: "#F0CBB8", letterSpacing: "4px", fontSize: "14px", fontWeight: 700, textTransform: "uppercase" }}>
                  Ẩm Thực Niêu Đất Truyền Thống
                </span>
                <h2 style={{ fontSize: "38px", fontWeight: 900, color: "#fff", margin: "10px 0 6px", letterSpacing: "1px" }}>
                  CƠM NIÊU AN NAM
                </h2>
                <div style={{ color: "#C87A14", fontSize: "16.5px", fontWeight: 800, letterSpacing: "2px", textTransform: "uppercase", marginBottom: "14px" }}>
                  THỰC ĐƠN CHÍNH THỨC · {dishes.length} MÓN
                </div>

                <p style={{ color: "#E0D5CF", fontSize: "15.5px", lineHeight: 1.65, maxWidth: "560px", margin: "0 auto 18px" }}>
                  Tuyển tập đầy đủ <strong>{book.foodCount} món ăn</strong> ({book.foodGroups.length} nhóm món) và{" "}
                  <strong>{book.drinkCount} thức uống</strong> ({book.drinkGroups.length} nhóm đồ uống) chuẩn vị cơm niêu Việt.
                </p>

                <div style={{ display: "flex", justifyContent: "center", gap: "12px", flexWrap: "wrap", marginBottom: "22px" }}>
                  <span style={{ padding: "6px 14px", borderRadius: "9999px", border: "1px solid rgba(200,122,20,0.6)", color: "#F7DFC2", fontSize: "13.5px", fontWeight: 700 }}>
                    Phần I: Thức Ăn ({book.foodCount} món)
                  </span>
                  <span style={{ padding: "6px 14px", borderRadius: "9999px", border: "1px solid rgba(200,122,20,0.6)", color: "#F7DFC2", fontSize: "13.5px", fontWeight: 700 }}>
                    Phần II: Thức Uống ({book.drinkCount} món)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => turnPage("next")}
                  style={{
                    padding: "15px 36px",
                    borderRadius: "9999px",
                    background: "linear-gradient(135deg, #C87A14 0%, #A35E0A 100%)",
                    color: "#fff",
                    fontSize: "17.5px",
                    fontWeight: 900,
                    border: "none",
                    cursor: "pointer",
                    boxShadow: "0 6px 18px rgba(200, 122, 20, 0.4)",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "10px",
                    transition: "all 0.25s",
                  }}
                >
                  <span>Mở Cuốn Thực Đơn</span>
                </button>
              </div>
            </div>
          )}

          {/* SPREAD 1..maxSpread: STATIC PAGES & 3D TURNING LEAF */}
          {spread > 0 && (
            <>
              <div
                className="flipbook-page left"
                onClick={() => spread > 1 && !isFlipping && turnPage("prev")}
                style={{ cursor: spread > 1 && !isFlipping ? "pointer" : "default" }}
                title={spread > 1 ? "Nhấp để lật trang trước" : undefined}
              >
                {renderSinglePage(
                  isFlipping && direction === "prev"
                    ? (spread - 1) * 2 - 1
                    : spread * 2 - 1
                )}
              </div>

              <div
                className="flipbook-page right"
                onClick={() => spread < book.maxSpread && !isFlipping && turnPage("next")}
                style={{ cursor: spread < book.maxSpread && !isFlipping ? "pointer" : "default" }}
                title={spread < book.maxSpread ? "Nhấp để lật trang tiếp theo" : undefined}
              >
                {renderSinglePage(
                  isFlipping && direction === "next"
                    ? (spread + 1) * 2
                    : spread * 2
                )}
              </div>

              {isFlipping && direction === "next" && (
                <div className={`flipbook-leaf next ${leafTurned ? "turned" : ""}`}>
                  <div className="flipbook-leaf-face front">
                    {renderSinglePage(spread * 2)}
                  </div>
                  <div className="flipbook-leaf-face back">
                    {renderSinglePage((spread + 1) * 2 - 1)}
                  </div>
                </div>
              )}

              {isFlipping && direction === "prev" && (
                <div className={`flipbook-leaf prev ${leafTurned ? "turned" : ""}`}>
                  <div className="flipbook-leaf-face front">
                    {renderSinglePage(spread * 2 - 1)}
                  </div>
                  <div className="flipbook-leaf-face back">
                    {renderSinglePage((spread - 1) * 2)}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Flipbook Controls Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          maxWidth: "820px",
          margin: "0 auto",
          padding: "16px 24px",
          background: "#fff",
          borderRadius: "16px",
          border: "1.5px solid #ebe5df",
          boxShadow: "0 4px 14px rgba(0,0,0,0.06)",
        }}
      >
        <button
          type="button"
          disabled={spread === 0 || isFlipping}
          onClick={() => turnPage("prev")}
          style={{
            padding: "12px 24px",
            borderRadius: "12px",
            background: spread === 0 ? "#f8f6f3" : "#3B1A14",
            color: spread === 0 ? "#a8a09b" : "#fff",
            border: "none",
            fontSize: "15.5px",
            fontWeight: 800,
            cursor: spread === 0 || isFlipping ? "not-allowed" : "pointer",
            transition: "all 0.2s",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <span>Lật trang trước</span>
        </button>

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "16px", fontWeight: 800, color: "#3B1A14" }}>
            {spread === 0
              ? `Bìa Cuốn Thực Đơn (${dishes.length} món)`
              : `Trang ${spread * 2 - 1} - ${spread * 2} trên ${book.pages.length}`}
          </div>
          <small style={{ color: isFlipping ? "#9E3B28" : "#8f7c71", fontSize: "13px", fontWeight: isFlipping ? 800 : 500 }}>
            {isFlipping ? "Đang lật trang tự nhiên..." : "Nhấp trang sách, mục lục hoặc nút để lật xem"}
          </small>
        </div>

        <button
          type="button"
          disabled={spread >= book.maxSpread || isFlipping}
          onClick={() => turnPage("next")}
          style={{
            padding: "12px 24px",
            borderRadius: "12px",
            background: spread >= book.maxSpread ? "#f8f6f3" : "#3B1A14",
            color: spread >= book.maxSpread ? "#a8a09b" : "#fff",
            border: "none",
            fontSize: "15.5px",
            fontWeight: 800,
            cursor: spread >= book.maxSpread || isFlipping ? "not-allowed" : "pointer",
            transition: "all 0.2s",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <span>Lật trang tiếp</span>
        </button>
      </div>
    </div>
  );
}

// =========================================================================
// THỰC ĐƠN SHOWCASE TRỰC TUYẾN (Trang Tham Khảo Món & Giá Cả)
// =========================================================================
export function MenuShowcasePage({ dishes }: { dishes: ClientMenuItem[] }) {
  const [viewMode, setViewMode] = useState<"flipbook" | "grid">("flipbook");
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

  return (
    <>
      <section className="wf-hero">
        <div className="wf-container">
          <div className="wf-hero-inner">
            <div className="wf-hero-text">
              <div className="wf-hero-badge">Tinh Hoa Ẩm Thực · {dishes.length} Món</div>
              <h1>Thực đơn Cơm Niêu An Nam</h1>
              <p>
                Khám phá trọn vẹn {grouped.foodCount} món ăn đặc sản niêu đất cùng {grouped.drinkCount} thức uống thanh mát & bia rượu.
              </p>
              <div className="wf-hero-features">
                <span className="wf-hero-tag">Cơm niêu đất nung</span>
                <span className="wf-hero-tag">Cá kho tộ cổ truyền</span>
                <span className="wf-hero-tag">Lẩu & Canh quê</span>
                <span className="wf-hero-tag">Nước ép & Bia rượu</span>
              </div>
            </div>
            <div className="wf-hero-card">
              <img src="/menu/49_Cơm Niêu Cháy.png" alt="Thực đơn An Nam Quán" />
              <div className="wf-hero-card-caption">Tinh Hoa Món Ngon An Nam Quán</div>
            </div>
          </div>
        </div>
      </section>

      <div className="wf-container" style={{ padding: "40px 20px" }}>
        {/* VIEW MODE SELECTOR (Dạng Cuốn Thực Đơn Lật Trang vs Dạng Lưới) */}
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "28px" }}>
          <div
            style={{
              display: "inline-flex",
              background: "#ebe5df",
              padding: "6px",
              borderRadius: "16px",
              gap: "8px",
              boxShadow: "inset 0 2px 4px rgba(0,0,0,0.06)",
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode("flipbook")}
              style={{
                padding: "13px 26px",
                borderRadius: "12px",
                border: "none",
                background: viewMode === "flipbook" ? "#3B1A14" : "transparent",
                color: viewMode === "flipbook" ? "#fff" : "#554D48",
                fontWeight: 800,
                fontSize: "16px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                boxShadow: viewMode === "flipbook" ? "0 4px 12px rgba(59,26,20,0.25)" : "none",
                transition: "all 0.25s",
              }}
            >
              <span>Cuốn thực đơn lật trang ({dishes.length} món)</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode("grid")}
              style={{
                padding: "13px 26px",
                borderRadius: "12px",
                border: "none",
                background: viewMode === "grid" ? "#3B1A14" : "transparent",
                color: viewMode === "grid" ? "#fff" : "#554D48",
                fontWeight: 800,
                fontSize: "16px",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                boxShadow: viewMode === "grid" ? "0 4px 12px rgba(59,26,20,0.25)" : "none",
                transition: "all 0.25s",
              }}
            >
              <span>Dạng lưới từng món ({dishes.length} món)</span>
            </button>
          </div>
        </div>

        {/* VIEW MODE 1: CUỐN THỰC ĐƠN LẬT TRANG TỰ NHIÊN */}
        {viewMode === "flipbook" && <FlipbookMenu dishes={dishes} />}

        {/* VIEW MODE 2: DẠNG LƯỚI TỪNG MÓN ĂN */}
        {viewMode === "grid" && (
          <>
            {/* Section Filter: Food vs Drink */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", flexWrap: "wrap", marginBottom: "18px" }}>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {[
                  { key: "all" as const, label: `Tất cả thực đơn (${dishes.length})` },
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
                        padding: "10px 20px",
                        borderRadius: "12px",
                        fontSize: "15px",
                        fontWeight: active ? 800 : 600,
                        border: active ? "1.5px solid #3B1A14" : "1.5px solid #e5d8ca",
                        background: active ? "#3B1A14" : "#fff",
                        color: active ? "#fff" : "#3B1A14",
                        cursor: "pointer",
                      }}
                    >
                      {sec.label}
                    </button>
                  );
                })}
              </div>

              <div style={{ minWidth: "280px", flex: "1 1 280px", maxWidth: "420px" }}>
                <input
                  type="text"
                  placeholder={`Tìm kiếm trong toàn bộ ${dishes.length} món ăn & đồ uống...`}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  style={{
                    width: "100%",
                    padding: "12px 18px",
                    borderRadius: "14px",
                    border: "1.5px solid #ebe5df",
                    fontSize: "15.5px",
                    background: "#fff",
                  }}
                />
              </div>
            </div>

            {/* Category Pills */}
            <div style={{ display: "flex", gap: "10px", overflowX: "auto", paddingBottom: "10px", marginBottom: "28px" }}>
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
                    borderRadius: "9999px",
                    fontSize: "14.5px",
                    fontWeight: category === c ? 800 : 600,
                    border: "1.5px solid #ebe5df",
                    background: category === c ? "#9E3B28" : "#fff",
                    color: category === c ? "#fff" : "#2A2421",
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                    transition: "all 0.2s",
                    boxShadow: category === c ? "0 4px 10px rgba(158,59,40,0.25)" : "none",
                  }}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Dish Grid: 3 columns */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: "28px" }}>
              {pagedDishes.map((dish) => (
                <div
                  key={dish.id}
                  className="wf-card"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    overflow: "hidden",
                    padding: "0",
                    transition: "transform 0.2s, box-shadow 0.2s",
                  }}
                >
                  <div style={{ position: "relative", height: "210px", width: "100%" }}>
                    <img
                      src={dish.image}
                      alt={dish.name}
                      loading="lazy"
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    {dish.tag && (
                      <span
                        style={{
                          position: "absolute",
                          top: "14px",
                          left: "14px",
                          background: "#9E3B28",
                          color: "#fff",
                          fontSize: "13px",
                          fontWeight: 800,
                          padding: "5px 12px",
                          borderRadius: "8px",
                          textTransform: "uppercase",
                        }}
                      >
                        {dish.tag}
                      </span>
                    )}
                    <span
                      style={{
                        position: "absolute",
                        bottom: "14px",
                        right: "14px",
                        background: "rgba(59, 26, 20, 0.88)",
                        backdropFilter: "blur(6px)",
                        color: "#fff",
                        fontSize: "13.5px",
                        fontWeight: 700,
                        padding: "4px 12px",
                        borderRadius: "8px",
                      }}
                    >
                      {dish.category}
                    </span>
                  </div>

                  <div style={{ padding: "22px", display: "flex", flexDirection: "column", flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10px", marginBottom: "10px" }}>
                      <h3 style={{ fontSize: "19px", fontWeight: 800, color: "#3B1A14", margin: 0 }}>
                        {dish.name}
                      </h3>
                      <span style={{ fontSize: "18px", fontWeight: 900, color: "#9E3B28", whiteSpace: "nowrap" }}>
                        {money(dish.price)}
                      </span>
                    </div>
                    <p style={{ fontSize: "15.5px", color: "#554D48", lineHeight: 1.6, flex: 1, margin: 0 }}>
                      {dish.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {filtered.length > 0 && (
              <div className="wf-card" style={{ marginTop: "28px", padding: "14px 20px" }}>
                <PaginationBar
                  currentPage={safePage}
                  totalPages={totalPages}
                  totalItems={filtered.length}
                  pagedCount={pagedDishes.length}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={setPageSize}
                  itemLabel="món ăn"
                  pageSizeOptions={[9, 12, 24, 120]}
                />
              </div>
            )}

            {/* Polite note at bottom of Grid */}
            <div style={{ marginTop: "40px", textAlign: "center", padding: "20px", background: "#FDF8F6", borderRadius: "14px", border: "1.5px dashed #E2D5C8" }}>
              <p style={{ margin: 0, fontSize: "16px", color: "#554D48" }}>
                Quý khách có thể xem giá và món ăn tham khảo trên đây. Khi có nhu cầu giữ bàn, quý khách vui lòng chọn tab <strong>"Đặt bàn trực tuyến"</strong> trên thanh menu.
              </p>
            </div>
          </>
        )}
      </div>
    </>
  );
}

// =========================================================================
// GIỚI THIỆU NHÀ HÀNG (Trang About Us)
// =========================================================================
