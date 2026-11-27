import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pagedCount: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  itemLabel?: string;
  pageSizeOptions?: number[];
}

function buildPageWindow(currentPage: number, totalPages: number): Array<number | "ellipsis-left" | "ellipsis-right"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis-left" | "ellipsis-right"> = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) pages.push("ellipsis-left");
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < totalPages - 1) pages.push("ellipsis-right");
  pages.push(totalPages);
  return pages;
}

export function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  pagedCount,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = "kết quả",
  pageSizeOptions = [10, 15, 20],
}: PaginationBarProps) {
  const safeTotalPages = Math.max(1, totalPages);
  const pages = buildPageWindow(currentPage, safeTotalPages);

  return (
    <div className="pagination flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#ebe5df]">
      <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#6d5d54]">
        <span>
          Trang <strong>{currentPage}</strong>/{safeTotalPages} · Hiển thị <strong>{pagedCount}</strong> /{" "}
          <strong>{totalItems}</strong> {itemLabel}
        </span>
        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6d5d54]">
          <span>Hiển thị:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            aria-label="Số mục mỗi trang"
            className="h-8 rounded-lg border border-[#e3d8d1] bg-white px-2 text-xs font-semibold text-[#3B1A14]"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}/trang
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          aria-label="Trang trước"
          className="inline-flex items-center justify-center min-w-[32px] h-8 px-2 rounded-lg border border-[#e3d8d1] bg-white text-[#6d5d54] hover:bg-[#f8f6f3] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft size={16} />
        </button>
        {pages.map((item) =>
          typeof item === "string" ? (
            <span key={item} className="px-1.5 text-xs text-[#8b7a70] select-none">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={`inline-flex items-center justify-center min-w-[32px] h-8 px-2.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                currentPage === item
                  ? "active bg-[#8c3325] text-white border-[#8c3325]"
                  : "border-[#e3d8d1] bg-white text-[#6d5d54] hover:bg-[#f8f6f3]"
              }`}
              onClick={() => onPageChange(item)}
            >
              {item}
            </button>
          )
        )}
        <button
          type="button"
          disabled={currentPage >= safeTotalPages}
          onClick={() => onPageChange(Math.min(safeTotalPages, currentPage + 1))}
          aria-label="Trang sau"
          className="inline-flex items-center justify-center min-w-[32px] h-8 px-2 rounded-lg border border-[#e3d8d1] bg-white text-[#6d5d54] hover:bg-[#f8f6f3] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

