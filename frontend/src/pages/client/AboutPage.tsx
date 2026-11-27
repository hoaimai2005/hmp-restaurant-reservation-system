import { ArrowRight } from "lucide-react";
import { HeroBanner } from "@/components/common";

export function AboutPage({ onBook }: { onBook: () => void }) {
  return (
    <>
      <section className="wf-hero">
        <div className="wf-container">
          <div className="wf-hero-inner">
            <div className="wf-hero-text">
              <div className="wf-hero-badge">Câu Chuyện Thương Hiệu</div>
              <h1>Về Cơm Niêu An Nam</h1>
              <p>Hành trình gìn giữ hạt ngọc quê hương và tinh hoa ẩm thực đất Việt qua từng niêu cơm nung lửa than hồng tại Đà Nẵng.</p>
              <div className="wf-hero-features">
                <span className="wf-hero-tag">Niêu Đất Sa Huỳnh</span>
                <span className="wf-hero-tag">Than Đước Đượm Nắng</span>
                <span className="wf-hero-tag">Gạo Nàng Thơm</span>
              </div>
            </div>
            <div className="wf-hero-card">
              <img src="/assets/image/restaurant-interior.jpg" alt="Không gian nhà hàng An Nam" />
              <div className="wf-hero-card-caption">Không Gian Sang Trọng & Hoài Cổ</div>
            </div>
          </div>
        </div>
      </section>

      <div className="wf-container" style={{ padding: "40px 20px" }}>
        {/* Story Section */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "32px", alignItems: "center", marginBottom: "48px" }}>
          <div>
            <span style={{ color: "#9E3B28", fontWeight: 800, fontSize: "13px", textTransform: "uppercase", letterSpacing: "1px" }}>
              Nguồn Gốc & Triết Lý
            </span>
            <h2 style={{ fontSize: "28px", fontWeight: 900, color: "#3B1A14", marginTop: "6px", marginBottom: "16px" }}>
              Hương Vị Cơm Niêu Truyền Thống Giữa Lòng Phố Biển
            </h2>
            <p style={{ color: "#2A2421", fontSize: "16px", lineHeight: 1.7, marginBottom: "14px" }}>
              Tọa lạc tại vị trí đắc địa cách bãi biển Mỹ Khê chỉ 150m, <strong>Cơm Niêu An Nam</strong> là điểm hẹn ẩm thực quen thuộc của người dân Đà Nẵng cũng như du khách bốn phương yêu thích nét văn hóa ẩm thực truyền thống.
            </p>
            <p style={{ color: "#786F6A", fontSize: "15px", lineHeight: 1.7, marginBottom: "20px" }}>
              Mỗi niêu cơm tại An Nam được nấu trong niêu đất nung Sa Huỳnh trên bếp than hồng rực lửa, canh thời gian chuẩn xác để lớp cháy vàng giòn rụm bên dưới mà hạt cơm bên trên vẫn mềm dẻo, ngọt thơm nức mũi. Ăn kèm cá bống kho tộ tiêu xanh hay bát canh cua đồng mồng tơi cà pháo mang đến trọn vẹn phong vị bữa cơm gia đình đầm ấm.
            </p>
            <button type="button" className="wf-btn-primary" onClick={onBook} style={{ width: "auto", padding: "12px 28px" }}>
              <span>Đặt bàn trải nghiệm ngay</span>
              <ArrowRight size={17} />
            </button>
          </div>
          <div>
            <img
              src="/menu/49_Cơm Niêu Cháy.png"
              alt="Mâm cơm niêu An Nam"
              style={{ width: "100%", borderRadius: "20px", boxShadow: "0 12px 30px rgba(0,0,0,0.12)", border: "1px solid #ebe5df" }}
            />
          </div>
        </div>

        {/* 3 Dining Spaces Showcase */}
        <div style={{ marginBottom: "48px" }}>
          <div style={{ textAlign: "center", maxWidth: "600px", margin: "0 auto 32px" }}>
            <span style={{ color: "#9E3B28", fontWeight: 800, fontSize: "13px", textTransform: "uppercase" }}>Không Gian Thưởng Thức</span>
            <h2 style={{ fontSize: "26px", fontWeight: 900, color: "#3B1A14", marginTop: "6px" }}>
              3 Khu Vực Ẩm Thực Độc Đáo
            </h2>
            <p style={{ color: "#786F6A", fontSize: "15px" }}>
              Được thiết kế tỉ mỉ mang phong cách thuần Việt, đáp ứng trọn vẹn từ bữa ăn gia đình ấm cúng đến các buổi tiếp khách sang trọng.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "24px" }}>
            <div className="wf-card" style={{ padding: "24px" }}>
              <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "1.6px", color: "#9E3B28", marginBottom: "10px" }}>01 · SÂN VƯỜN</div>
              <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#3B1A14", marginBottom: "8px" }}>Sân Vườn Sinh Thái (10 Bàn)</h3>
              <p style={{ fontSize: "14px", color: "#786F6A", lineHeight: 1.6, marginBottom: "12px" }}>
                Không gian mở rợp bóng cây xanh, đón gió biển Mỹ Khê tươi mát, cực kỳ thư giãn cho các buổi gặp mặt bạn bè và tiệc gia đình cuối tuần.
              </p>
              <div style={{ fontSize: "13px", color: "#9E3B28", fontWeight: 700 }}>• Bàn SV-01 đến SV-10 (2 - 12 khách)</div>
            </div>

            <div className="wf-card" style={{ padding: "24px" }}>
              <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "1.6px", color: "#9E3B28", marginBottom: "10px" }}>02 · SẢNH CHÍNH</div>
              <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#3B1A14", marginBottom: "8px" }}>Sảnh Chính Đại An (10 Bàn)</h3>
              <p style={{ fontSize: "14px", color: "#786F6A", lineHeight: 1.6, marginBottom: "12px" }}>
                Nội thất gỗ trầm sang trọng, hệ thống điều hòa không khí hiện đại, âm nhạc dân tộc êm dịu, tạo cảm giác thanh lịch và thư thái.
              </p>
              <div style={{ fontSize: "13px", color: "#9E3B28", fontWeight: 700 }}>• Bàn T01 đến T10 (2 - 12 khách)</div>
            </div>

            <div className="wf-card" style={{ padding: "24px" }}>
              <div style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "1.6px", color: "#9E3B28", marginBottom: "10px" }}>03 · PHÒNG VIP</div>
              <h3 style={{ fontSize: "18px", fontWeight: 800, color: "#3B1A14", marginBottom: "8px" }}>Phòng VIP Hoài Phố (3 Phòng)</h3>
              <p style={{ fontSize: "14px", color: "#786F6A", lineHeight: 1.6, marginBottom: "12px" }}>
                Không gian hoàn toàn khép kín, cách âm tuyệt đối, trang bị máy chiếu, màn hình LED, phục vụ riêng cho tiệc gia đình, sinh nhật, tiếp đối tác.
              </p>
              <div style={{ fontSize: "13px", color: "#9E3B28", fontWeight: 700 }}>• Phòng VIP-01 (6 - 8 khách), VIP-02 (10 - 14 khách), VIP-03 (12 - 16 khách)</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// =========================================================================
// ĐÁNH GIÁ & PHẢN HỒI (Trang Reviews)
// =========================================================================
