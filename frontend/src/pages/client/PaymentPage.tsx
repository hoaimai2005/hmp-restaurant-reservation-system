import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { clientApi } from "@/services/api";
import { Stepper } from "@/components/common";
import type { Cart, ClientMenuItem, ClientStepPage, ReservationData } from "@/types";
import { calculateDepositBreakdown, money } from "./clientData";

function formatCountdown(totalSeconds: number) {
  const s = Math.max(0, totalSeconds);
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for non-HTTPS or restricted contexts
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function isBookingPaymentConfirmed(res: any): boolean {
  if (!res) return false;
  if (res.paid === true || res.is_paid === true) return true;
  return (
    res.payment_status === "PAID" &&
    ["CONFIRMED", "OCCUPIED", "COMPLETED"].includes(res.booking_status)
  );
}

export function PaymentPage({
  data,
  cart,
  dishes,
  reference,
  paymentMeta,
  go,
  succeed,
}: {
  data: ReservationData;
  cart: Cart;
  dishes: ClientMenuItem[];
  reference: string;
  paymentMeta?: any;
  go: (p: ClientStepPage, bookingCodeOverride?: string) => void;
  succeed: (code: string) => void;
}) {
  const location = useLocation();
  const queryCode = new URLSearchParams(location.search).get("code") || "";
  const pathMatch = location.pathname.match(/\/booking\/payment\/([A-Za-z0-9]+)/i);
  const activeCode = (queryCode || (pathMatch ? pathMatch[1] : "") || reference || "").trim().toUpperCase();

  const [agreed, setAgreed] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    paymentMeta?.expires_in_seconds ?? 900
  );
  const [isExpired, setIsExpired] = useState(false);
  const [liveBooking, setLiveBooking] = useState<any>(null);
  const [qrSrc, setQrSrc] = useState<string>(
    paymentMeta?.vietqr_url || "/QR.jpg"
  );

  const succeedRef = useRef(succeed);
  succeedRef.current = succeed;
  const redirectedRef = useRef(false);

  const items = dishes.filter((d) => cart[d.id]);
  const fallbackMenuTotal = items.reduce((sum, d) => sum + d.price * cart[d.id], 0);
  const fallbackBreakdown = calculateDepositBreakdown(fallbackMenuTotal);
  const baseTableDeposit =
    liveBooking?.base_table_deposit ??
    paymentMeta?.base_table_deposit ??
    fallbackBreakdown.baseTableDeposit;
  const menuDepositAmount =
    liveBooking?.menu_deposit_amount ??
    paymentMeta?.menu_deposit_amount ??
    fallbackBreakdown.menuDepositAmount;
  const depositAmount =
    liveBooking?.deposit_amount ??
    paymentMeta?.amount ??
    fallbackBreakdown.totalDeposit;

  const bankCode = paymentMeta?.bank_code || (paymentMeta?.bank_id ? String(paymentMeta.bank_id).toUpperCase() : "ACB");
  const bankName = paymentMeta?.bank_name || "ACB (Ngân hàng TMCP Á Châu)";
  const accountNo = paymentMeta?.account_no || "Đang cấu hình";
  const accountName = paymentMeta?.account_name || "Cơm Niêu An Nam";
  const transferContent = paymentMeta?.content || (activeCode ? `ANNAM_${activeCode}` : "---");

  useEffect(() => {
    redirectedRef.current = false;
    setPaymentConfirmed(false);
  }, [activeCode]);

  useEffect(() => {
    if (paymentMeta?.vietqr_url) {
      setQrSrc(paymentMeta.vietqr_url);
    } else if (activeCode) {
      setQrSrc(
        `https://qr.sepay.vn/img?acc=${encodeURIComponent(accountNo)}&bank=${encodeURIComponent(
          bankCode
        )}&amount=${Math.round(depositAmount)}&des=${encodeURIComponent(transferContent)}`
      );
    }
  }, [paymentMeta?.vietqr_url, activeCode, depositAmount, bankCode, accountNo, transferContent]);

  // 1-second countdown ticker
  useEffect(() => {
    if (isExpired || paymentConfirmed) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isExpired, paymentConfirmed]);

  // Poll backend booking status every 3s until webhook/bank verifies receipt
  useEffect(() => {
    if (!activeCode) return;
    let active = true;
    const triggerSuccess = () => {
      if (redirectedRef.current) return;
      redirectedRef.current = true;
      setPaymentConfirmed(true);
      succeedRef.current(activeCode);
    };

    const poll = async () => {
      try {
        const res = await clientApi.getBookingStatus(activeCode);
        if (!active || !res.success) return;
        if (res.booking) setLiveBooking(res.booking);
        if (typeof res.remaining_seconds === "number") {
          setRemainingSeconds(res.remaining_seconds);
        }
        if (isBookingPaymentConfirmed(res)) {
          setIsExpired(false);
          triggerSuccess();
          return;
        }
        if (res.is_expired) {
          setIsExpired(true);
        }
      } catch {
        // ignore transient polling failure
      }
    };
    poll();
    const interval = window.setInterval(poll, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [activeCode]);

  const handleCopyField = async (key: string, value: string) => {
    const ok = await copyTextSafe(value);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    }
  };

  const handleCheckPayment = async () => {
    if (!agreed) {
      alert("Quý khách vui lòng đồng ý với điều khoản đặt bàn trước khi kiểm tra!");
      return;
    }
    if (!activeCode) {
      setVerifyNotice("Không tìm thấy mã đơn đặt bàn. Vui lòng tạo lại đơn từ Bước 1.");
      return;
    }
    setVerifying(true);
    setVerifyNotice("");
    try {
      const res = await clientApi.verifyPayment(activeCode);
      if (isBookingPaymentConfirmed(res)) {
        setIsExpired(false);
        setPaymentConfirmed(true);
        if (!redirectedRef.current) {
          redirectedRef.current = true;
          succeedRef.current(activeCode);
        }
        return;
      }
      if (res.is_expired) {
        setIsExpired(true);
      }
      setVerifyNotice(
        res.message ||
          "Chưa ghi nhận giao dịch chuyển khoản vào tài khoản nhà hàng. Vui lòng chuyển khoản đúng nội dung để hệ thống đối soát."
      );
    } catch (e: any) {
      setVerifyNotice(e?.message || "Không thể đối soát lúc này. Vui lòng thử lại sau ít giây.");
    } finally {
      setVerifying(false);
    }
  };

  const transferRows = [
    { key: "bank", label: "Ngân hàng", value: bankName, copyValue: bankCode, mono: false },
    { key: "account_no", label: "Số tài khoản", value: accountNo, copyValue: accountNo, mono: true },
    { key: "account_name", label: "Chủ tài khoản", value: accountName, copyValue: accountName, mono: false },
    {
      key: "amount",
      label: "Tổng tiền cọc (Cọc bàn + 20% món)",
      value: money(depositAmount),
      copyValue: String(Math.round(depositAmount)),
      mono: false,
      highlightPrice: true,
    },
    {
      key: "content",
      label: "Nội dung chuyển khoản",
      value: transferContent,
      copyValue: activeCode ? transferContent : "",
      mono: true,
      highlightMemo: true,
    },
  ];

  return (
    <>
      <section className="wf-hero">
        <div className="wf-container">
          <div className="wf-hero-inner">
            <div className="wf-hero-text">
              <div className="wf-hero-badge">Thanh Toán An Toàn</div>
              <h1>Thanh toán đặt cọc VietQR</h1>
              <p>Quét mã VietQR hoặc chuyển khoản chính xác nội dung để hệ thống tự động xác nhận và khóa bàn.</p>
              <div className="wf-hero-features">
                <span className="wf-hero-tag">Giữ bàn 15 phút</span>
                <span className="wf-hero-tag">Ngân hàng {bankCode}</span>
                <span className="wf-hero-tag">SePay Tự động hoàn thành</span>
              </div>
            </div>
            <div className="wf-hero-card">
              <img src="/menu/49_Cơm Niêu Cháy.png" alt="Thanh toán VietQR An Nam" />
              <div className="wf-hero-card-caption">Quét Mã VietQR Nhận Bàn</div>
            </div>
          </div>
        </div>
      </section>

      <div className="wf-container">
        <Stepper page={4} onNavigate={(p) => go(p)} />

        <div className="wf-two-col">
          {/* LEFT COLUMN (65%): Unified VietQR + Bank Transfer Card */}
          <div className="wf-card">
            <div className="wf-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <h2>Chuyển khoản / Quét mã VietQR</h2>
              <span
                style={{
                  background: "#EAF5EC",
                  color: "#1B7A37",
                  fontSize: "13px",
                  fontWeight: 800,
                  padding: "5px 12px",
                  borderRadius: "9999px",
                  border: "1px solid #BCE3C6",
                }}
              >
                Đối soát tự động SePay 24/7
              </span>
            </div>

            <p style={{ margin: "0 0 18px", fontSize: "15px", color: "#554D48", lineHeight: 1.55 }}>
              Quý khách có thể <strong>quét trực tiếp mã QR</strong> bằng ứng dụng ngân hàng hoặc <strong>sao chép từng dòng thông tin</strong> bên cạnh để chuyển khoản nhanh 24/7 — cả hai cách đều xác nhận tự động về cùng một tài khoản {bankName}.
            </p>

            {/* Unified QR + Copyable Bank Details Box */}
            <div
              style={{
                border: "2px dashed #786F6A",
                borderRadius: "18px",
                padding: "24px",
                background: "#FAF8F5",
                marginBottom: "22px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                gap: "24px",
                alignItems: "center",
              }}
            >
              {/* Left: VietQR Scan Area */}
              <div style={{ textAlign: "center" }}>
                <img
                  src={qrSrc}
                  onError={() => setQrSrc(paymentMeta?.qr_fallback_url || "/QR.jpg")}
                  alt="Mã QR ACB Mai Ngọc Tấn Hoài"
                  style={{
                    width: "210px",
                    height: "auto",
                    maxHeight: "270px",
                    objectFit: "contain",
                    margin: "0 auto",
                    background: "#fff",
                    padding: "10px",
                    borderRadius: "14px",
                    border: "1.5px solid #ebe5df",
                    boxShadow: "0 4px 14px rgba(0,0,0,0.1)",
                  }}
                />
                <div style={{ fontSize: "13px", color: "#554D48", marginTop: "10px", fontWeight: 600 }}>
                  Mở app Ngân hàng / Ví điện tử để quét mã
                </div>
                <div style={{ fontSize: "15.5px", color: isExpired ? "#C62828" : "#9E3B28", fontWeight: 800, marginTop: "6px" }}>
                  {paymentConfirmed
                    ? "Đã thanh toán thành công"
                    : isExpired
                      ? "Phiên giữ bàn đã hết hạn"
                      : `Thời gian giữ bàn: ${formatCountdown(remainingSeconds)}`}
                </div>
              </div>

              {/* Right: Structured Text Details + Per-row Copy Buttons */}
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {transferRows.map((row) => {
                  const isCopied = copiedKey === row.key;
                  return (
                    <div
                      key={row.key}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "12px",
                        background: "#fff",
                        border: row.highlightMemo ? "1.5px solid #E2A952" : "1px solid #e7ded4",
                        borderRadius: "12px",
                        padding: "10px 14px",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <span style={{ color: "#6E6259", display: "block", fontSize: "12.5px", fontWeight: 700, textTransform: "uppercase" }}>
                          {row.label}
                        </span>
                        <strong
                          style={{
                            display: "block",
                            marginTop: "2px",
                            fontFamily: row.mono ? "monospace" : "inherit",
                            fontSize: row.highlightPrice ? "19px" : row.mono ? "16.5px" : "15px",
                            color: row.highlightMemo ? "#B45309" : row.highlightPrice ? "#9E3B28" : "#2A2421",
                            wordBreak: "break-word",
                          }}
                        >
                          {row.value}
                        </strong>
                      </div>
                      {row.copyValue && (
                        <button
                          type="button"
                          onClick={() => handleCopyField(row.key, row.copyValue)}
                          style={{
                            flexShrink: 0,
                            padding: "6px 12px",
                            borderRadius: "8px",
                            border: isCopied ? "1px solid #228B45" : "1px solid #d4c4b5",
                            background: isCopied ? "#EAF5EC" : "#FAF7F2",
                            color: isCopied ? "#1B7A37" : "#3B1A14",
                            fontSize: "12.5px",
                            fontWeight: 800,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {isCopied ? "Đã chép" : "Sao chép"}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ background: "#F8F6F3", padding: "16px 20px", borderRadius: "12px", fontSize: "15px", color: "#554D48", border: "1.5px solid #ebe5df", lineHeight: 1.6 }}>
              ℹ Vui lòng giữ nguyên <strong>Số tiền</strong> và <strong>Nội dung chuyển khoản</strong> để hệ thống tự động đối soát và chuyển sang trang Hoàn thành ngay sau khi nhận được tiền.
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "16px", color: "#2A2421", marginTop: "20px", cursor: "pointer" }}>
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ width: "18px", height: "18px" }} />
              <span>Tôi đồng ý với điều khoản đặt bàn và chính sách thanh toán</span>
            </label>
          </div>

          {/* RIGHT COLUMN (35%): Card Tóm tắt đơn đặt bàn (Wireframe 3.3.4) */}
          <aside className="wf-card">
            <div className="wf-card-header">
              <h3>Tóm tắt đơn đặt bàn</h3>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "14px", fontSize: "16px", paddingBottom: "18px", borderBottom: "1.5px solid #ebe5df" }}>
              <div>
                <strong style={{ color: "#2A2421", display: "block", fontSize: "17.5px" }}>
                  {liveBooking?.table_number
                    ? `Bàn ${liveBooking.table_number}`
                    : data.tableId
                    ? `Bàn ${data.tableId}`
                    : "Chưa chọn bàn"}
                </strong>
                <span style={{ color: "#554D48", fontSize: "15.5px" }}>
                  {liveBooking?.booking_date || data.date} · {liveBooking?.time_slot || data.time} ·{" "}
                  {liveBooking?.party_size || data.guests} khách
                </span>
              </div>
              <div style={{ color: "#554D48", fontSize: "15.5px" }}>
                Số lượng món: {liveBooking?.items?.length ?? items.length} món
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14.5px", color: "#554D48" }}>
                <span>Cọc giữ bàn cố định:</span>
                <strong>{money(baseTableDeposit)}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14.5px", color: "#554D48" }}>
                <span>Cọc món đặt trước (20%):</span>
                <strong>{money(menuDepositAmount)}</strong>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 0" }}>
              <span style={{ fontSize: "16px", color: "#554D48", fontWeight: 700 }}>Tiền cọc cần thanh toán</span>
              <strong style={{ fontSize: "24px", color: "#2A2421", fontWeight: 900 }}>{money(depositAmount)}</strong>
            </div>

            {paymentConfirmed && (
              <div style={{ background: "#EAF5EC", border: "1px solid #228B45", color: "#1B7A37", padding: "12px 14px", borderRadius: "10px", fontSize: "14.5px", fontWeight: 700, marginBottom: "14px" }}>
                Đã ghi nhận thanh toán thành công! Đang chuyển sang trang Hoàn thành...
              </div>
            )}

            {verifyNotice && (
              <div style={{ background: "#FFF8E1", border: "1px solid #F59E0B", color: "#92400E", padding: "12px 14px", borderRadius: "10px", fontSize: "14px", marginBottom: "14px", lineHeight: 1.5 }}>
                {verifyNotice}
              </div>
            )}

            {isExpired ? (
              <button type="button" className="wf-btn-primary" onClick={() => go(1)}>
                <ArrowLeft size={16} />
                <span>Phiên giữ bàn hết hạn · Đặt lại bàn mới</span>
              </button>
            ) : (
              <button type="button" className="wf-btn-primary" onClick={handleCheckPayment} disabled={verifying || paymentConfirmed || !activeCode}>
                <span>
                  {paymentConfirmed
                    ? "Đang chuyển sang trang Hoàn thành..."
                    : verifying
                      ? "Đang đối soát ngân hàng..."
                      : "Tôi đã chuyển khoản · Kiểm tra ngay"}
                </span>
                {!paymentConfirmed && !verifying && <ArrowRight size={17} />}
              </button>
            )}

            <p style={{ fontSize: "13.5px", color: "#786F6A", marginTop: "12px", textAlign: "center", lineHeight: 1.5 }}>
              Hệ thống tự động kiểm tra giao dịch mỗi 3 giây và tự chuyển sang trang Hoàn thành ngay khi tài khoản {bankCode} báo Có qua SePay.
            </p>
          </aside>
        </div>
      </div>
    </>
  );
}

// =========================================================================
// STEP 5: KẾT QUẢ ĐẶT BÀN (Wireframe 3.3.5)
// =========================================================================
