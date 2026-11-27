import { useState } from "react";
import { ArrowRight, Clock3, Mail, MapPin, Phone } from "lucide-react";
import { clientApi } from "@/services/api";

export function ContactPage() {
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [formData, setFormData] = useState({ name: "", phone: "", email: "", topic: "Đặt tiệc đoàn", message: "" });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const cleanedPhone = formData.phone.replace(/[\s\-.]/g, "");
    if (!formData.name.trim() || !cleanedPhone) {
      setErrorMsg("Vui lòng nhập họ tên và số điện thoại liên lạc!");
      return;
    }
    if (!/^(0|\+84)[0-9]{9,10}$/.test(cleanedPhone)) {
      setErrorMsg("Số điện thoại không đúng định dạng Việt Nam (10-11 số)!");
      return;
    }
    if (formData.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setErrorMsg("Địa chỉ email không đúng định dạng!");
      return;
    }
    setSubmitting(true);
    try {
      const res = await clientApi.sendContact({
        name: formData.name.trim(),
        phone: cleanedPhone,
        email: formData.email.trim() || null,
        topic: formData.topic,
        message: formData.message.trim() || null,
      });
      if (res.success) {
        setSent(true);
      } else {
        setErrorMsg(res.message || "Không thể gửi lời nhắn lúc này.");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi kết nối máy chủ khi gửi thông điệp.");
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
              <div className="wf-hero-badge">Thông Tin Liên Lạc</div>
              <h1>Liên hệ Cơm Niêu An Nam</h1>
              <p>Nhà hàng luôn sẵn sàng đón tiếp và lắng nghe mọi góp ý từ quý khách. Hãy liên hệ với chúng tôi để được phục vụ chu đáo nhất.</p>
              <div className="wf-hero-features">
                <span className="wf-hero-tag">Hotline 078 866 1233</span>
                <span className="wf-hero-tag">08:00 – 22:00 Hàng Ngày</span>
                <span className="wf-hero-tag">Đỗ Xe Ô Tô Miễn Phí</span>
              </div>
            </div>
            <div className="wf-hero-card">
              <img src="/menu/45_Lẩu Hải Sản (Lớn).png" alt="Liên hệ An Nam" />
              <div className="wf-hero-card-caption">Hotline Hỗ Trợ 24/7</div>
            </div>
          </div>
        </div>
      </section>

      <div className="wf-container" style={{ padding: "40px 20px" }}>
        {/* 4 Cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "24px", marginBottom: "40px" }}>
          <div className="wf-card" style={{ padding: "24px" }}>
            <div style={{ color: "#9E3B28", marginBottom: "10px" }}><MapPin size={22} /></div>
            <h4 style={{ fontSize: "18px", fontWeight: 800, color: "#3B1A14", marginBottom: "8px" }}>Địa Chỉ Nhà Hàng</h4>
            <p style={{ fontSize: "15.5px", color: "#554D48", lineHeight: 1.6, margin: 0 }}>
              Lô 42-43 Trần Bạch Đằng, P. Phước Mỹ, Q. Sơn Trà, TP. Đà Nẵng (Cách biển Mỹ Khê 150m)
            </p>
          </div>

          <div className="wf-card" style={{ padding: "24px" }}>
            <div style={{ color: "#9E3B28", marginBottom: "10px" }}><Phone size={22} /></div>
            <h4 style={{ fontSize: "18px", fontWeight: 800, color: "#3B1A14", marginBottom: "8px" }}>Hotline Đặt Bàn</h4>
            <p style={{ fontSize: "15.5px", color: "#554D48", lineHeight: 1.6, margin: 0 }}>
              <strong style={{ color: "#9E3B28", fontSize: "17px" }}>078 866 1233</strong><br />
              Hỗ trợ tư vấn đặt bàn & tiệc đoàn 24/7
            </p>
          </div>

          <div className="wf-card" style={{ padding: "24px" }}>
            <div style={{ color: "#9E3B28", marginBottom: "10px" }}><Clock3 size={22} /></div>
            <h4 style={{ fontSize: "18px", fontWeight: 800, color: "#3B1A14", marginBottom: "8px" }}>Giờ Mở Cửa</h4>
            <p style={{ fontSize: "14.5px", color: "#554D48", lineHeight: 1.6, margin: 0 }}>
              Mở cửa xuyên suốt: 08:00 – 22:00<br />
              Thứ 2 – Chủ Nhật (Cả tuần)
            </p>
          </div>

          <div className="wf-card" style={{ padding: "24px" }}>
            <div style={{ color: "#9E3B28", marginBottom: "10px" }}><Mail size={22} /></div>
            <h4 style={{ fontSize: "18px", fontWeight: 800, color: "#3B1A14", marginBottom: "8px" }}>Hộp Thư Điện Tử</h4>
            <p style={{ fontSize: "15.5px", color: "#554D48", lineHeight: 1.6, margin: 0 }}>
              contact@annamquan.info<br />
              booking@annamquan.info
            </p>
          </div>
        </div>

        {/* Two Col: Contact Form + Map/Directions */}
        <div className="wf-two-col">
          <div className="wf-card">
            <div className="wf-card-header">
              <h2>Gửi thông điệp trực tuyến</h2>
            </div>
            {sent ? (
              <div style={{ padding: "24px", background: "#EAF5EC", border: "1.5px solid #228B45", borderRadius: "14px", color: "#228B45", textAlign: "center" }}>
                <h3 style={{ fontSize: "20px", marginBottom: "10px" }}>Đã gửi tin nhắn thành công</h3>
                <p style={{ fontSize: "16px", margin: 0 }}>Nhân viên Chăm sóc khách hàng của An Nam sẽ phản hồi lại quý khách trong vòng 30 phút.</p>
              </div>
            ) : (
              <form onSubmit={handleSend} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                {errorMsg && (
                  <div style={{ padding: "12px 14px", background: "#FDECEC", border: "1px solid #C62828", color: "#C62828", borderRadius: "10px", fontSize: "14.5px", fontWeight: 600 }}>
                    {errorMsg}
                  </div>
                )}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div>
                    <label style={{ fontSize: "16px", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                      Họ và tên <span style={{ color: "#9E3B28" }}>*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Nhập họ và tên"
                      style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "16px" }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "16px", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                      Số điện thoại <span style={{ color: "#9E3B28" }}>*</span>
                    </label>
                    <input
                      type="tel"
                      required
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="Nhập số điện thoại"
                      style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "16px" }}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div>
                    <label style={{ fontSize: "16px", fontWeight: 700, display: "block", marginBottom: "8px" }}>Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="Nhập email (không bắt buộc)"
                      style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", fontSize: "16px" }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "16px", fontWeight: 700, display: "block", marginBottom: "8px" }}>
                      Chủ đề liên hệ <span style={{ color: "#9E3B28" }}>*</span>
                    </label>
                    <select
                      value={formData.topic}
                      onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                      style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", background: "#fff", fontSize: "16px" }}
                    >
                      <option value="Đặt tiệc đoàn">Đặt tiệc đoàn / Khách tour</option>
                      <option value="Tổ chức sinh nhật">Tổ chức sinh nhật / Kỷ niệm</option>
                      <option value="Góp ý dịch vụ">Góp ý chất lượng món ăn / dịch vụ</option>
                      <option value="Hợp tác kinh doanh">Hợp tác kinh doanh / Đối tác</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "16px", fontWeight: 700, display: "block", marginBottom: "8px" }}>Nội dung lời nhắn</label>
                  <textarea
                    rows={4}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Quý khách vui lòng cung cấp thêm thông tin số lượng khách, thời gian dự kiến hoặc yêu cầu đặc biệt..."
                    style={{ width: "100%", padding: "13px 16px", borderRadius: "12px", border: "1.5px solid #ebe5df", resize: "vertical", fontSize: "16px" }}
                  />
                </div>

                <button type="submit" disabled={submitting} className="wf-btn-primary" style={{ width: "100%", padding: "15px", fontSize: "17px" }}>
                  <span>{submitting ? "Đang gửi lời nhắn..." : "Gửi Lời Nhắn Đến An Nam"}</span>
                  {!submitting && <ArrowRight size={17} />}
                </button>
              </form>
            )}
          </div>

          <aside className="wf-card">
            <div className="wf-card-header">
              <h3>Chỉ đường & Bãi đỗ xe</h3>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "18px", fontSize: "16px", lineHeight: 1.65, color: "#2A2421" }}>
              <div style={{ background: "#F8F6F3", padding: "18px", borderRadius: "14px", border: "1.5px solid #ebe5df" }}>
                <strong style={{ color: "#3B1A14", display: "block", marginBottom: "6px", fontSize: "17px" }}>Bãi Đỗ Xe Ô Tô Rộng Rãi</strong>
                Nhà hàng có bãi đỗ xe ô tô 4 - 45 chỗ miễn phí ngay phía trước và bên hông nhà hàng, có bảo vệ trông giữ 24/24.
              </div>
              <div style={{ background: "#F8F6F3", padding: "18px", borderRadius: "14px", border: "1.5px solid #ebe5df" }}>
                <strong style={{ color: "#3B1A14", display: "block", marginBottom: "6px", fontSize: "17px" }}>Vị Trí Gần Biển Mỹ Khê</strong>
                Chỉ cách bãi tắm Mỹ Khê 150m, thuận tiện cho quý khách kết hợp tắm biển và thưởng thức bữa trưa hoặc tối cùng gia đình.
              </div>
              <div style={{ background: "#F8F6F3", padding: "18px", borderRadius: "14px", border: "1.5px solid #ebe5df" }}>
                <strong style={{ color: "#3B1A14", display: "block", marginBottom: "6px", fontSize: "17px" }}>Đón Taxi Thuận Tiện</strong>
                Tuyến đường Trần Bạch Đằng rộng rãi, taxi Grab/Mai Linh đón trả khách tận cửa trong vòng 2-3 phút.
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

// =========================================================================
// TRA CỨU ĐƠN ĐẶT BÀN (Trang Lookup)
// =========================================================================
