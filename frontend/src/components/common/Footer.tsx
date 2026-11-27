import type { ClientStepPage } from "@/types";
import { BrandLogo } from "./BrandLogo";

export function HeroBanner({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <section
      style={{
        background: "#3B1A14",
        color: "#ffffff",
        padding: "38px 0 32px",
        borderBottom: "2px solid #4E241D",
      }}
    >
      <div className="wf-container">
        <h1
          style={{
            fontSize: "clamp(26px, 3.2vw, 34px)",
            fontWeight: 800,
            color: "#ffffff",
            margin: "0 0 10px 0",
            letterSpacing: "-0.5px",
            lineHeight: 1.25,
            fontFamily: "'Be Vietnam Pro', sans-serif",
          }}
        >
          {title}
        </h1>
        <p
          style={{
            fontSize: "clamp(15.5px, 1.6vw, 17.5px)",
            color: "#E8E2DD",
            margin: 0,
            lineHeight: 1.55,
            fontWeight: 400,
            maxWidth: "920px",
          }}
        >
          {subtitle}
        </p>
      </div>
    </section>
  );
}

export function Stepper({
  page,
  onNavigate,
}: {
  page: ClientStepPage;
  onNavigate: (p: ClientStepPage) => void;
}) {
  const steps = [
    { num: 1, label: "Đặt bàn" },
    { num: 2, label: "Chọn món" },
    { num: 3, label: "Xác nhận" },
    { num: 4, label: "Thanh toán" },
    { num: 5, label: "Hoàn tất" },
  ];

  return (
    <div className="wf-stepper" style={{ margin: "32px auto", maxWidth: "800px" }}>
      {steps.map((st, idx) => (
        <div
          key={st.num}
          style={{ display: "flex", alignItems: "center", flex: idx < 4 ? 1 : "none" }}
        >
          <div
            className={`wf-step ${page === st.num ? "active" : page > st.num ? "done" : ""}`}
            onClick={() => onNavigate(st.num as ClientStepPage)}
          >
            <div className="wf-step-circle" style={{ width: "44px", height: "44px", fontSize: "18px" }}>
              {st.num}
            </div>
            <span
              className="wf-step-label"
              style={{ fontSize: "16px", marginTop: "10px", fontWeight: page === st.num ? 800 : 600 }}
            >
              {st.label}
            </span>
          </div>
          {idx < 4 && <div className="wf-step-line" style={{ height: "3px" }} />}
        </div>
      ))}
    </div>
  );
}

export function Footer() {
  return (
    <footer id="lien-he" style={{ background: "#3B1A14", color: "#fff", padding: "48px 0 24px" }}>
      <div
        className="wf-container"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "28px",
        }}
      >
        <div>
          <BrandLogo light />
          <p style={{ color: "#ebe5dfcc", fontSize: "15px", marginTop: "14px", lineHeight: 1.6 }}>
            Ẩm thực Cơm Niêu Đất Nung truyền thống tại Đà Nẵng.
          </p>
        </div>
        <div>
          <h4 style={{ color: "#fff", fontSize: "16px", fontWeight: 800 }}>LIÊN HỆ</h4>
          <p style={{ color: "#ebe5dfcc", fontSize: "15px" }}>Hotline: 078 866 1233</p>
          <p style={{ color: "#ebe5dfcc", fontSize: "15px" }}>Email: contact@annamquan.info</p>
        </div>
        <div>
          <h4 style={{ color: "#fff", fontSize: "15px", fontWeight: 800 }}>GIỜ MỞ CỬA</h4>
          <p style={{ color: "#ebe5dfcc", fontSize: "14px" }}>Phục vụ xuyên suốt: 08:00 – 22:00</p>
          <p style={{ color: "#ebe5dfcc", fontSize: "14px" }}>Thứ 2 – Chủ Nhật (Cả tuần)</p>
        </div>
      </div>
      <div
        style={{
          textAlign: "center",
          color: "#ebe5df88",
          fontSize: "14px",
          marginTop: "36px",
          borderTop: "1px solid #4e241d",
          paddingTop: "18px",
        }}
      >
        © 2026 Cơm Niêu An Nam Quán. All rights reserved.
      </div>
    </footer>
  );
}

