import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowRight, Search } from "lucide-react";
import { clientApi } from "@/services/api";
import { PaginationBar } from "@/components/common";
import { money, times, today } from "./clientData";

export function LookupPage({ onBook }: { onBook: () => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [actionMsg, setActionMsg] = useState("");
  const [actionErr, setActionErr] = useState("");

  // Reschedule / Cancel modal state
  const [rescheduleTarget, setRescheduleTarget] = useState<any | null>(null);
  const [verifyPhone, setVerifyPhone] = useState("");
  const [newDate, setNewDate] = useState(today);
  const [newSlot, setNewSlot] = useState(times[0]);
  const [submittingAction, setSubmittingAction] = useState(false);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setSearched(true);
    setActionMsg("");
    setActionErr("");
    try {
      const data = await clientApi.searchBookings(query.trim());
      if (data.success && Array.isArray(data.bookings)) {
        setResults(data.bookings);
        setCurrentPage(1);
      } else {
        setResults([]);
        setCurrentPage(1);
      }
    } catch {
      setResults([]);
      setCurrentPage(1);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (b: any) => {
    const phone = window.prompt(
      `Nhập số điện thoại đã dùng khi đặt đơn #${b.booking_code} để xác nhận hủy bàn:`
    );
    if (!phone) return;
    setActionErr("");
    setActionMsg("");
    try {
      const res = await clientApi.cancelBooking(b.booking_code, phone);
      if (res.success && res.booking) {
        setResults((prev) => prev.map((it) => (it.booking_code === b.booking_code ? res.booking : it)));
        setActionMsg(res.message || `Đã hủy đơn #${b.booking_code}.`);
      } else {
        setActionErr(res.message || "Không thể hủy đơn đặt bàn.");
      }
    } catch (err: any) {
      setActionErr(err?.message || "Lỗi khi hủy đơn đặt bàn.");
    }
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    if (!verifyPhone.trim()) {
      setActionErr("Vui lòng nhập số điện thoại đã đăng ký để xác thực đổi lịch.");
      return;
    }
    setSubmittingAction(true);
    setActionErr("");
    setActionMsg("");
    try {
      const res = await clientApi.rescheduleBooking(rescheduleTarget.booking_code, {
        phone: verifyPhone.trim(),
        booking_date: newDate,
        time_slot: newSlot,
      });
      if (res.success && res.booking) {
        setResults((prev) =>
          prev.map((it) => (it.booking_code === rescheduleTarget.booking_code ? res.booking : it))
        );
        setActionMsg(res.message || "Đổi lịch đặt bàn thành công!");
        setRescheduleTarget(null);
        setVerifyPhone("");
      } else {
        setActionErr(res.message || "Không thể đổi lịch trong khung giờ đã chọn.");
      }
    } catch (err: any) {
      setActionErr(err?.message || "Lỗi khi đổi lịch đặt bàn.");
    } finally {
      setSubmittingAction(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(results.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedResults = useMemo(
    () => results.slice((safePage - 1) * pageSize, safePage * pageSize),
    [results, safePage, pageSize]
  );

  return (
    <>
      <section className="wf-hero">
        <div className="wf-container">
          <div className="wf-hero-inner">
            <div className="wf-hero-text">
              <div className="wf-hero-badge">Cổng Tra Cứu Khách Hàng</div>
              <h1>Tra cứu lịch đặt bàn</h1>
              <p>Nhập mã đặt bàn (ANNAM-...) hoặc số điện thoại để kiểm tra trạng thái bàn, món ăn đặt trước và biên lai cọc VietQR.</p>
              <div className="wf-hero-features">
                <span className="wf-hero-tag">Tra cứu tức thì</span>
                <span className="wf-hero-tag">Check-in mã đặt bàn</span>
                <span className="wf-hero-tag">Hỗ trợ 24/7</span>
              </div>
            </div>
            <div className="wf-hero-card">
              <img src="/menu/36_Tôm Sú Hấp.png" alt="Tra cứu đặt bàn An Nam" />
              <div className="wf-hero-card-caption">Check-in Nhanh Tại Quầy</div>
            </div>
          </div>
        </div>
      </section>

      <div className="wf-container" style={{ padding: "40px 20px" }}>
        {/* Search Bar Card */}
        <div className="wf-card" style={{ maxWidth: "800px", margin: "0 auto 36px", padding: "30px" }}>
          <h2 style={{ fontSize: "22px", fontWeight: 800, marginBottom: "18px", color: "#3B1A14" }}>
            Nhập thông tin tra cứu
          </h2>
          <form onSubmit={handleSearch} style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập mã đặt bàn hoặc số điện thoại..."
              style={{
                flex: 1,
                minWidth: "280px",
                padding: "15px 20px",
                borderRadius: "14px",
                border: "1.5px solid #ebe5df",
                fontSize: "16.5px",
                background: "#fff",
              }}
            />
            <button
              type="submit"
              className="wf-btn-primary"
              style={{ width: "auto", padding: "15px 32px", borderRadius: "14px", fontSize: "16.5px" }}
              disabled={loading}
            >
              <Search size={17} />
              <span>{loading ? "Đang tra cứu..." : "Tìm Kiếm"}</span>
            </button>
          </form>
          <div style={{ marginTop: "14px", fontSize: "15.5px", color: "#554D48" }}>
            Gợi ý: Nhập mã đặt bàn (VD: <code style={{ background: "#F8F6F3", padding: "3px 8px", borderRadius: "6px", color: "#9E3B28", fontWeight: 700 }}>AN...</code>) hoặc số điện thoại đã đăng ký để tra cứu dữ liệu thực tế.
          </div>
          {actionMsg && (
            <div style={{ marginTop: "14px", padding: "12px 16px", borderRadius: "10px", background: "#EAF5EC", color: "#228B45", fontWeight: 700 }}>
              {actionMsg}
            </div>
          )}
          {actionErr && (
            <div style={{ marginTop: "14px", padding: "12px 16px", borderRadius: "10px", background: "#FDECEC", color: "#C62828", fontWeight: 700 }}>
              {actionErr}
            </div>
          )}
        </div>

        {/* Results */}
        {searched && (
          <div style={{ maxWidth: "900px", margin: "0 auto" }}>
            {results.length === 0 ? (
              <div className="wf-card" style={{ textAlign: "center", padding: "48px 24px" }}>
                <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "1.6px", color: "#9E3B28", marginBottom: "10px", textTransform: "uppercase" }}>Không tìm thấy kết quả</div>
                <h3 style={{ fontSize: "22px", color: "#3B1A14", marginBottom: "10px" }}>Không tìm thấy đơn đặt bàn phù hợp</h3>
                <p style={{ color: "#554D48", fontSize: "16px", maxWidth: "520px", margin: "0 auto 24px", lineHeight: 1.6 }}>
                  Quý khách vui lòng kiểm tra lại mã đơn hoặc số điện thoại đã đăng ký, hoặc liên hệ trực tiếp hotline nhà hàng <strong>078 866 1233</strong> để được hỗ trợ.
                </p>
                <button type="button" className="wf-btn-primary" onClick={onBook} style={{ width: "auto", display: "inline-block", padding: "14px 32px", fontSize: "16.5px" }}>
                  <span>Đặt bàn mới ngay</span>
                  <ArrowRight size={17} />
                </button>
              </div>
            ) : (
              <>
                {pagedResults.map((b, idx) => (
                <div key={b.booking_code || idx} className="wf-card" style={{ marginBottom: "28px", border: "2px solid #9E3B28", padding: "28px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1.5px solid #ebe5df", paddingBottom: "16px", marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                      <span style={{ fontSize: "13.5px", color: "#554D48", textTransform: "uppercase", fontWeight: 700 }}>Mã phiếu đặt bàn</span>
                      <h3 style={{ fontSize: "26px", color: "#9E3B28", fontWeight: 900, margin: "4px 0 0 0" }}>{b.booking_code}</h3>
                    </div>
                    <span style={{ padding: "8px 18px", borderRadius: "9999px", background: b.payment_status === "PAID" ? "#EAF5EC" : "#FFF7ED", color: b.payment_status === "PAID" ? "#228B45" : "#C87A14", fontWeight: 800, fontSize: "15.5px" }}>
                      {b.payment_status === "PAID" ? "ĐÃ THANH TOÁN CỌC (XÁC NHẬN)" : "ĐANG GIỮ CHỖ 15 PHÚT"}
                    </span>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: "18px", marginBottom: "24px" }}>
                    <div>
                      <span style={{ color: "#554D48", fontSize: "15.5px", display: "block", marginBottom: "3px" }}>Khách hàng:</span>
                      <div style={{ fontWeight: 800, fontSize: "17px", color: "#2A2421" }}>{b.customer_name}</div>
                      <div style={{ color: "#554D48", fontSize: "15px" }}>{b.customer_phone}</div>
                    </div>
                    <div>
                      <span style={{ color: "#554D48", fontSize: "15.5px", display: "block", marginBottom: "3px" }}>Thời gian dùng bữa:</span>
                      <div style={{ fontWeight: 800, fontSize: "17px", color: "#2A2421" }}>{b.booking_date}</div>
                      <div style={{ color: "#9E3B28", fontWeight: 800, fontSize: "16px" }}>{b.time_slot}</div>
                    </div>
                    <div>
                      <span style={{ color: "#554D48", fontSize: "15.5px", display: "block", marginBottom: "3px" }}>Vị trí & Số lượng:</span>
                      <div style={{ fontWeight: 800, fontSize: "17px", color: "#228B45" }}>Bàn {b.table_number || "Đã phân bổ"} ({b.area || "Sảnh chính"})</div>
                      <div style={{ color: "#554D48", fontSize: "15px" }}>{b.party_size || 4} khách</div>
                    </div>
                    <div>
                      <span style={{ color: "#554D48", fontSize: "15.5px", display: "block", marginBottom: "3px" }}>Tiền cọc:</span>
                      <div style={{ fontWeight: 900, fontSize: "19px", color: "#9E3B28" }}>{money(b.deposit_amount || 100000)}</div>
                      <div style={{ color: b.payment_status === "PAID" ? "#228B45" : "#C87A14", fontSize: "14px", fontWeight: 700 }}>
                        {b.payment_status === "PAID" ? "VietQR Đã Xác Thực" : "Chờ thanh toán cọc"}
                      </div>
                    </div>
                  </div>

                  {b.items && b.items.length > 0 && (
                    <div style={{ background: "#F8F6F3", borderRadius: "14px", padding: "18px", marginBottom: "22px" }}>
                      <strong style={{ fontSize: "16px", color: "#3B1A14", display: "block", marginBottom: "10px" }}>
                        Món ăn đặt trước ({b.items.length} món):
                      </strong>
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {b.items.map((it: any, i: number) => (
                          <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: "15.5px" }}>
                            <span>{it.quantity}x {it.name || it.menu_item_name}</span>
                            <span style={{ fontWeight: 700 }}>{money((it.unit_price || it.price || 50000) * it.quantity)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1.5px solid #ebe5df", paddingTop: "18px", flexWrap: "wrap", gap: "12px" }}>
                    <span style={{ fontSize: "15.5px", color: "#554D48" }}>
                      Quý khách vui lòng xuất trình mã đơn này tại quầy tiếp tân khi đến nhà hàng.
                    </span>
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                      {b.booking_status === "HOLDING" && b.payment_status !== "PAID" && (
                        <button
                          type="button"
                          onClick={() => navigate(`/booking/payment?code=${encodeURIComponent(b.booking_code)}`)}
                          style={{ padding: "10px 18px", borderRadius: "10px", background: "#9E3B28", color: "#fff", border: "none", fontWeight: 700, fontSize: "14.5px", cursor: "pointer" }}
                        >
                          Thanh toán cọc ngay
                        </button>
                      )}
                      {(b.booking_status === "HOLDING" || b.booking_status === "CONFIRMED") && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleTarget(b);
                              setNewDate(b.booking_date || today);
                              setNewSlot(b.time_slot || times[0]);
                              setVerifyPhone("");
                            }}
                            style={{ padding: "10px 18px", borderRadius: "10px", background: "#fff", color: "#3B1A14", border: "1.5px solid #3B1A14", fontWeight: 700, fontSize: "14.5px", cursor: "pointer" }}
                          >
                            Đổi lịch
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelBooking(b)}
                            style={{ padding: "10px 18px", borderRadius: "10px", background: "#FDECEC", color: "#C62828", border: "1px solid #FCA5A5", fontWeight: 700, fontSize: "14.5px", cursor: "pointer" }}
                          >
                            Hủy đặt bàn
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => window.print()}
                        style={{ padding: "10px 18px", borderRadius: "10px", background: "#3B1A14", color: "#fff", border: "none", fontWeight: 700, fontSize: "14.5px", cursor: "pointer" }}
                      >
                        In Phiếu
                      </button>
                    </div>
                  </div>
                </div>
                ))}
                <div className="wf-card" style={{ padding: "14px 20px" }}>
                  <PaginationBar
                    currentPage={safePage}
                    totalPages={totalPages}
                    totalItems={results.length}
                    pagedCount={pagedResults.length}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                    itemLabel="đơn đặt bàn"
                    pageSizeOptions={[5, 10, 15]}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {rescheduleTarget && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "grid", placeItems: "center", zIndex: 1000, padding: "16px" }}>
            <div className="wf-card" style={{ maxWidth: "460px", width: "100%", padding: "28px" }}>
              <h3 style={{ fontSize: "20px", fontWeight: 800, color: "#3B1A14", marginBottom: "14px" }}>
                Đổi lịch đặt bàn #{rescheduleTarget.booking_code}
              </h3>
              <form onSubmit={handleRescheduleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <label style={{ fontSize: "14.5px", fontWeight: 700, display: "block", marginBottom: "6px" }}>
                    SĐT xác thực <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={verifyPhone}
                    onChange={(e) => setVerifyPhone(e.target.value)}
                    placeholder="Nhập SĐT đã dùng khi đặt bàn"
                    style={{ width: "100%", padding: "11px 14px", borderRadius: "10px", border: "1.5px solid #ebe5df" }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: "14.5px", fontWeight: 700, display: "block", marginBottom: "6px" }}>
                    Ngày mới <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={today}
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
                    style={{ width: "100%", padding: "11px 14px", borderRadius: "10px", border: "1.5px solid #ebe5df" }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: "14.5px", fontWeight: 700, display: "block", marginBottom: "6px" }}>
                    Khung giờ mới <span style={{ color: "#9E3B28" }}>*</span>
                  </label>
                  <select
                    value={newSlot}
                    onChange={(e) => setNewSlot(e.target.value)}
                    style={{ width: "100%", padding: "11px 14px", borderRadius: "10px", border: "1.5px solid #ebe5df", background: "#fff" }}
                  >
                    {times.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "6px" }}>
                  <button type="button" onClick={() => setRescheduleTarget(null)} style={{ padding: "10px 18px", borderRadius: "10px", border: "1px solid #ebe5df", background: "#fff", cursor: "pointer" }}>
                    Đóng
                  </button>
                  <button type="submit" disabled={submittingAction} style={{ padding: "10px 20px", borderRadius: "10px", border: "none", background: "#3B1A14", color: "#fff", fontWeight: 700, cursor: "pointer" }}>
                    {submittingAction ? "Đang lưu..." : "Xác nhận đổi lịch"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
