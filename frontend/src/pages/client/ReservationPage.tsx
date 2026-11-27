import { useState, useEffect } from "react";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { clientApi } from "@/services/api";
import { InteractiveTableMap, Stepper } from "@/components/common";
import type { ReservationData, TableItem } from "@/types";
import { emptyReservation, times, today } from "./clientData";

function SummaryStatusIcon({ done }: { done: boolean }) {
  return (
    <span className="wf-summary-check" style={{ display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
      {done ? <CheckCircle2 size={20} color="#228B45" /> : <Circle size={20} color="#A8A09B" />}
    </span>
  );
}

export function ReservationPage({
  data,
  setData,
  onContinue,
}: {
  data: ReservationData;
  setData: (d: ReservationData) => void;
  onContinue: () => void;
}) {
  const [tables, setTables] = useState<TableItem[]>([]);
  const [loadingTables, setLoadingTables] = useState(true);
  const [activeArea, setActiveArea] = useState<string>("ALL");
  const [selectionType, setSelectionType] = useState<"manual" | "auto">("manual");
  const [recommendNote, setRecommendNote] = useState<string>("");
  const [recommendError, setRecommendError] = useState<boolean>(false);
  const [recommending, setRecommending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    setLoadingTables(true);
    clientApi
      .getTables(data.date || today, data.time || "11:00-13:00")
      .then((res) => {
        if (cancelled) return;
        if (res.success && Array.isArray(res.tables)) {
          setTables(res.tables);
          if (data.tableId) {
            const currentTable = res.tables.find((t: TableItem) => t.table_number === data.tableId);
            if (!currentTable || currentTable.status !== "AVAILABLE") {
              setData({
                ...data,
                tableId: "",
                tableNumericId: undefined,
                area: activeArea === "ALL" ? "Tất cả khu vực" : activeArea,
              });
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingTables(false);
      });
    return () => {
      cancelled = true;
    };
  }, [data.date, data.time]);

  const field = (key: keyof ReservationData, value: any) => {
    setData({ ...data, [key]: value });
  };

  const handleAutoRecommend = async (override?: {
    date?: string;
    time?: string;
    guests?: number;
    area?: string;
  }) => {
    setSelectionType("auto");
    setRecommending(true);
    setRecommendNote("");
    setRecommendError(false);

    const targetDate = override?.date ?? (data.date || today);
    const targetTime = override?.time ?? (data.time || "11:00-13:00");
    const guestCount = override?.guests ?? data.guests;
    const zone = override?.area ?? activeArea;

    try {
      const res = await clientApi.recommendTables({
        booking_date: targetDate,
        time_slot: targetTime,
        guest_count: guestCount,
        preferred_zone: zone === "ALL" ? undefined : zone,
      });
      if (res.success && res.best_table) {
        const best = res.best_table;
        if (zone !== "ALL" && best.area && best.area !== zone) {
          setActiveArea("ALL");
        }
        setData({
          ...data,
          date: targetDate,
          time: targetTime,
          guests: guestCount,
          tableId: best.table_number,
          tableNumericId: best.id,
          area: best.area,
        });
        const topReason = res.recommendations?.[0]?.reason || "Phù hợp nhất với số lượng khách.";
        setRecommendError(false);
        setRecommendNote(`Đã tự động chọn bàn ${best.table_number} (${best.capacity} chỗ · ${best.area}) — ${topReason}`);
      } else {
        setRecommendError(true);
        setRecommendNote(res.message || "Không tìm thấy bàn trống phù hợp trong khung giờ này.");
      }
    } catch (e: any) {
      setRecommendError(true);
      setRecommendNote(e?.message || "Không thể gợi ý bàn tự động lúc này.");
    } finally {
      setRecommending(false);
    }
  };

  const handleSelectTable = (t: TableItem) => {
    if (data.tableId === t.table_number) {
      setSelectionType("manual");
      setRecommendNote("");
      setRecommendError(false);
      setData({
        ...data,
        tableId: "",
        tableNumericId: undefined,
        area: activeArea === "ALL" ? "Tất cả khu vực" : activeArea,
      });
      return;
    }

    if (t.status !== "AVAILABLE") {
      const statusText = t.status === "HOLDING" ? "Đang giữ 15p" : "Đã đặt";
      alert(`Bàn ${t.table_number} hiện không khả dụng (${statusText}). Vui lòng chọn bàn khác!`);
      return;
    }
    if (data.guests > t.capacity) {
      alert(`Bàn ${t.table_number} có ${t.capacity} chỗ, không đủ cho ${data.guests} khách. Vui lòng chọn bàn lớn hơn!`);
      return;
    }
    setSelectionType("manual");
    setRecommendNote("");
    setRecommendError(false);
    setData({ ...data, tableId: t.table_number, tableNumericId: t.id, area: t.area });
  };

  const validateAndContinue = () => {
    const err: Record<string, string> = {};
    const phoneNormalized = data.phone.replace(/[\s\-.]/g, "");
    const emailTrimmed = data.email.trim();
    if (!data.name.trim()) err.name = "Vui lòng nhập họ và tên.";
    if (!phoneNormalized) err.phone = "Vui lòng nhập số điện thoại.";
    else if (!/^(0|\+84)[0-9]{9,10}$/.test(phoneNormalized)) err.phone = "SĐT phải đúng định dạng Việt Nam (10-11 số).";
    if (!emailTrimmed) err.email = "Vui lòng nhập email xác nhận.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) err.email = "Email không đúng định dạng.";
    if (!data.date || data.date < today) err.date = "Ngày đặt bàn không hợp lệ.";
    if (!data.time) err.time = "Vui lòng chọn khung giờ.";
    if (!data.guests || data.guests < 1) err.guests = "Vui lòng chọn số khách.";
    if (!data.tableId) err.tableId = "Vui lòng nhấp chọn một bàn còn trống trên sơ đồ.";
    else {
      const selectedTable = tables.find((t) => t.table_number === data.tableId);
      if (selectedTable && data.guests > selectedTable.capacity) {
        err.tableId = `Bàn ${selectedTable.table_number} tối đa ${selectedTable.capacity} khách.`;
      }
    }

    setErrors(err);
    if (Object.keys(err).length > 0) {
      alert(Object.values(err)[0]);
      return;
    }
    onContinue();
  };

  const isNameValid = Boolean(data.name.trim());
  const isPhoneValid = /^(0|\+84)[0-9]{9,10}$/.test(data.phone.replace(/[\s\-.]/g, ""));
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim());
  const isDateValid = Boolean(data.date && data.date >= today);
  const isTimeValid = Boolean(data.time);
  const isGuestsValid = Number(data.guests) >= 1;
  const isTableValid = Boolean(data.tableId);
  const isAreaValid = Boolean(data.tableId || activeArea !== "ALL");

  return (
    <>
      <section className="wf-hero">
        <div className="wf-container">
          <div className="wf-hero-inner">
            <div className="wf-hero-text">
              <div className="wf-hero-badge">ẨM THỰC DÂN DÃ MIỀN TRUNG</div>
              <h1>Đặt bàn trực tuyến</h1>
              <p>Chọn bàn trên sơ đồ trực quan, đặt trước món ăn và thanh toán cọc VietQR nhanh chóng trong 3 phút.</p>
              <div className="wf-hero-features">
                <span className="wf-hero-tag">Giữ bàn 15 phút</span>
                <span className="wf-hero-tag">Cọc 100k + 20% món</span>
                <span className="wf-hero-tag">Đánh giá 4.9/5</span>
                <span className="wf-hero-tag">Sân vườn & Phòng VIP</span>
              </div>
            </div>
            <div className="wf-hero-card">
              <img src="/menu/50_Cơm Niêu Đất.png" alt="Cơm Niêu An Nam Quán" />
              <div className="wf-hero-card-caption">Cơm Niêu Đất Nung Sa Huỳnh</div>
            </div>
          </div>
        </div>
      </section>

      <div className="wf-container">
        <Stepper page={1} onNavigate={() => {}} />

        <div className="wf-two-col">
          {/* LEFT COLUMN (65%): Card Thông tin đặt bàn */}
          <div className="wf-card">
            <div className="wf-card-header">
              <h2>Thông tin đặt bàn</h2>
            </div>

            {/* Row 1: 3 Input fields (Họ và tên, Số điện thoại, Email) */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "18px", marginBottom: "20px" }}>
              <div>
                <label style={{ fontSize: "17px", color: "#2A2421", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                  Họ và tên <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <input
                  type="text"
                  value={data.name}
                  onChange={(e) => field("name", e.target.value)}
                  placeholder="Nhập họ và tên"
                  style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "16.5px" }}
                />
                {errors.name && <small style={{ color: "#c62828", fontSize: "14px", fontWeight: 600 }}>{errors.name}</small>}
              </div>

              <div>
                <label style={{ fontSize: "17px", color: "#2A2421", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                  Số điện thoại <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <input
                  type="tel"
                  value={data.phone}
                  onChange={(e) => field("phone", e.target.value)}
                  placeholder="Nhập số điện thoại"
                  style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "16.5px" }}
                />
                {errors.phone && <small style={{ color: "#c62828", fontSize: "14px", fontWeight: 600 }}>{errors.phone}</small>}
              </div>

              <div>
                <label style={{ fontSize: "17px", color: "#2A2421", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                  Email <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <input
                  type="email"
                  value={data.email}
                  onChange={(e) => field("email", e.target.value)}
                  placeholder="Nhập email"
                  style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "16.5px" }}
                />
                {errors.email && <small style={{ color: "#c62828", fontSize: "14px", fontWeight: 600 }}>{errors.email}</small>}
              </div>
            </div>

            {/* Row 2: 4 Selects (Ngày, Giờ, Số khách, Khu vực) */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: "18px", marginBottom: "20px" }}>
              <div>
                <label style={{ fontSize: "17px", color: "#2A2421", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                  Ngày đặt bàn <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <input
                  type="date"
                  min={today}
                  value={data.date || today}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    if (selectionType === "auto") {
                      handleAutoRecommend({ date: nextDate });
                    } else {
                      field("date", nextDate);
                    }
                  }}
                  style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "16.5px" }}
                />
                {errors.date && <small style={{ color: "#c62828", fontSize: "14px", fontWeight: 600 }}>{errors.date}</small>}
              </div>

              <div>
                <label style={{ fontSize: "17px", color: "#2A2421", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                  Khung giờ <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <select
                  value={data.time || "11:00-13:00"}
                  onChange={(e) => {
                    const nextTime = e.target.value;
                    if (selectionType === "auto") {
                      handleAutoRecommend({ time: nextTime });
                    } else {
                      field("time", nextTime);
                    }
                  }}
                  style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "17px", background: "#fff" }}
                >
                  {times.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: "17px", color: "#2A2421", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                  Số lượng khách <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <select
                  value={data.guests}
                  onChange={(e) => {
                    const nextGuests = Number(e.target.value);
                    if (selectionType === "auto") {
                      handleAutoRecommend({ guests: nextGuests });
                    } else {
                      field("guests", nextGuests);
                    }
                  }}
                  style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "17px", background: "#fff" }}
                >
                  <option value={2}>2 người</option>
                  <option value={4}>4 người</option>
                  <option value={6}>6 người</option>
                  <option value={8}>8 người</option>
                  <option value={10}>10 người</option>
                  <option value={12}>12 người</option>
                  <option value={14}>14 người</option>
                  <option value={16}>16 người</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: "17px", color: "#2A2421", fontWeight: 700, display: "block", marginBottom: "8px" }}>Khu vực</label>
                <select
                  value={activeArea}
                  onChange={(e) => {
                    const nextArea = e.target.value;
                    setActiveArea(nextArea);
                    if (selectionType === "auto") {
                      handleAutoRecommend({ area: nextArea });
                    }
                  }}
                  style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "17px", background: "#fff" }}
                >
                  <option value="ALL">Tất cả khu vực</option>
                  <option value="Sân vườn">Sân vườn</option>
                  <option value="Sảnh chính">Sảnh chính</option>
                  <option value="Phòng VIP">Phòng VIP</option>
                </select>
              </div>
            </div>

            {/* Row 3: Ghi chú đặt bàn */}
            <div style={{ marginBottom: "22px" }}>
              <label style={{ fontSize: "17px", color: "#2A2421", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                Ghi chú đặt bàn / Yêu cầu đặc biệt
              </label>
              <input
                type="text"
                value={data.note}
                onChange={(e) => field("note", e.target.value)}
                placeholder="Nhập ghi chú hoặc yêu cầu đặc biệt (không bắt buộc)"
                style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "16.5px" }}
              />
            </div>

            {/* Row 4: Radio Method Options */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "26px" }}>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "14px",
                  padding: "16px 20px",
                  borderRadius: "14px",
                  border: selectionType === "manual" ? "2px solid #3B1A14" : "1.5px solid #ebe5df",
                  background: selectionType === "manual" ? "#F8F6F3" : "#fff",
                  cursor: "pointer",
                }}
              >
                <input
                  type="radio"
                  name="selectionType"
                  checked={selectionType === "manual"}
                  onChange={() => {
                    setSelectionType("manual");
                    setRecommendNote("");
                    setRecommendError(false);
                  }}
                  style={{ width: "18px", height: "18px" }}
                />
                <span style={{ fontSize: "16.5px", fontWeight: 700, color: "#2A2421" }}>Chọn bàn trực tiếp trên sơ đồ 2D</span>
              </label>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "14px",
                  padding: "16px 20px",
                  borderRadius: "14px",
                  border: selectionType === "auto" ? "2px solid #3B1A14" : "1.5px solid #ebe5df",
                  background: selectionType === "auto" ? "#F8F6F3" : "#fff",
                  cursor: "pointer",
                }}
              >
                <input
                  type="radio"
                  name="selectionType"
                  checked={selectionType === "auto"}
                  onChange={() => handleAutoRecommend()}
                  style={{ width: "18px", height: "18px" }}
                />
                <span style={{ fontSize: "16.5px", fontWeight: 600, color: "#554D48" }}>
                  {recommending ? "Đang tìm bàn phù hợp..." : "Gợi ý bàn tự động theo số khách"}
                </span>
              </label>
            </div>

            {recommendNote && (
              <div
                style={{
                  marginBottom: "18px",
                  padding: "12px 16px",
                  borderRadius: "12px",
                  background: recommendError ? "#FDECEC" : "#EAF5EC",
                  border: recommendError ? "1px solid #C62828" : "1px solid #228B45",
                  color: recommendError ? "#C62828" : "#1E5631",
                  fontSize: "15px",
                  fontWeight: 600,
                }}
              >
                {recommendError ? "Lưu ý: " : "Gợi ý: "}{recommendNote}
              </div>
            )}

            {/* Sơ đồ bàn trực quan tương tác trên ảnh thật */}
            <div style={{ borderTop: "1.5px solid #ebe5df", paddingTop: "22px", marginBottom: "26px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
                <span style={{ fontSize: "18px", fontWeight: 800, color: "#3B1A14", textTransform: "uppercase" }}>
                  Sơ đồ bàn trực quan <span style={{ color: "#9E3B28" }}>*</span>
                </span>
                <div style={{ display: "flex", gap: "14px", fontSize: "14px", color: "#554D48", fontWeight: 600, flexWrap: "wrap" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: "#16A34A" }} />
                    Trống
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: "#5C2C1D", border: "1.5px solid #F5C451" }} />
                    Đang chọn
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: "#D97706" }} />
                    Đang giữ 15p
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: "#DC2626" }} />
                    Đã đặt / Phục vụ
                  </span>
                </div>
              </div>

              <InteractiveTableMap
                tables={tables}
                selectedTableNumber={data.tableId}
                activeArea={activeArea}
                onAreaChange={setActiveArea}
                onSelectTable={handleSelectTable}
                guestCount={data.guests}
                mode="client"
                loading={loadingTables}
                showAreaTabs
              />
            </div>

            {/* Row 5: Action Buttons */}
            <div style={{ borderTop: "1.5px solid #ebe5df", paddingTop: "20px", display: "flex", justifyContent: "flex-end", gap: "16px" }}>
              <button
                type="button"
                onClick={() => {
                  setSelectionType("manual");
                  setRecommendNote("");
                  setRecommendError(false);
                  setActiveArea("ALL");
                  setData(emptyReservation);
                }}
                style={{
                  padding: "14px 24px",
                  borderRadius: "14px",
                  border: "1.5px solid #ebe5df",
                  background: "#fff",
                  fontSize: "16px",
                  fontWeight: 700,
                  color: "#554D48",
                  cursor: "pointer",
                }}
              >
                Đặt lại
              </button>
              <button
                type="button"
                onClick={validateAndContinue}
                className="wf-btn-primary"
                style={{ width: "auto", minWidth: "220px", fontSize: "17.5px", padding: "15px 32px" }}
              >
                <span>Tiếp tục chọn món</span>
                <ArrowRight size={18} />
              </button>
            </div>
          </div>

          {/* RIGHT COLUMN (35%): Card Tóm tắt đặt bàn */}
          <aside className="wf-card">
            <div className="wf-card-header">
              <h3>Tóm tắt đặt bàn</h3>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "17px" }}>
              <div className="wf-summary-row">
                <SummaryStatusIcon done={isNameValid} />
                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15.5px", fontWeight: 600, marginBottom: "2px" }}>Họ và tên:</span>
                  <strong style={{ color: isNameValid ? "#2A2421" : "#8F7C71", fontSize: "17.5px", fontWeight: isNameValid ? 800 : 600 }}>
                    {data.name.trim() || "Chưa nhập"}
                  </strong>
                </div>
              </div>

              <div className="wf-summary-row">
                <SummaryStatusIcon done={isPhoneValid} />
                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15.5px", fontWeight: 600, marginBottom: "2px" }}>Số điện thoại:</span>
                  <strong style={{ color: isPhoneValid ? "#2A2421" : "#8F7C71", fontSize: "17.5px", fontWeight: isPhoneValid ? 800 : 600 }}>
                    {data.phone.trim() || "Chưa nhập"}
                  </strong>
                </div>
              </div>

              <div className="wf-summary-row">
                <SummaryStatusIcon done={isEmailValid} />
                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15.5px", fontWeight: 600, marginBottom: "2px" }}>Email:</span>
                  <strong style={{ color: isEmailValid ? "#2A2421" : "#8F7C71", fontSize: "17px", fontWeight: isEmailValid ? 800 : 600, wordBreak: "break-word" }}>
                    {data.email.trim() || "Chưa nhập"}
                  </strong>
                </div>
              </div>

              <div className="wf-summary-row">
                <SummaryStatusIcon done={isDateValid} />
                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15.5px", fontWeight: 600, marginBottom: "2px" }}>Ngày đặt:</span>
                  <strong style={{ color: "#2A2421", fontSize: "17.5px" }}>{data.date || today}</strong>
                </div>
              </div>

              <div className="wf-summary-row">
                <SummaryStatusIcon done={isTimeValid} />
                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15.5px", fontWeight: 600, marginBottom: "2px" }}>Khung giờ:</span>
                  <strong style={{ color: "#9E3B28", fontSize: "17.5px" }}>{data.time || "Chưa chọn"}</strong>
                </div>
              </div>

              <div className="wf-summary-row">
                <SummaryStatusIcon done={isGuestsValid} />
                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15.5px", fontWeight: 600, marginBottom: "2px" }}>Số lượng khách:</span>
                  <strong style={{ color: "#2A2421", fontSize: "17.5px" }}>{data.guests} người</strong>
                </div>
              </div>

              <div className="wf-summary-row">
                <SummaryStatusIcon done={isTableValid} />
                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15.5px", fontWeight: 600, marginBottom: "2px" }}>Bàn đã chọn:</span>
                  <strong style={{ color: isTableValid ? "#228b45" : "#9E3B28", fontSize: "17.5px" }}>
                    {data.tableId ? `Bàn ${data.tableId} (${data.area || "Sảnh"})` : "Chưa chọn bàn trên sơ đồ"}
                  </strong>
                </div>
              </div>

              <div className="wf-summary-row">
                <SummaryStatusIcon done={isAreaValid} />
                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15.5px", fontWeight: 600, marginBottom: "2px" }}>Khu vực:</span>
                  <span style={{ color: "#2A2421", fontWeight: 700, fontSize: "17.5px" }}>
                    {data.tableId ? data.area : activeArea === "ALL" ? "Tất cả khu vực" : activeArea}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

// =========================================================================
// STEP 2: THỰC ĐƠN VÀ LỰA CHỌN MÓN ĐẶT TRƯỚC (Wireframe 3.3.2)
// =========================================================================
