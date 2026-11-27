import { Check } from "lucide-react";
import type { TableItem } from "@/types";

export const FLOOR_ZONES = [
  {
    key: "Sảnh chính",
    label: "Sảnh chính",
    subtitle: "Không gian điều hòa sang trọng · 10 bàn (T01 – T10)",
    image: "/table_list/T.jpg",
  },
  {
    key: "Sân vườn",
    label: "Sân vườn",
    subtitle: "Sân vườn thoáng mát rợp bóng cây · 10 bàn (SV-01 – SV-10)",
    image: "/table_list/SV.jpg",
  },
  {
    key: "Phòng VIP",
    label: "Phòng VIP",
    subtitle: "Phòng riêng khép kín tiếp khách · 3 phòng (VIP-01 – VIP-03)",
    image: "/table_list/VIP.jpg",
  },
] as const;

export const TABLE_HOTSPOT_META: Record<
  string,
  { left: number; top: number; capacityLabel: string }
> = {
  // Khu Sảnh chính (T.jpg - 1774x887)
  T01: { left: 50.0, top: 71.0, capacityLabel: "2 - 4 người" },
  T02: { left: 86.2, top: 61.4, capacityLabel: "4 - 6 người" },
  T03: { left: 19.4, top: 57.5, capacityLabel: "6 - 8 người" },
  T04: { left: 50.0, top: 52.0, capacityLabel: "8 - 10 người" },
  T05: { left: 74.6, top: 48.4, capacityLabel: "10 - 12 người" },
  T06: { left: 29.7, top: 47.4, capacityLabel: "4 - 6 người" },
  T07: { left: 41.5, top: 40.0, capacityLabel: "6 - 8 người" },
  T08: { left: 59.5, top: 40.0, capacityLabel: "8 - 10 người" },
  T09: { left: 90.2, top: 44.0, capacityLabel: "2 - 4 người" },
  T10: { left: 12.4, top: 43.8, capacityLabel: "10 - 12 người" },

  // Khu Sân vườn (SV.jpg - 1774x887)
  "SV-01": { left: 31.1, top: 69.8, capacityLabel: "2 - 4 người" },
  "SV-02": { left: 75.1, top: 67.2, capacityLabel: "4 - 6 người" },
  "SV-03": { left: 46.7, top: 55.0, capacityLabel: "6 - 8 người" },
  "SV-04": { left: 12.7, top: 53.8, capacityLabel: "8 - 10 người" },
  "SV-05": { left: 17.3, top: 43.0, capacityLabel: "2 - 4 người" },
  // Che bảng SV-07 in nhầm trên ảnh tại tọa độ bên trái cạnh SV-05
  "SV-06": { left: 31.1, top: 44.5, capacityLabel: "2 - 8 người" },
  "SV-07": { left: 42.3, top: 41.8, capacityLabel: "6 - 8 người" },
  "SV-08": { left: 54.2, top: 44.0, capacityLabel: "8 - 10 người" },
  "SV-09": { left: 72.4, top: 47.5, capacityLabel: "10 - 12 người" },
  "SV-10": { left: 92.5, top: 47.8, capacityLabel: "2 - 4 người" },

  // Khu Phòng VIP (VIP.jpg - 1774x887)
  "VIP-01": { left: 16.5, top: 64.0, capacityLabel: "6 - 8 người" },
  "VIP-02": { left: 50.0, top: 64.0, capacityLabel: "10 - 14 người" },
  "VIP-03": { left: 83.5, top: 64.0, capacityLabel: "12 - 16 người" },
};

interface InteractiveTableMapProps {
  tables: TableItem[];
  selectedTableNumber?: string;
  activeArea: string;
  onAreaChange?: (area: string) => void;
  onSelectTable: (table: TableItem) => void;
  guestCount?: number;
  mode?: "client" | "staff" | "admin";
  loading?: boolean;
  showAreaTabs?: boolean;
}

function getHotspotVisual(status: string, isSelected: boolean, tooSmall: boolean, mode: string) {
  if (isSelected) {
    return {
      bg: "#5C2C1D",
      border: "#F5C451",
      text: "#FFFFFF",
      subText: "#FDE8B4",
      dot: "#F5C451",
      ring: "0 0 0 3px rgba(245, 196, 81, 0.55), 0 8px 18px rgba(59, 26, 20, 0.42)",
      statusLabel: "Đang chọn",
    };
  }
  switch (status) {
    case "AVAILABLE":
      return {
        bg: tooSmall && mode === "client" ? "rgba(255, 250, 244, 0.88)" : "rgba(255, 252, 246, 0.96)",
        border: tooSmall && mode === "client" ? "#9CA3AF" : "#16A34A",
        text: "#2A2421",
        subText: tooSmall && mode === "client" ? "#B45309" : "#166534",
        dot: tooSmall && mode === "client" ? "#D97706" : "#16A34A",
        ring: "0 4px 12px rgba(22, 163, 74, 0.22)",
        statusLabel: tooSmall && mode === "client" ? "Không đủ chỗ" : "Trống",
      };
    case "HOLDING":
      return {
        bg: "rgba(254, 243, 199, 0.96)",
        border: "#D97706",
        text: "#78350F",
        subText: "#92400E",
        dot: "#D97706",
        ring: "0 4px 12px rgba(217, 119, 6, 0.25)",
        statusLabel: "Đang giữ 15p",
      };
    case "RESERVED":
      return {
        bg: "rgba(255, 237, 213, 0.96)",
        border: "#EA580C",
        text: "#7C2D12",
        subText: "#9A3412",
        dot: "#EA580C",
        ring: "0 4px 12px rgba(234, 88, 12, 0.24)",
        statusLabel: "Đã đặt",
      };
    case "OCCUPIED":
      return {
        bg: "rgba(254, 226, 226, 0.96)",
        border: "#DC2626",
        text: "#7F1D1D",
        subText: "#991B1B",
        dot: "#DC2626",
        ring: "0 4px 12px rgba(220, 38, 38, 0.26)",
        statusLabel: "Đang phục vụ",
      };
    case "COMPLETED":
      return {
        bg: "rgba(243, 232, 255, 0.96)",
        border: "#7E3BB0",
        text: "#4C1D95",
        subText: "#6B21A8",
        dot: "#7E3BB0",
        ring: "0 4px 12px rgba(126, 59, 176, 0.22)",
        statusLabel: "Đã hoàn tất",
      };
    case "MAINTENANCE":
    default:
      return {
        bg: "rgba(243, 244, 246, 0.95)",
        border: "#6B7280",
        text: "#374151",
        subText: "#4B5563",
        dot: "#6B7280",
        ring: "0 4px 10px rgba(75, 85, 99, 0.2)",
        statusLabel: "Bảo trì",
      };
  }
}

export function InteractiveTableMap({
  tables,
  selectedTableNumber,
  activeArea,
  onAreaChange,
  onSelectTable,
  guestCount,
  mode = "client",
  loading = false,
  showAreaTabs = true,
}: InteractiveTableMapProps) {
  const zonesToRender =
    activeArea === "ALL"
      ? FLOOR_ZONES
      : FLOOR_ZONES.filter((z) => z.key === activeArea);

  const areaCounts = FLOOR_ZONES.reduce<Record<string, { total: number; available: number }>>(
    (acc, z) => {
      const list = tables.filter((t) => t.area === z.key);
      acc[z.key] = {
        total: list.length,
        available: list.filter((t) => t.status === "AVAILABLE").length,
      };
      return acc;
    },
    {}
  );

  if (loading && tables.length === 0) {
    return (
      <div className="p-8 text-center text-[#786F6A] font-semibold bg-[#FAF6F2] rounded-2xl border border-[#EBE5DF]">
        Đang tải sơ đồ bàn trực quan...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {showAreaTabs && onAreaChange && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onAreaChange("ALL")}
            className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
              activeArea === "ALL"
                ? "bg-[#5C2C1D] text-white border-[#5C2C1D] shadow-xs"
                : "bg-[#FAF6F2] text-[#554D48] border-[#E6D9D1] hover:bg-[#EFE6DF]"
            }`}
          >
            Tất cả 3 khu ({tables.length})
          </button>
          {FLOOR_ZONES.map((z) => {
            const c = areaCounts[z.key] || { total: 0, available: 0 };
            const isActive = activeArea === z.key;
            return (
              <button
                key={z.key}
                type="button"
                onClick={() => onAreaChange(z.key)}
                className={`px-3.5 py-2 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#5C2C1D] text-white border-[#5C2C1D] shadow-xs"
                    : "bg-[#FAF6F2] text-[#554D48] border-[#E6D9D1] hover:bg-[#EFE6DF]"
                }`}
              >
                {z.label} ({c.available}/{c.total} trống)
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-5">
        {zonesToRender.map((zone) => {
          const zoneTables = tables.filter((t) => t.area === zone.key);
          const mappedTables: Array<{ table: TableItem; left: number; top: number; capLabel: string }> = [];
          const unmappedTables: TableItem[] = [];

          for (const t of zoneTables) {
            const meta = TABLE_HOTSPOT_META[t.table_number];
            if (meta) {
              mappedTables.push({
                table: t,
                left: meta.left,
                top: meta.top,
                capLabel: t.capacity_label || meta.capacityLabel,
              });
            } else if (
              typeof t.pos_x === "number" &&
              typeof t.pos_y === "number" &&
              t.pos_x >= 4 &&
              t.pos_x <= 96 &&
              t.pos_y >= 4 &&
              t.pos_y <= 96
            ) {
              mappedTables.push({
                table: t,
                left: t.pos_x,
                top: t.pos_y,
                capLabel: t.capacity_label || `${t.capacity} người`,
              });
            } else {
              unmappedTables.push(t);
            }
          }

          const availCount = zoneTables.filter((t) => t.status === "AVAILABLE").length;

          return (
            <div
              key={zone.key}
              className="rounded-2xl border border-[#E5D8CE] bg-[#FAF6F2] overflow-hidden shadow-xs"
            >
              <div className="px-4 py-2.5 bg-[#FFFDF9] border-b border-[#EDE3DA] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong className="text-[#3B1A14] text-base font-extrabold block">
                    {zone.label}
                  </strong>
                  <span className="text-xs text-[#786F6A] font-medium">{zone.subtitle}</span>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#EAF5EC] text-[#166534] border border-[#BBF7D0]">
                  {availCount}/{zoneTables.length} bàn trống
                </span>
              </div>

              <div
                className="relative w-full overflow-hidden select-none bg-[#2A1812]"
                style={{ aspectRatio: "2 / 1" }}
              >
                <img
                  src={zone.image}
                  alt={`Sơ đồ ${zone.label}`}
                  className="w-full h-full object-cover block pointer-events-none"
                  draggable={false}
                />

                {mappedTables.map(({ table, left, top, capLabel }) => {
                  const isSelected = selectedTableNumber === table.table_number;
                  const tooSmall = Boolean(guestCount && table.capacity < guestCount);
                  const visual = getHotspotVisual(table.status, isSelected, tooSmall, mode);
                  const isInteractive =
                    mode !== "client" || table.status === "AVAILABLE" || isSelected;

                  const tooltipParts = [
                    `Bàn ${table.table_number} (${capLabel})`,
                    visual.statusLabel,
                  ];
                  if (mode !== "client" && (table.current_customer_name || table.current_booking_code)) {
                    tooltipParts.push(
                      `${table.current_customer_name || "Khách"}${table.current_booking_code ? ` #${table.current_booking_code}` : ""}`
                    );
                  } else if (tooSmall && mode === "client" && table.status === "AVAILABLE") {
                    tooltipParts.push(`Tối đa ${table.capacity} khách`);
                  }

                  return (
                    <button
                      key={table.id}
                      type="button"
                      onClick={() => onSelectTable(table)}
                      title={tooltipParts.join(" · ")}
                      aria-label={tooltipParts.join(" - ")}
                      className={`group min-w-[54px] sm:min-w-[72px] max-w-[106px] transition-transform duration-150 ${
                        isInteractive ? "hover:scale-105 cursor-pointer" : "cursor-not-allowed"
                      }`}
                      style={{
                        position: "absolute",
                        left: `${left}%`,
                        top: `${top}%`,
                        transform: "translate(-50%, -50%)",
                        background: visual.bg,
                        border: `2px solid ${visual.border}`,
                        color: visual.text,
                        boxShadow: visual.ring,
                        borderRadius: "10px",
                        padding: "3px 7px",
                        textAlign: "center",
                        lineHeight: 1.15,
                        opacity:
                          mode === "client" && table.status !== "AVAILABLE" && !isSelected
                            ? 0.86
                            : tooSmall && mode === "client" && !isSelected
                              ? 0.65
                              : 1,
                        zIndex: isSelected ? 20 : 10,
                      }}
                    >
                      <div className="flex items-center justify-center gap-1">
                        {isSelected ? (
                          <Check size={11} className="shrink-0 text-[#F5C451]" strokeWidth={3} />
                        ) : (
                          <span
                            className="inline-block w-2 h-2 rounded-full shrink-0"
                            style={{ background: visual.dot }}
                          />
                        )}
                        <span className="font-black text-[11px] sm:text-xs tracking-tight whitespace-nowrap">
                          {table.table_number}
                        </span>
                      </div>
                      <div
                        className="text-[9.5px] sm:text-[10.5px] font-bold whitespace-nowrap mt-0.5"
                        style={{ color: visual.subText }}
                      >
                        {capLabel}
                      </div>
                      {mode !== "client" && table.status !== "AVAILABLE" && (
                        <div
                          className="text-[9px] font-extrabold uppercase tracking-tight whitespace-nowrap mt-0.5"
                          style={{ color: visual.subText }}
                        >
                          {visual.statusLabel}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {unmappedTables.length > 0 && (
                <div className="px-4 py-2.5 bg-[#FFFDF9] border-t border-[#EDE3DA] flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#786F6A]">Bàn bổ sung:</span>
                  {unmappedTables.map((t) => {
                    const isSelected = selectedTableNumber === t.table_number;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTable(t)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                          isSelected
                            ? "bg-[#5C2C1D] text-white border-[#F5C451]"
                            : "bg-white text-[#3B1A14] border-[#E5D8CE] hover:bg-[#FAF6F2]"
                        }`}
                      >
                        {t.table_number} ({t.capacity_label || `${t.capacity} người`})
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
