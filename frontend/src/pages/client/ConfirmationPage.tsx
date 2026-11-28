import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { clientApi } from "@/services/api";
import { HeroBanner, Stepper } from "@/components/common";
import type { Cart, ClientMenuItem, ClientStepPage, ReservationData } from "@/types";
import { calculateDepositBreakdown, money, today } from "./clientData";

export function ConfirmationPage({
  data,
  cart,
  dishes,
  go,
  setReference,
  setPaymentMeta,
}: {
  data: ReservationData;
  cart: Cart;
  dishes: ClientMenuItem[];
  go: (p: ClientStepPage, bookingCodeOverride?: string) => void;
  setReference?: (ref: string) => void;
  setPaymentMeta?: (payment: any) => void;
}) {
  const [agreed, setAgreed] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const items = dishes.filter((d) => cart[d.id]);
  const totalAmount = items.reduce((sum, d) => sum + d.price * cart[d.id], 0);
  const {
    baseTableDeposit,
    menuDepositAmount,
    totalDeposit: depositAmount,
  } = calculateDepositBreakdown(totalAmount);

  const handleConfirmAndPay = async () => {
    setSubmitError("");
    if (!agreed) {
      alert("Quý khách vui lòng đồng ý với điều khoản đặt bàn và chính sách thanh toán!");
      return;
    }
    if (!data.tableNumericId || !data.name.trim() || !data.phone.trim() || !data.email.trim()) {
      setSubmitError("Thông tin đặt bàn hoặc bàn đã chọn không hợp lệ. Vui lòng quay lại Bước 1 để hoàn thiện!");
      return;
    }

    setSubmitting(true);
    try {
      const resJson = await clientApi.createBookingHold({
        customer_name: data.name.trim(),
        customer_phone: data.phone.trim(),
        customer_email: data.email.trim(),
        table_id: data.tableNumericId,
        booking_date: data.date || today,
        time_slot: data.time || "12:00-14:00",
        party_size: data.guests || 2,
        notes: data.note.trim() || null,
        items: items.map((d) => ({ menu_item_id: d.id, quantity: cart[d.id] })),
      });
      if (!resJson.success || !resJson.booking?.booking_code) {
        setSubmitError(resJson.message || "Không thể khóa giữ bàn lúc này. Vui lòng thử lại!");
        return;
      }
      const code = resJson.booking.booking_code;
      setReference?.(code);
      setPaymentMeta?.(resJson.payment || null);
      go(4, code);
    } catch (e: any) {
      setSubmitError(e?.message || "Lỗi kết nối máy chủ khi tạo giữ bàn. Vui lòng thử lại!");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="wf-hero">
        <div className="wf-container">
          <div className="wf-hero-inner">
            <div className="wf-hero-text">
              <div className="wf-hero-badge">Kiểm Tra Thông Tin</div>
              <h1>Xác nhận đặt bàn</h1>
              <p>Kiểm tra lại thông tin khách hàng và danh sách món ăn trước khi hệ thống khóa giữ bàn 15 phút.</p>
              <div className="wf-hero-features">
                <span className="wf-hero-tag">Khóa giữ bàn 15 phút</span>
                <span className="wf-hero-tag">Cọc 100k + 20% món</span>
                <span className="wf-hero-tag">VietQR tự động</span>
              </div>
            </div>
            <div className="wf-hero-card">
              <img src="/menu/18_Sườn Non Kho Tộ.png" alt="Món ăn An Nam Quán" />
              <div className="wf-hero-card-caption">Sườn Non Kho Tộ Niêu Đất</div>
            </div>
          </div>
        </div>
      </section>

      <div className="wf-container">
        <Stepper page={3} onNavigate={(p) => go(p)} />

        <div className="wf-two-col">
          {/* LEFT COLUMN (65%): 3 Cards (Khách hàng, Đặt món, Tiền cọc) */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {/* Card 1: Thông tin khách hàng (Wireframe 3.3.3) */}
            <div className="wf-card">
              <div className="wf-card-header">
                <h3>Thông tin khách hàng</h3>
                <button
                  type="button"
                  onClick={() => go(1)}
                  style={{ border: "none", background: "none", color: "#9E3B28", fontSize: "16px", cursor: "pointer", fontWeight: 800 }}
                >
                  Thay đổi
                </button>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "20px", fontSize: "16.5px" }}>
                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15px", fontWeight: 600, marginBottom: "4px" }}>Thời gian:</span>
                  <strong style={{ color: "#2A2421", fontSize: "17.5px" }}>{data.date || today}</strong>
                  <div style={{ color: "#9E3B28", fontWeight: 800, fontSize: "17px", marginTop: "2px" }}>{data.time || "12:00-14:00"}</div>
                </div>

                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15px", fontWeight: 600, marginBottom: "4px" }}>Vị trí & Số khách:</span>
                  <strong style={{ color: "#2A2421", fontSize: "17.5px" }}>{data.tableId ? `Bàn ${data.tableId}` : "Bàn chưa chọn"}</strong>
                  <div style={{ color: "#554D48", fontSize: "16px", marginTop: "2px" }}>{data.guests} người ({data.area || "Sảnh"})</div>
                </div>

                <div>
                  <span style={{ color: "#554D48", display: "block", fontSize: "15px", fontWeight: 600, marginBottom: "4px" }}>Người liên hệ:</span>
                  <strong style={{ color: "#2A2421", fontSize: "17.5px" }}>{data.name || "Chưa nhập"}</strong>
                  <div style={{ color: "#554D48", fontSize: "16px", marginTop: "2px" }}>{data.phone}</div>
                </div>
              </div>
            </div>

            {/* Card 2: Thông tin đặt món (Wireframe 3.3.3) */}
            <div className="wf-card">
              <div className="wf-card-header">
                <h3>Thông tin đặt món</h3>
              </div>

              {items.length === 0 ? (
                <p style={{ color: "#786F6A", fontSize: "16px", fontStyle: "italic", margin: "14px 0" }}>
                  Quý khách chưa đặt món trước. Tiền cọc giữ bàn tiêu chuẩn: 100.000 đ.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  {items.map((it) => (
                    <div key={it.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: "14px", borderBottom: "1.5px solid #ebe5df" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                        <img src={it.image} alt={it.name} style={{ width: "56px", height: "56px", borderRadius: "12px", objectFit: "cover" }} />
                        <div>
                          <strong style={{ fontSize: "17px", color: "#2A2421", display: "block" }}>{it.name}</strong>
                          <span style={{ fontSize: "15px", color: "#554D48", fontWeight: 600 }}>{money(it.price)}</span>
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <span style={{ fontSize: "16.5px", fontWeight: 800, color: "#2A2421" }}>x{cart[it.id]}</span>
                        <div style={{ fontSize: "15.5px", color: "#554D48", fontWeight: 700 }}>{money(it.price * cart[it.id])}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Card 3: Tổng tiền cọc (Wireframe 3.3.3) */}
            <div className="wf-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "22px 28px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                <span style={{ fontSize: "12px", fontWeight: 800, color: "#9E3B28", letterSpacing: "1px", textTransform: "uppercase", padding: "6px 10px", background: "#FDF6E7", borderRadius: "6px", border: "1px solid #e6d3a7" }}>ĐẶT CỌC</span>
                <div>
                  <span style={{ fontSize: "18px", fontWeight: 800, color: "#2A2421", display: "block" }}>
                    Tổng tiền cọc (Cọc bàn + 20% món)
                  </span>
                  <span style={{ fontSize: "14px", color: "#554D48" }}>
                    {money(baseTableDeposit)} giữ bàn + {money(menuDepositAmount)} tiền món
                  </span>
                </div>
              </div>
              <strong style={{ fontSize: "26px", fontWeight: 900, color: "#2A2421" }}>{money(depositAmount)}</strong>
            </div>
          </div>

          {/* RIGHT COLUMN (35%): Card Tóm tắt đơn đặt bàn (Wireframe 3.3.3) */}
          <aside className="wf-card">
            <div className="wf-dark-header">
              <h3>Tóm tắt đơn đặt bàn</h3>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "14px", fontSize: "16.5px", paddingBottom: "20px", borderBottom: "1.5px solid #ebe5df" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#554D48" }}>Tổng tiền món ăn:</span>
                <strong style={{ color: "#2A2421", fontSize: "17.5px" }}>{money(totalAmount)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#554D48" }}>Cọc giữ bàn cố định:</span>
                <strong style={{ color: "#2A2421", fontSize: "16.5px" }}>{money(baseTableDeposit)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#554D48" }}>Cọc món đặt trước (20%):</span>
                <strong style={{ color: "#2A2421", fontSize: "16.5px" }}>{money(menuDepositAmount)}</strong>
              </div>
            </div>

            <div className="wf-highlight-box" style={{ padding: "18px 20px" }}>
              <span style={{ fontSize: "16px", fontWeight: 700, color: "#2A2421" }}>Tiền cọc cần thanh toán</span>
              <strong style={{ fontSize: "24px", fontWeight: 900, color: "#9E3B28" }}>{money(depositAmount)}</strong>
            </div>

            <label style={{ display: "flex", alignItems: "flex-start", gap: "12px", fontSize: "15.5px", color: "#2A2421", margin: "20px 0", cursor: "pointer", lineHeight: 1.5 }}>
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ marginTop: "4px", width: "18px", height: "18px" }} />
              <span>Tôi đồng ý với điều khoản đặt bàn và chính sách thanh toán của Cơm Niêu An Nam</span>
            </label>

            {submitError && (
              <div style={{ background: "#FDECEC", border: "1px solid #C62828", color: "#B71C1C", padding: "12px 14px", borderRadius: "10px", fontSize: "14.5px", fontWeight: 600, marginBottom: "14px" }}>
                Lưu ý: {submitError}
              </div>
            )}

            <button type="button" className="wf-btn-primary" onClick={handleConfirmAndPay} disabled={submitting}>
              <span>{submitting ? "Đang khóa giữ bàn..." : "Tiếp tục thanh toán"}</span>
              {!submitting && <ArrowRight size={18} />}
            </button>

            <button type="button" className="wf-btn-secondary" style={{ marginTop: "14px" }} onClick={() => go(2)}>
              <ArrowLeft size={16} />
              <span>Quay lại chọn món</span>
            </button>
          </aside>
        </div>
      </div>
    </>
  );
}

// =========================================================================
// STEP 4: THANH TOÁN TIỀN ĐẶT CỌC (Wireframe 3.3.4)
// =========================================================================
