import { useEffect, useMemo, useState } from "react";
import { clientApi } from "@/services/api";
import { PaginationBar } from "@/components/common";
import type { ReviewItem } from "@/types";

export function ReviewsPage() {
  const [reviewsList, setReviewsList] = useState<ReviewItem[]>([]);
  const [avgRating, setAvgRating] = useState<number>(5.0);
  const [totalReviews, setTotalReviews] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const [formName, setFormName] = useState("");
  const [formRating, setFormRating] = useState(5);
  const [formComment, setFormComment] = useState("");
  const [formBookingCode, setFormBookingCode] = useState("");
  const [formFavoriteDish, setFormFavoriteDish] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    clientApi
      .getReviews()
      .then((res) => {
        if (res.success) {
          setReviewsList(res.reviews || []);
          setAvgRating(res.avg_rating || 5.0);
          setTotalReviews(res.total ?? (res.reviews?.length || 0));
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitted(false);
    if (!formName.trim() || formComment.trim().length < 5) {
      setErrorMsg("Vui lòng nhập họ tên và nội dung nhận xét tối thiểu 5 ký tự!");
      return;
    }
    setSubmitting(true);
    try {
      const res = await clientApi.createReview({
        customer_name: formName.trim(),
        rating: formRating,
        comment: formComment.trim(),
        booking_code: formBookingCode.trim() || null,
        favorite_dish: formFavoriteDish.trim() || null,
      });
      if (res.success && res.review) {
        const updated = [res.review, ...reviewsList];
        setReviewsList(updated);
        setTotalReviews(updated.length);
        setAvgRating(
          Number((updated.reduce((acc, r) => acc + r.rating, 0) / updated.length).toFixed(1))
        );
        setSubmitted(true);
        setCurrentPage(1);
        setFormName("");
        setFormComment("");
        setFormBookingCode("");
        setFormFavoriteDish("");
      } else {
        setErrorMsg(res.message || "Không thể gửi đánh giá lúc này.");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi kết nối máy chủ khi gửi đánh giá.");
    } finally {
      setSubmitting(false);
    }
  };

  const pct = (star: number) => {
    if (totalReviews === 0) return star === 5 ? 100 : 0;
    return Math.round((reviewsList.filter((r) => r.rating === star).length / totalReviews) * 100);
  };

  const totalPages = Math.max(1, Math.ceil(reviewsList.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedReviews = useMemo(
    () => reviewsList.slice((safePage - 1) * pageSize, safePage * pageSize),
    [reviewsList, safePage, pageSize]
  );

  return (
    <>
      <section className="wf-hero">
        <div className="wf-container">
          <div className="wf-hero-inner">
            <div className="wf-hero-text">
              <div className="wf-hero-badge">Tiếng Nói Thực Khách</div>
              <h1>Đánh giá & Trải nghiệm</h1>
              <p>Hơn 1,280 thực khách đã ghé thăm và gửi gắm những cảm nhận chân thực nhất về món ăn cũng như phong cách phục vụ của An Nam.</p>
              <div className="wf-hero-features">
                <span className="wf-hero-tag">4.9/5 Điểm Đánh Giá</span>
                <span className="wf-hero-tag">1,280+ Lượt Review</span>
                <span className="wf-hero-tag">98% Hài Lòng</span>
              </div>
            </div>
            <div className="wf-hero-card">
              <img src="/menu/28_Gà Hấp Hành Nguyên Con.png" alt="Món ăn An Nam" />
              <div className="wf-hero-card-caption">Điểm Đánh Giá 4.9/5.0</div>
            </div>
          </div>
        </div>
      </section>

      <div className="wf-container" style={{ padding: "40px 20px" }}>
        {/* Rating Summary Card */}
        <div className="wf-card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "28px", alignItems: "center", marginBottom: "36px" }}>
          <div style={{ textAlign: "center", borderRight: "1px solid #ebe5df", paddingRight: "20px" }}>
            <div style={{ fontSize: "56px", fontWeight: 900, color: "#9E3B28", lineHeight: 1 }}>{avgRating.toFixed(1)}</div>
            <div style={{ color: "#9E3B28", fontSize: "14px", fontWeight: 800, letterSpacing: "1px", margin: "8px 0" }}>4.9 / 5 ĐIỂM</div>
            <div style={{ fontSize: "14px", color: "#786F6A" }}>Dựa trên {totalReviews} đánh giá được ghi nhận</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {[5, 4, 3].map((star) => (
              <div key={star} style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "13.5px" }}>
                <span style={{ width: "44px", fontWeight: 700 }}>{star} sao</span>
                <div style={{ flex: 1, height: "10px", background: "#ebe5df", borderRadius: "9999px", overflow: "hidden" }}>
                  <div style={{ width: `${pct(star)}%`, height: "100%", background: star === 5 ? "#228B45" : star === 4 ? "#3B82F6" : "#F59E0B" }} />
                </div>
                <span style={{ width: "38px", textAlign: "right", color: "#786F6A" }}>{pct(star)}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* Two Columns: Reviews List (60%) + Feedback Form (40%) */}
        <div className="wf-two-col">
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <h2 style={{ fontSize: "20px", fontWeight: 800, color: "#3B1A14" }}>
              Nhận xét từ khách hàng ({reviewsList.length})
            </h2>
            {pagedReviews.length === 0 ? (
              <div className="wf-card" style={{ padding: "24px", textAlign: "center", color: "#786F6A" }}>
                Chưa có đánh giá nào được ghi nhận.
              </div>
            ) : (
              pagedReviews.map((r) => (
                <div key={r.id} className="wf-card" style={{ padding: "18px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: "#9E3B28", color: "#fff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: "15px" }}>
                        {r.customer_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <strong style={{ fontSize: "15px", color: "#2A2421", display: "block" }}>{r.customer_name}</strong>
                        <span style={{ fontSize: "12px", color: "#786F6A" }}>
                          {r.created_at || "Gần đây"}
                          {r.area ? ` • ${r.area}` : ""}
                          {r.is_verified && <span style={{ color: "#228B45", fontWeight: 700 }}> · Đã dùng bữa</span>}
                        </span>
                      </div>
                    </div>
                    <div style={{ color: "#F59E0B", fontSize: "14px" }}>
                      {r.rating}/5 điểm
                    </div>
                  </div>
                  <p style={{ fontSize: "14.5px", color: "#2A2421", lineHeight: 1.6, margin: 0 }}>
                    "{r.comment}"
                  </p>
                  {r.favorite_dish && (
                    <div style={{ marginTop: "8px", fontSize: "12.5px", color: "#9E3B28", fontWeight: 600 }}>
                      Món yêu thích: {r.favorite_dish}
                    </div>
                  )}
                </div>
              ))
            )}
            {reviewsList.length > 0 && (
              <div className="wf-card" style={{ padding: "14px 18px" }}>
                <PaginationBar
                  currentPage={safePage}
                  totalPages={totalPages}
                  totalItems={reviewsList.length}
                  pagedCount={pagedReviews.length}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                  onPageSizeChange={setPageSize}
                  itemLabel="đánh giá"
                  pageSizeOptions={[6, 8, 12]}
                />
              </div>
            )}
          </div>

          <aside className="wf-card" style={{ height: "fit-content" }}>
            <div className="wf-card-header">
              <h3>Gửi đánh giá của quý khách</h3>
            </div>
            {submitted && (
              <div style={{ padding: "12px", background: "#EAF5EC", border: "1px solid #228B45", borderRadius: "10px", color: "#228B45", fontSize: "13.5px", marginBottom: "16px", fontWeight: 600 }}>
                Cảm ơn quý khách đã gửi đánh giá! Nhận xét của quý khách đã được lưu vào hệ thống.
              </div>
            )}
            {errorMsg && (
              <div style={{ padding: "12px", background: "#FDECEC", border: "1px solid #C62828", borderRadius: "10px", color: "#C62828", fontSize: "13.5px", marginBottom: "16px", fontWeight: 600 }}>
                {errorMsg}
              </div>
            )}
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ fontSize: "13.5px", fontWeight: 600, display: "block", marginBottom: "6px" }}>
                  Đánh giá chất lượng <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setFormRating(star)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        border: star <= formRating ? "1px solid #9E3B28" : "1px solid #D1D5DB",
                        background: star <= formRating ? "#FDF6E7" : "#fff",
                        fontSize: "13px",
                        fontWeight: 700,
                        cursor: "pointer",
                        color: star <= formRating ? "#9E3B28" : "#6B7280",
                      }}
                    >
                      {star} điểm
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ fontSize: "13.5px", fontWeight: 600, display: "block", marginBottom: "6px" }}>
                  Họ và tên quý khách <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Nhập họ và tên"
                  style={{ width: "100%", padding: "11px 14px", borderRadius: "10px", border: "1px solid #ebe5df", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ fontSize: "13.5px", fontWeight: 600, display: "block", marginBottom: "6px" }}>
                  Mã đặt bàn (nếu có)
                </label>
                <input
                  type="text"
                  value={formBookingCode}
                  onChange={(e) => setFormBookingCode(e.target.value)}
                  placeholder="Nhập mã đặt bàn (không bắt buộc)"
                  style={{ width: "100%", padding: "11px 14px", borderRadius: "10px", border: "1px solid #ebe5df", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ fontSize: "13.5px", fontWeight: 600, display: "block", marginBottom: "6px" }}>
                  Món ăn ấn tượng nhất
                </label>
                <input
                  type="text"
                  value={formFavoriteDish}
                  onChange={(e) => setFormFavoriteDish(e.target.value)}
                  placeholder="Nhập tên món ăn yêu thích (không bắt buộc)"
                  style={{ width: "100%", padding: "11px 14px", borderRadius: "10px", border: "1px solid #ebe5df", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ fontSize: "13.5px", fontWeight: 600, display: "block", marginBottom: "6px" }}>
                  Nội dung nhận xét & cảm nhận <span style={{ color: "#9E3B28" }}>*</span>
                </label>
                <textarea
                  rows={4}
                  required
                  value={formComment}
                  onChange={(e) => setFormComment(e.target.value)}
                  placeholder="Chia sẻ trải nghiệm về món ăn, niêu cơm, không gian hoặc phục vụ..."
                  style={{ width: "100%", padding: "11px 14px", borderRadius: "10px", border: "1px solid #ebe5df", fontSize: "14px", resize: "vertical" }}
                />
              </div>

              <button type="submit" disabled={submitting} className="wf-btn-primary" style={{ width: "100%", padding: "12px", borderRadius: "10px" }}>
                {submitting ? "Đang gửi đánh giá..." : "Gửi Đánh Giá Ngay"}
              </button>
            </form>
          </aside>
        </div>
      </div>
    </>
  );
}



// =========================================================================
// LIÊN HỆ & BÃI ĐỖ XE (Trang Contact Us)
// =========================================================================
