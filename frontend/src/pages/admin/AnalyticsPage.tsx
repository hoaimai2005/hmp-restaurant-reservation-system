import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Badge, PageIntro, StatCard } from "@/components/common";
import type { AdminStatsResponse } from "@/types";
import { money } from "./adminData";
import { adminApi } from "@/services/api";

const PERIOD_PARAM: Record<string, string> = {
  "7 ngày qua": "7d",
  "14 ngày qua": "14d",
  "30 ngày qua": "30d",
  "90 ngày qua": "90d",
};

export function AnalyticsPage() {
  const [period, setPeriod] = useState("30 ngày qua");
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [contacts, setContacts] = useState<any[]>([]);

  useEffect(() => {
    const pCode = PERIOD_PARAM[period] || "30d";
    adminApi
      .getStatistics(pCode)
      .then((res) => {
        if (res.success && res.statistics) {
          setStats(res.statistics);
        }
      })
      .catch(() => {});
    adminApi
      .getContacts()
      .then((res) => {
        if (res.success && Array.isArray(res.contacts)) setContacts(res.contacts);
      })
      .catch(() => {});
  }, [period]);

  const statusMap = stats?.status_stats || {};
  const totalBookings = stats?.total_bookings || 0;
  const confirmedCount = statusMap.CONFIRMED || 0;
  const holdingCount = statusMap.HOLDING || 0;
  const servedCount = (statusMap.OCCUPIED || 0) + (statusMap.COMPLETED || 0);
  const cancelledCount = statusMap.CANCELLED || 0;
  const pct = (val: number) => (totalBookings > 0 ? ((val / totalBookings) * 100).toFixed(1) : "0.0");

  const daily = stats?.daily_series || [];
  const maxDailyBookings = Math.max(4, ...daily.map((d) => d.bookings));

  const weeklyRows = stats?.weekly_rows || [];
  const maxWeeklyGuests = Math.max(10, ...weeklyRows.map((w) => w.guests));

  return (
    <>
      <PageIntro
        title="Thống kê & Báo cáo"
        description={`Tổng hợp hoạt động đặt bàn thực tế (${stats?.generated_at || "đang đồng bộ..."}).`}
        actions={
          <>
            <label className="select-field compact">
              <select value={period} onChange={(e) => setPeriod(e.target.value)}>
                <option>7 ngày qua</option>
                <option>14 ngày qua</option>
                <option>30 ngày qua</option>
                <option>90 ngày qua</option>
              </select>
            </label>
            <button type="button" className="button primary" onClick={() => window.print()}>
              <Download size={16} /> Xuất báo cáo PDF
            </button>
          </>
        }
      />
      <div className="stats-grid six">
        <StatCard
          label="Tổng booking"
          value={totalBookings}
          note={`${stats?.period_bookings ?? totalBookings} trong kỳ`}
          tone="purple"
        />
        <StatCard
          label="Tổng khách phục vụ"
          value={stats?.total_guests ?? 0}
          note={`TB ${stats?.avg_party_size ?? 0} khách/đơn`}
        />
        <StatCard
          label="Đã xác nhận"
          value={confirmedCount}
          note={`${pct(confirmedCount)}% tổng booking`}
          tone="green"
        />
        <StatCard
          label="Đã phục vụ"
          value={servedCount}
          note={`${pct(servedCount)}% tổng booking`}
          tone="orange"
        />
        <StatCard
          label="Đã hủy"
          value={cancelledCount}
          note={`${pct(cancelledCount)}% tổng booking`}
          tone="red"
        />
        <StatCard
          label="Tổng tiền cọc thu"
          value={money(stats?.total_deposit_revenue || 0)}
          note={`Đặt món: ${money(stats?.total_food_revenue || 0)}`}
          tone="brown"
        />
      </div>
      <div className="charts-grid">
        <section className="card chart-card wide">
          <div className="card-heading">
            <div>
              <h2>Số lượng booking theo ngày</h2>
              <p>{period} · Số liệu trực tiếp từ cơ sở dữ liệu</p>
            </div>
            <Badge tone="success">Xác nhận {stats?.conversion_rate ?? 0}%</Badge>
          </div>
          <div style={{ padding: "14px 16px 8px" }}>
            {daily.length === 0 ? (
              <div style={{ height: "160px", display: "grid", placeItems: "center", color: "#8f7d72", fontSize: "13px" }}>
                Chưa có dữ liệu theo ngày trong khoảng thời gian đã chọn.
              </div>
            ) : (
              <div style={{ display: "flex", gap: "10px", alignItems: "stretch" }}>
                <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", fontSize: "11.5px", color: "#8f7d72", paddingBottom: "22px" }}>
                  <span>{maxDailyBookings}</span>
                  <span>{Math.round(maxDailyBookings * 0.5)}</span>
                  <span>0</span>
                </div>
                <div style={{ flex: 1, display: "grid", gridTemplateColumns: `repeat(${daily.length}, minmax(10px, 1fr))`, gap: "6px", alignItems: "end", height: "165px", borderBottom: "1px solid #eadfd8", paddingBottom: "4px" }}>
                  {daily.map((d) => {
                    const heightPx = Math.max(6, Math.round((d.bookings / maxDailyBookings) * 136));
                    return (
                      <div key={d.date} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", gap: "4px" }} title={`${d.date}: ${d.bookings} booking`}>
                        <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#75463a" }}>{d.bookings > 0 ? d.bookings : ""}</span>
                        <div style={{ width: "100%", maxWidth: "24px", height: `${heightPx}px`, borderRadius: "5px 5px 2px 2px", background: "linear-gradient(180deg, #a94e3f 0%, #d47a69 100%)" }} />
                        <span style={{ fontSize: "10.5px", color: "#827067", whiteSpace: "nowrap" }}>{d.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
        <section className="card chart-card">
          <div className="card-heading">
            <div>
              <h2>Tỷ trọng theo trạng thái</h2>
              <p>{totalBookings} booking đã ghi nhận</p>
            </div>
          </div>
          <div className="donut-content">
            <div className="donut">
              <div>
                <strong>{totalBookings}</strong>
                <span>booking</span>
              </div>
            </div>
            <div className="donut-legend">
              <span>
                <i className="d1" />
                Đã phục vụ <b>{pct(servedCount)}%</b>
              </span>
              <span>
                <i className="d2" />
                Đã xác nhận <b>{pct(confirmedCount)}%</b>
              </span>
              <span>
                <i className="d3" />
                Đã hủy <b>{pct(cancelledCount)}%</b>
              </span>
              <span>
                <i className="d5" />
                Chờ cọc <b>{pct(holdingCount)}%</b>
              </span>
            </div>
          </div>
        </section>
        <section className="card chart-card">
          <div className="card-heading">
            <div>
              <h2>Lượt khách theo tuần</h2>
              <p>Tổng {stats?.total_guests ?? 0} khách trong {period}</p>
            </div>
          </div>
          <div className="bar-chart">
            {weeklyRows.map((r, i) => (
              <div key={r.week} className="bar-col">
                <div className="bar-value">{r.guests}</div>
                <div className="bar" style={{ height: `${Math.max(8, (r.guests / maxWeeklyGuests) * 140)}px` }}>
                  <span />
                </div>
                <small>Tuần {4 - i}</small>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="insight-grid">
        <div className="insight positive">
          <div>
            <span>Tỷ lệ xác nhận</span>
            <strong>{stats?.conversion_rate ?? 0}% đơn giữ chỗ thành công</strong>
          </div>
        </div>
        <div className="insight">
          <div>
            <span>Trung bình lượt khách</span>
            <strong>{stats?.avg_party_size ?? 0} khách / booking</strong>
          </div>
        </div>
        <div className="insight warning">
          <div>
            <span>Công suất bàn hiện tại</span>
            <strong>{stats?.occupancy_rate ?? 0}% ({stats?.occupied_count ?? 0}/{stats?.total_tables ?? 0} bàn)</strong>
          </div>
        </div>
        <div className="insight">
          <div>
            <span>Món đặt trước hàng đầu</span>
            <strong>{stats?.top_items?.[0]?.name || "Chưa có dữ liệu món"}</strong>
          </div>
        </div>
      </div>
      <section className="card table-card report-table">
        <div className="card-heading">
          <div>
            <h2>Báo cáo chi tiết theo tuần</h2>
            <p>Dữ liệu tổng hợp thực tế từ SQLite</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Khoảng thời gian</th>
                <th>Tổng booking</th>
                <th>Khách dự kiến</th>
                <th>Doanh thu ghi nhận</th>
                <th>Lấp đầy bàn</th>
                <th>Tỷ lệ hủy</th>
              </tr>
            </thead>
            <tbody>
              {weeklyRows.map((r) => (
                <tr key={r.week}>
                  <td><strong>{r.week}</strong></td>
                  <td>{r.bookings}</td>
                  <td>{r.guests}</td>
                  <td><strong className="metric green">{money(r.revenue)}</strong></td>
                  <td>{r.occupancy_rate}%</td>
                  <td><span className="metric red">{r.cancel_rate}%</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card table-card report-table">
        <div className="table-head">
          <div>
            <h3>Top 10 món đặt trước bán chạy nhất</h3>
            <p className="muted">Tổng hợp từ các đơn đặt bàn hợp lệ (Đã xác nhận, Đang phục vụ, Hoàn thành)</p>
          </div>
          <Badge tone="brown">Top {(stats?.top_items || []).length}/10 món</Badge>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Hạng</th>
                <th>Tên món</th>
                <th>Danh mục</th>
                <th>Tổng số lượng đã đặt trước</th>
                <th>Doanh thu ước tính</th>
              </tr>
            </thead>
            <tbody>
              {(stats?.top_items || []).length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "#786F6A", padding: "24px" }}>
                    Chưa có dữ liệu món đặt trước từ các đơn hợp lệ.
                  </td>
                </tr>
              ) : (
                (stats?.top_items || []).map((item, idx) => (
                  <tr key={`${item.name}-${idx}`}>
                    <td>
                      <Badge tone={idx < 3 ? "amber" : "neutral"}>#{item.rank ?? idx + 1}</Badge>
                    </td>
                    <td><strong>{item.name}</strong></td>
                    <td><Badge tone="brown">{item.category || "Món chính"}</Badge></td>
                    <td><strong>{item.total_qty} phần/ly</strong></td>
                    <td><strong>{money(item.total_amount)}</strong></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {contacts.length > 0 && (
        <section className="card table-card report-table" style={{ marginTop: "20px" }}>
          <div className="card-heading">
            <div>
              <h2>Yêu cầu liên hệ & đặt tiệc mới ({contacts.length})</h2>
              <p>Ghi nhận trực tiếp từ form Liên hệ của khách hàng</p>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Liên hệ</th>
                  <th>Chủ đề</th>
                  <th>Nội dung</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {contacts.slice(0, 10).map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.name}</strong><small className="block">{c.created_at}</small></td>
                    <td>{c.phone}<small className="block">{c.email || "—"}</small></td>
                    <td><Badge tone="brown">{c.topic}</Badge></td>
                    <td>{c.message || "Không có lời nhắn"}</td>
                    <td>
                      <select
                        value={c.status}
                        onChange={async (e) => {
                          const st = e.target.value;
                          const r = await adminApi.updateContactStatus(c.id, st);
                          if (r.success && r.contact) {
                            setContacts((prev) => prev.map((it) => (it.id === c.id ? r.contact : it)));
                          }
                        }}
                        style={{ padding: "5px 8px", borderRadius: "8px", border: "1px solid #e5ded7" }}
                      >
                        <option value="NEW">Mới (NEW)</option>
                        <option value="CONTACTED">Đã liên hệ</option>
                        <option value="RESOLVED">Đã xử lý</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

// =========================================================================
// QUẢN LÝ NHÂN SỰ & PHÂN QUYỀN (USERS & STAFF MANAGEMENT)
// =========================================================================
