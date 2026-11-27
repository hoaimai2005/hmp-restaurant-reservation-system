import { useEffect, useState } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { Badge, Button, DepositBadge, EmptyIcon, InfoLine, Modal, PageIntro, StatusBadge } from "@/components/common";
import type { AdminBooking, BookingStatusLabel } from "@/types";
import { money, totalDishValue } from "./adminData";
import { adminApi } from "@/services/api";

export function BookingDetailPage({
  booking,
  onBack,
  onSave,
}: {
  booking: AdminBooking;
  onBack: () => void;
  onSave: (status: BookingStatusLabel) => void;
}) {
  const [serviceStatus, setServiceStatus] = useState<BookingStatusLabel>(booking.status);
  const [detailData, setDetailData] = useState<any>(null);
  const [remindOpen, setRemindOpen] = useState(false);
  const [remindNote, setRemindNote] = useState("");
  const [remindSending, setRemindSending] = useState(false);
  const [remindError, setRemindError] = useState("");
  const [remindSuccess, setRemindSuccess] = useState("");

  const refreshDetail = () => {
    adminApi
      .getBookingDetail(booking.dbId || booking.id)
      .then((res) => {
        if (res.success && res.booking) setDetailData(res.booking);
      })
      .catch(() => {});
  };

  useEffect(() => {
    setServiceStatus(booking.status);
    refreshDetail();
  }, [booking.id, booking.dbId, booking.status]);

  const numericBookingId = Number(detailData?.id || booking.dbId || 0);
  const canRemind =
    numericBookingId > 0 &&
    (detailData?.booking_status === "CONFIRMED" ||
      detailData?.booking_status === "HOLDING" ||
      booking.booking_status === "CONFIRMED" ||
      booking.booking_status === "HOLDING" ||
      booking.status === "Đã xác nhận" ||
      booking.status === "Chờ đặt cọc");

  const handleSendReminder = async () => {
    if (!numericBookingId) return;
    setRemindSending(true);
    setRemindError("");
    try {
      const res = await adminApi.remindBooking(numericBookingId, remindNote.trim() || undefined);
      if (res.success) {
        setRemindSuccess(`Đã gửi email nhắc khách lúc ${res.reminded_at || "vừa xong"}.`);
        setRemindOpen(false);
        setRemindNote("");
        refreshDetail();
      } else {
        setRemindError(res.message || "Không thể gửi email nhắc lịch.");
      }
    } catch (err: any) {
      setRemindError(err?.message || "Không thể gửi email nhắc lịch.");
    } finally {
      setRemindSending(false);
    }
  };

  const total = totalDishValue(booking);
  const baseTableDeposit = detailData?.base_table_deposit ?? booking.base_table_deposit ?? 100000;
  const menuDepositAmount =
    detailData?.menu_deposit_amount ??
    booking.menu_deposit_amount ??
    (total > 0 ? Math.round((total * 0.2) / 1000) * 1000 : 0);
  const depositRequired =
    detailData?.deposit_amount ??
    booking.deposit_amount ??
    baseTableDeposit + menuDepositAmount;
  const auditLogs: Array<{ id: number; timestamp: string; action: string; details: string; user_name: string }> =
    detailData?.audit_logs || [];
  const latestLog = auditLogs[0];
  return (
    <>
      <div className="breadcrumb">
        <button onClick={onBack}>Quản lý Booking</button>
        <span>/</span>
        <span>Chi tiết Booking</span>
      </div>
      <PageIntro
        title="Chi tiết Booking"
        description={`Mã booking ${booking.id}`}
        actions={
          <div style={{ display: "flex", gap: "10px" }}>
            {canRemind && (
              <button
                type="button"
                className="button primary"
                onClick={() => {
                  setRemindOpen(true);
                  setRemindNote("");
                  setRemindError("");
                }}
              >
                <Mail size={16} /> Gửi email nhắc lịch
              </button>
            )}
            <button type="button" className="button secondary" onClick={onBack}>
              <ArrowLeft size={16} /> Quay lại danh sách
            </button>
          </div>
        }
      />
      {remindSuccess && (
        <div style={{ marginBottom: "14px", padding: "11px 14px", borderRadius: "10px", background: "#EAF5EC", border: "1px solid #228B45", color: "#228B45", fontWeight: 700, fontSize: "13.5px" }}>
          {remindSuccess}
        </div>
      )}
      <div className="detail-banner">
        <div>
          <div className="booking-symbol" style={{ fontSize: "12px", fontWeight: 800 }}>
            ĐƠN
          </div>
          <div>
            <span>Mã booking</span>
            <strong>{booking.id}</strong>
          </div>
        </div>
        <StatusBadge status={booking.status} />
      </div>
      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-pair">
            <section className="card detail-card">
              <div className="section-title">
                <h2>Thông tin khách hàng</h2>
              </div>
              <InfoLine label="Họ và tên" value={booking.customer} />
              <InfoLine label="Số điện thoại" value={booking.phone} />
              <InfoLine label="Email" value={booking.email} />
              <div className="note-box">
                <span>Ghi chú của khách</span>
                <p>{booking.note || "Không có ghi chú đặc biệt"}</p>
              </div>
            </section>
            <section className="card detail-card">
              <div className="section-title">
                <h2>Thông tin đặt bàn</h2>
              </div>
              <InfoLine label="Ngày đặt" value={booking.date} />
              <InfoLine label="Giờ đến" value={booking.time} />
              <InfoLine label="Số lượng khách" value={`${booking.guests} người`} />
              <InfoLine label="Bàn phân bổ" value={<Badge tone="brown">{booking.table}</Badge>} />
              <InfoLine
                label="Thời gian tạo"
                value={detailData?.created_at || booking.created_at || "Hệ thống ghi nhận"}
              />
              {detailData?.transaction && (
                <InfoLine
                  label="Mã đối soát CK"
                  value={`${detailData.transaction.transaction_code} (${detailData.transaction.status})`}
                />
              )}
            </section>
          </div>
          <section className="card detail-card">
            <div className="section-title between">
              <div>
                <h2>Món ăn đặt trước</h2>
              </div>
              {booking.dishes.length > 0 && <Badge tone="brown">{booking.dishes.length} món</Badge>}
            </div>
            {booking.dishes.length ? (
              <>
                <div className="dish-list">
                  {booking.dishes.map((item) => (
                    <div className="dish-row" key={item.name}>
                      <img src={item.image} alt={item.name} />
                      <div className="dish-name">
                        <strong>{item.name}</strong>
                        <small>{item.note || "Không có ghi chú"}</small>
                      </div>
                      <span>{money(item.price)}</span>
                      <span>× {item.quantity}</span>
                      <strong>{money(item.price * item.quantity)}</strong>
                    </div>
                  ))}
                </div>
                <div className="order-summary">
                  <div>
                    <span>Tổng giá trị món</span>
                    <strong>{money(total)}</strong>
                  </div>
                  <div>
                    <span>Cọc bàn + 20% món</span>
                    <strong>{money(baseTableDeposit)} + {money(menuDepositAmount)}</strong>
                  </div>
                  <div>
                    <span>Tiền cọc cần thực hiện</span>
                    <strong className="accent">{money(depositRequired)}</strong>
                  </div>
                  <div>
                    <span>Trạng thái tiền cọc</span>
                    <DepositBadge status={booking.deposit} />
                  </div>
                </div>
              </>
            ) : (
              <div className="no-preorder">
                <EmptyIcon label="TRỐNG" />
                <div>
                  <strong>Khách không đặt món trước</strong>
                  <span>Cọc giữ bàn tiêu chuẩn: {money(depositRequired)} ({booking.deposit}).</span>
                </div>
              </div>
            )}
          </section>
        </div>
        <div className="detail-side">
          <section className="card detail-card">
            <div className="section-title">
              <h2>Cập nhật kết quả phục vụ</h2>
            </div>
            <div className="radio-list">
              {(["Đã xác nhận", "Đã phục vụ", "No-show"] as BookingStatusLabel[]).map((s) => (
                <label key={s} className={serviceStatus === s ? "selected" : ""}>
                  <input
                    type="radio"
                    checked={serviceStatus === s}
                    onChange={() => setServiceStatus(s)}
                  />
                  <span>
                    <i />
                    <b>{s === "Đã xác nhận" ? "Khách đã đến" : s}</b>
                    <small>
                      {s === "No-show"
                        ? "Khách không đến theo lịch"
                        : "Cập nhật trạng thái phục vụ"}
                    </small>
                  </span>
                </label>
              ))}
            </div>
            <div className="updated-by">
              <span>
                {latestLog ? (
                  <>
                    Cập nhật gần nhất: {latestLog.timestamp}
                    <br />
                    bởi {latestLog.user_name}
                  </>
                ) : (
                  <>Trạng thái hiện tại: {booking.status}</>
                )}
              </span>
            </div>
            <button type="button" className="button primary full" onClick={() => onSave(serviceStatus)}>
              Lưu thay đổi
            </button>
          </section>
          <section className="card detail-card">
            <div className="section-title">
              <h2>Lịch sử booking</h2>
            </div>
            <div className="timeline">
              {auditLogs.length > 0 ? (
                auditLogs.map((log) => (
                  <div key={log.id}>
                    <i />
                    <span>{log.timestamp}</span>
                    <strong>{log.details}</strong>
                    <small>{log.user_name}</small>
                  </div>
                ))
              ) : (
                <div>
                  <i />
                  <span>{booking.created_at || "Hệ thống"}</span>
                  <strong>Booking #{booking.id} được ghi nhận</strong>
                  <small>{booking.customer}</small>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <Modal
        open={remindOpen}
        onClose={() => {
          if (!remindSending) setRemindOpen(false);
        }}
        title={`Gửi email nhắc lịch · #${booking.id}`}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={remindSending}
              onClick={() => setRemindOpen(false)}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={remindSending}
              onClick={handleSendReminder}
            >
              <Mail size={14} /> {remindSending ? "Đang gửi..." : "Gửi ngay"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-[#3B1A14]">
          <p className="m-0 rounded-xl bg-[#FDF6E7] border border-[#e6d3a7] px-3 py-2.5 text-xs text-[#6e4715] leading-relaxed">
            Hệ thống đã biên soạn sẵn đầy đủ thông tin đặt bàn, giờ đến và thực đơn đặt trước. Bạn có thể bấm <strong>Gửi ngay</strong> hoặc nhập thêm lời nhắn riêng bên dưới (tùy chọn).
          </p>
          <p className="m-0">
            Khách hàng: <strong>{booking.customer}</strong> ({booking.email || booking.phone})
          </p>
          <p className="m-0 text-[#675A53]">
            Lịch hẹn: <strong>{booking.date}</strong> · Khung giờ{" "}
            <strong>{booking.time}</strong> · Bàn <strong>{booking.table}</strong>
          </p>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-[#786F6A] mb-1.5">
              Lời nhắn đính kèm cho khách (Tùy chọn)
            </label>
            <textarea
              rows={3}
              value={remindNote}
              onChange={(e) => setRemindNote(e.target.value)}
              placeholder="VD: Bàn đã sẵn sàng, vui lòng đến đúng giờ giữ bàn..."
              className="w-full rounded-xl border border-[#EBE5DF] bg-[#FAF6F2] p-3 text-sm text-[#2A2421] focus:outline-none focus:border-[#9E3B28]"
            />
          </div>
          {remindError && (
            <div className="p-3 rounded-xl bg-[#FDECEC] border border-[#C83838]/30 text-[#C83838] text-xs font-bold">
              {remindError}
            </div>
          )}
        </div>
      </Modal>
    </>
  );
}

