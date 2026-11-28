import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { clientApi } from "@/services/api";
import { Stepper } from "@/components/common";
import type { Cart, ClientMenuItem, ReservationData } from "@/types";
import { calculateDepositBreakdown, money, today } from "./clientData";

export function ResultPage({
  data,
  cart,
  dishes,
  reference,
  restart,
}: {
  data: ReservationData;
  cart: Cart;
  dishes: ClientMenuItem[];
  reference: string;
  restart: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const urlCode = new URLSearchParams(location.search).get("code") || "";
  const pathMatch = location.pathname.match(/\/booking\/confirmed\/([A-Za-z0-9]+)/i);
  const activeCode = (urlCode || (pathMatch ? pathMatch[1] : "") || reference || "").trim().toUpperCase();

  const [guardState, setGuardState] = useState<"checking" | "verified">("checking");
  const [verifiedBooking, setVerifiedBooking] = useState<any>(null);

  useEffect(() => {
    let mounted = true;
    const verifyUrlAccess = async () => {
      if (!activeCode) {
        navigate("/booking", { replace: true });
        return;
      }
      try {
        const res = await clientApi.getBookingStatus(activeCode);
        if (!mounted) return;
        const paidConfirmed =
          Boolean(res.is_paid) ||
          (res.payment_status === "PAID" &&
            ["CONFIRMED", "OCCUPIED", "COMPLETED"].includes(res.booking_status));
        if (res.success && paidConfirmed) {
          setVerifiedBooking(res.booking || null);
          setGuardState("verified");
          return;
        }
        if (res.booking_status === "HOLDING" && !res.is_expired) {
          navigate(`/booking/payment?code=${encodeURIComponent(activeCode)}`, { replace: true });
        } else {
          navigate("/booking", { replace: true });
        }
      } catch {
        if (mounted) navigate("/booking", { replace: true });
      }
    };
    verifyUrlAccess();
    return () => {
      mounted = false;
    };
  }, [activeCode, navigate]);

  if (guardState === "checking") {
    return (
      <div className="wf-container" style={{ padding: "80px 20px", textAlign: "center" }}>
        <div className="wf-card" style={{ maxWidth: "560px", margin: "0 auto", padding: "40px" }}>
          <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "1.6px", color: "#9E3B28", marginBottom: "12px", textTransform: "uppercase" }}>Chưa xác thực thanh toán</div>
          <h2 style={{ color: "#3B1A14", fontSize: "22px", fontWeight: 800, marginBottom: "8px" }}>
            Đang xác thực giao dịch đặt cọc...
          </h2>
          <p style={{ color: "#554D48", fontSize: "15.5px", margin: 0 }}>
            Hệ thống đang kiểm tra trạng thái thanh toán thực tế từ cơ sở dữ liệu nhà hàng.
          </p>
        </div>
      </div>
    );
  }

  const displayItems = verifiedBooking?.items?.length
    ? verifiedBooking.items.map((i: any) => ({
        name: i.menu_item_name || i.name,
        quantity: i.quantity,
      }))
    : dishes.filter((d) => cart[d.id]).map((d) => ({ name: d.name, quantity: cart[d.id] }));

  const fallbackTotal = dishes
    .filter((d) => cart[d.id])
    .reduce((sum, d) => sum + d.price * cart[d.id], 0);
  const depositAmount =
    verifiedBooking?.deposit_amount ??
    calculateDepositBreakdown(fallbackTotal).totalDeposit;

  return (
    <>
      <div className="wf-container" style={{ padding: "40px 20px" }}>
        <Stepper page={5} onNavigate={() => {}} />

        {/* Success Icon & Heading (Wireframe 3.3.5) */}
        <div style={{ textAlign: "center", marginBottom: "36px" }}>
          <div
            style={{
              width: "80px",
              height: "80px",
              borderRadius: "50%",
              background: "#EAF5EC",
              color: "#228B45",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "36px",
              fontWeight: 900,
              margin: "0 auto",
            }}
          >
            HOÀN TẤT
          </div>
          <h1 style={{ fontSize: "36px", fontWeight: 900, color: "#2A2421", marginTop: "20px", marginBottom: "10px" }}>
            Đặt bàn thành công!
          </h1>
          <p style={{ color: "#554D48", fontSize: "17px", margin: 0, lineHeight: 1.7 }}>
            Tiền cọc của quý khách đã được đối soát thành công. Cơm Niêu An Nam đã khóa giữ bàn và gửi email xác nhận.
          </p>
        </div>

        {/* 3-Segment Card (Wireframe 3.3.5) */}
        <div className="wf-card" style={{ maxWidth: "920px", margin: "0 auto 40px", padding: "32px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "28px", alignItems: "center" }}>
            {/* Segment 1: Image */}
            <div style={{ textAlign: "center" }}>
              <img
                src="/assets/image/logo.jpg"
                alt="Cơm Niêu An Nam"
                style={{ width: "100%", height: "150px", objectFit: "cover", borderRadius: "14px", border: "1.5px solid #ebe5df" }}
              />
              <span style={{ fontSize: "16px", color: "#9E3B28", fontWeight: 800, display: "block", marginTop: "8px" }}>
                #{verifiedBooking?.booking_code || activeCode}
              </span>
            </div>

            {/* Segment 2: Details */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", fontSize: "16px" }}>
              <strong style={{ fontSize: "22px", color: "#2A2421" }}>
                {verifiedBooking?.customer_name || data.name || "Khách hàng"}
              </strong>
              <div style={{ color: "#554D48", fontSize: "16px" }}>
                Bàn {verifiedBooking?.table_number || data.tableId || "Đã xác nhận"} ·{" "}
                {verifiedBooking?.customer_phone || data.phone}
              </div>
              <div style={{ display: "flex", gap: "20px", marginTop: "6px", fontSize: "16px", color: "#554D48" }}>
                <span>Ngày: {verifiedBooking?.booking_date || data.date || today}</span>
                <span>Số khách: {verifiedBooking?.party_size || data.guests} khách</span>
              </div>
              {displayItems.length > 0 && (
                <div style={{ fontSize: "15px", color: "#554D48", marginTop: "8px", borderTop: "1.5px solid #ebe5df", paddingTop: "8px", lineHeight: 1.6 }}>
                  <strong>Món đặt trước:</strong>{" "}
                  {displayItems.map((i: any) => `${i.quantity}x ${i.name}`).join(", ")}
                </div>
              )}
            </div>

            {/* Segment 3: Clock & Time (Separated by line) */}
            <div style={{ borderLeft: "1.5px solid #ebe5df", paddingLeft: "28px", display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                <span style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "1.2px", color: "#786F6A", textTransform: "uppercase" }}>Khung giờ</span>
                <div>
                  <span style={{ fontSize: "13px", color: "#554D48", textTransform: "uppercase", fontWeight: 800 }}>Khung giờ</span>
                  <div style={{ fontSize: "18px", fontWeight: 800, color: "#9E3B28" }}>
                    {verifiedBooking?.time_slot || data.time || "12:00-14:00"}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: "16px" }}>
                <span style={{ color: "#554D48" }}>Đã xác nhận cọc: </span>
                <strong style={{ color: "#228b45", fontSize: "19px" }}>{money(depositAmount)}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* 2 Centered Buttons (Wireframe 3.3.5) */}
        <div style={{ display: "flex", justifyContent: "center", gap: "20px" }}>
          <button
            type="button"
            onClick={restart}
            style={{
              padding: "15px 36px",
              borderRadius: "14px",
              background: "#3B1A14",
              color: "#fff",
              fontWeight: 800,
              fontSize: "17px",
              border: "none",
              cursor: "pointer",
              boxShadow: "0 4px 12px rgba(59,26,20,0.25)",
            }}
          >
            Quay về trang chủ
          </button>

          <button
            type="button"
            onClick={() => navigate("/lookup")}
            style={{
              padding: "15px 36px",
              borderRadius: "14px",
              background: "#fff",
              color: "#2A2421",
              fontWeight: 800,
              fontSize: "17px",
              border: "2px solid #3B1A14",
              cursor: "pointer",
            }}
          >
            Xem lịch đặt bàn
          </button>
        </div>
      </div>
    </>
  );
}

// =========================================================================
// CUỐN THỰC ĐƠN LẬT TRANG (FLIPBOOK MENU - AUTHENTIC 3D REALISTIC EXPERIENCE)
// =========================================================================
