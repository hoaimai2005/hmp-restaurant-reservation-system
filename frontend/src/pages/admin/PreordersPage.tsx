import { useMemo, useState } from "react";
import { CalendarDays, Eye, Search, SlidersHorizontal, X } from "lucide-react";
import { Badge, DepositBadge, PageIntro, PaginationBar, StatCard } from "@/components/common";
import type { AdminBooking, AdminUserItem, BookingStatusLabel } from "@/types";
import { initialAdminTables, initialUsersList, money, totalDishValue } from "./adminData";
import { adminApi } from "@/services/api";

export function PreordersPage({
  bookings,
  onOpenBooking,
}: {
  bookings: AdminBooking[];
  onOpenBooking: (b: AdminBooking) => void;
}) {
  const preorderBookings = bookings.filter((b) => b.dishes.length > 0);
  const [selected, setSelected] = useState<AdminBooking | null>(null);
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tất cả booking");
  const [deposit, setDeposit] = useState("Tất cả tiền cọc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const filtered = preorderBookings.filter(
    (b) =>
      `${b.id} ${b.customer}`.toLowerCase().includes(query.toLowerCase()) &&
      (!dateFilter || b.date === dateFilter) &&
      (statusFilter === "Tất cả booking" || b.status === statusFilter) &&
      (deposit === "Tất cả tiền cọc" || b.deposit === deposit),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const dishCount = preorderBookings.reduce(
    (sum, b) => sum + b.dishes.reduce((s, d) => s + d.quantity, 0),
    0,
  );
  const totalValue = preorderBookings.reduce((sum, b) => sum + totalDishValue(b), 0);
  const pendingDeposit = preorderBookings
    .filter((b) => b.deposit === "Chưa xác minh")
    .reduce(
      (sum, b) =>
        sum + (b.deposit_amount ?? 100000 + Math.round((totalDishValue(b) * 0.2) / 1000) * 1000),
      0,
    );
  return (
    <>
      <PageIntro
        title="Quản lý món đặt trước"
        description="Theo dõi món ăn khách đã lựa chọn trước khi đến nhà hàng."
      />
      <div className="stats-grid four">
        <StatCard
          label="Booking có đặt món"
          value={preorderBookings.length}
          note="Theo dữ liệu đặt trước"
          tone="red"
        />
        <StatCard
          label="Tổng số món"
          value={dishCount}
          note="Theo số lượng món"
          tone="purple"
        />
        <StatCard
          label="Tổng giá trị món"
          value={money(totalValue)}
          note="Không phải doanh thu"
          tone="orange"
        />
        <StatCard
          label="Cọc cần xác minh"
          value={money(pendingDeposit)}
          note="100k giữ bàn + 20% món"
          tone="brown"
        />
      </div>
      <section className="card filter-card">
        <div className="filter-title">
          <SlidersHorizontal size={17} />
          <strong>Bộ lọc món đặt trước</strong>
        </div>
        <div className="filters preorder-filters">
          <label className="search-field">
            <Search size={16} />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Mã booking hoặc tên khách..."
            />
          </label>
          <label className="field">
            <CalendarDays size={16} />
            <input type="date" value={dateFilter} onChange={(e) => { setDateFilter(e.target.value); setCurrentPage(1); }} />
          </label>
          <label className="select-field">
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}>
              <option>Tất cả booking</option>
              <option>Đã xác nhận</option>
              <option>Chờ đặt cọc</option>
              <option>Đã phục vụ</option>
            </select>
          </label>
          <label className="select-field">
            <select value={deposit} onChange={(e) => { setDeposit(e.target.value); setCurrentPage(1); }}>
              <option>Tất cả tiền cọc</option>
              <option>Đã xác minh</option>
              <option>Chưa xác minh</option>
            </select>
          </label>
        </div>
      </section>
      <section className="card table-card">
        <div className="card-heading">
          <div>
            <h2>Danh sách món theo booking</h2>
            <p>Mỗi danh sách món được liên kết với một booking</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th className="text-center align-middle">Mã booking</th>
                <th className="text-left align-middle">Khách hàng</th>
                <th className="text-center align-middle">Ngày giờ đến</th>
                <th className="text-center align-middle">Bàn</th>
                <th className="text-left align-middle">Danh sách món</th>
                <th className="text-center align-middle">SL</th>
                <th className="text-center align-middle">Tổng giá trị</th>
                <th className="text-center align-middle">Cọc món 20%</th>
                <th className="text-center align-middle">Tiền cọc</th>
                <th className="text-center align-middle">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {paged.map((b) => {
                const total = totalDishValue(b);
                return (
                  <tr key={b.id}>
                    <td className="text-center align-middle">
                      <strong className="booking-code">{b.id}</strong>
                    </td>
                    <td className="text-left align-middle">{b.customer}</td>
                    <td className="text-center align-middle">
                      {b.date}
                      <small className="block">{b.time}</small>
                    </td>
                    <td className="text-center align-middle">
                      <Badge tone="brown">{b.table}</Badge>
                    </td>
                    <td className="text-left align-middle">
                      <div className="food-stack">
                        {b.dishes.slice(0, 3).map((d) => (
                          <img key={d.name} src={d.image} alt={d.name} />
                        ))}
                        <span>{b.dishes.map((d) => d.name).join(", ")}</span>
                      </div>
                    </td>
                    <td className="text-center align-middle">
                      {b.dishes.reduce((s, d) => s + d.quantity, 0)}
                    </td>
                    <td className="text-center align-middle">
                      <strong>{money(total)}</strong>
                    </td>
                    <td className="text-center align-middle">
                      <strong className="accent">{money(total * 0.2)}</strong>
                    </td>
                    <td className="text-center align-middle">
                      <DepositBadge status={b.deposit} />
                    </td>
                    <td className="text-center align-middle">
                      <button className="table-action" onClick={() => setSelected(b)}>
                        <Eye size={14} /> Xem
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pagedCount={paged.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="booking có đặt món"
        />
      </section>
      {selected && (
        <div className="modal-backdrop" onMouseDown={() => setSelected(null)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span>CHI TIẾT MÓN ĐẶT TRƯỚC</span>
                <h2>{selected.id}</h2>
              </div>
              <button className="icon-button" aria-label="Đóng" onClick={() => setSelected(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-customer">
              <div className="avatar">{selected.customer.split(" ").slice(-1)[0][0]}</div>
              <div>
                <strong>{selected.customer}</strong>
                <span>
                  {selected.date} · {selected.time} · Bàn {selected.table} · {selected.guests} khách
                </span>
              </div>
            </div>
            <div className="modal-dishes">
              {selected.dishes.map((d) => (
                <div key={d.name}>
                  <img src={d.image} alt={d.name} />
                  <div>
                    <strong>{d.name}</strong>
                    <span>
                      {money(d.price)} × {d.quantity}
                      {d.note ? ` · ${d.note}` : ""}
                    </span>
                  </div>
                  <b>{money(d.price * d.quantity)}</b>
                </div>
              ))}
            </div>
            <div className="modal-summary">
              <div>
                <span>Tổng giá trị món</span>
                <strong>{money(totalDishValue(selected))}</strong>
              </div>
              <div>
                <span>Tiền cọc cần thực hiện</span>
                <strong className="accent">
                  {money(
                    selected.deposit_amount ??
                      100000 + Math.round((totalDishValue(selected) * 0.2) / 1000) * 1000,
                  )}
                </strong>
              </div>
              <div>
                <span>Trạng thái xác minh</span>
                <DepositBadge status={selected.deposit} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="icon-button" aria-label="Đóng" onClick={() => setSelected(null)}>
                <X size={18} />
              </button>
              <button
                className="button primary"
                onClick={() => {
                  setSelected(null);
                  onOpenBooking(selected);
                }}
              >
                Xem booking đầy đủ
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const reportRows = [
  {
    period: "01/11 – 07/11",
    bookings: 68,
    guests: 286,
    confirmed: 50,
    served: 46,
    canceled: 5,
    noShow: 4,
  },
  {
    period: "08/11 – 14/11",
    bookings: 76,
    guests: 302,
    confirmed: 58,
    served: 54,
    canceled: 10,
    noShow: 4,
  },
  {
    period: "15/11 – 21/11",
    bookings: 71,
    guests: 296,
    confirmed: 52,
    served: 48,
    canceled: 7,
    noShow: 5,
  },
  {
    period: "22/11 – 30/11",
    bookings: 71,
    guests: 285,
    confirmed: 54,
    served: 50,
    canceled: 6,
    noShow: 3,
  },
];

