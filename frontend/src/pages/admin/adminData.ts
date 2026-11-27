import type {
  AdminBooking,
  AdminUserItem,
  BookingStatusLabel,
  DepositStatusLabel,
} from "@/types";

export const foodImages = [
  "/menu/30_Cá Bống Kho Tộ.png",
  "/menu/39_Canh Cua Cà Pháo.png",
  "/menu/15_Thịt Rang Cháy Cạnh.png",
  "/menu/28_Gà Hấp Hành Nguyên Con.png",
];

export const dish = (name: string, price: number, quantity: number, image = 0, note?: string): { name: string; price: number; quantity: number; image: string; note?: string } => ({
  name,
  price,
  quantity,
  image: foodImages[image],
  note,
});

export const initialBookings: AdminBooking[] = [
  {
    id: "ANM-20261107-001",
    customer: "Nguyễn Văn Nam",
    phone: "0912 345 678",
    email: "nam.nguyen@email.com",
    date: "07/11/2026",
    time: "11:30",
    guests: 4,
    table: "B03",
    status: "Đã xác nhận",
    deposit: "Đã xác minh",
    note: "Ưu tiên bàn gần cửa sổ.",
    dishes: [dish("Cá kho tộ", 120000, 2), dish("Canh cua rau đay", 85000, 1, 1)],
  },
  {
    id: "ANM-20261107-002",
    customer: "Trần Thị Mai",
    phone: "0987 654 321",
    email: "mai.tran@email.com",
    date: "07/11/2026",
    time: "12:00",
    guests: 6,
    table: "B05",
    status: "Chờ đặt cọc",
    deposit: "Chưa xác minh",
    note: "Sinh nhật, cần bàn yên tĩnh.",
    dishes: [
      dish("Cá kho tộ", 120000, 2),
      dish("Thịt kho tàu", 95000, 1, 2),
      dish("Canh cua rau đay", 85000, 1, 1, "Ít muối"),
    ],
  },
  {
    id: "ANM-20261107-003",
    customer: "Lê Quang Huy",
    phone: "0909 122 466",
    email: "huy.le@email.com",
    date: "07/11/2026",
    time: "18:00",
    guests: 4,
    table: "B07",
    status: "Đã phục vụ",
    deposit: "Không yêu cầu",
    note: "Không gian tầng 1.",
    dishes: [],
  },
  {
    id: "ANM-20261107-004",
    customer: "Phạm Minh Thư",
    phone: "0993 987 654",
    email: "thu.pham@email.com",
    date: "07/11/2026",
    time: "19:00",
    guests: 8,
    table: "B09",
    status: "Chờ đặt cọc",
    deposit: "Chưa xác minh",
    note: "Có 2 trẻ nhỏ.",
    dishes: [
      dish("Gà nướng mật ong", 280000, 1, 3),
      dish("Rau muống xào tỏi", 75000, 2, 1),
      dish("Cơm niêu cháy cạnh", 55000, 4, 2),
    ],
  },
  {
    id: "ANM-20261107-005",
    customer: "Hoàng Gia Bảo",
    phone: "0901 555 888",
    email: "bao.hoang@email.com",
    date: "07/11/2026",
    time: "19:30",
    guests: 2,
    table: "—",
    status: "Đã hủy",
    deposit: "Không yêu cầu",
    note: "Khách đã báo hủy.",
    dishes: [],
  },
  {
    id: "ANM-20261107-006",
    customer: "Đỗ Khánh Linh",
    phone: "0936 222 019",
    email: "linh.do@email.com",
    date: "07/11/2026",
    time: "20:00",
    guests: 4,
    table: "B08",
    status: "No-show",
    deposit: "Đã xác minh",
    note: "Không liên hệ được.",
    dishes: [dish("Thịt kho tàu", 95000, 2, 2), dish("Cơm niêu cháy cạnh", 55000, 2, 0)],
  },
  {
    id: "ANM-20261108-007",
    customer: "Vũ Thu Hà",
    phone: "0978 414 880",
    email: "ha.vu@email.com",
    date: "08/11/2026",
    time: "11:00",
    guests: 5,
    table: "B06",
    status: "Đã xác nhận",
    deposit: "Không yêu cầu",
    note: "Cần ghế trẻ em.",
    dishes: [],
  },
  {
    id: "ANM-20261108-008",
    customer: "Bùi Anh Tuấn",
    phone: "0904 383 611",
    email: "tuan.bui@email.com",
    date: "08/11/2026",
    time: "12:30",
    guests: 2,
    table: "B02",
    status: "Đã phục vụ",
    deposit: "Đã xác minh",
    note: "Đến đúng giờ.",
    dishes: [dish("Cá kho tộ", 120000, 1), dish("Cơm niêu cháy cạnh", 55000, 2, 2)],
  },
  {
    id: "ANM-20261108-009",
    customer: "Ngô Bảo Ngọc",
    phone: "0918 701 352",
    email: "ngoc.ngo@email.com",
    date: "08/11/2026",
    time: "18:30",
    guests: 6,
    table: "B10",
    status: "Đã xác nhận",
    deposit: "Đã xác minh",
    note: "Dị ứng đậu phộng.",
    dishes: [dish("Gà nướng mật ong", 280000, 1, 3), dish("Canh cua rau đay", 85000, 2, 1)],
  },
  {
    id: "ANM-20261108-010",
    customer: "Phan Đức Long",
    phone: "0966 770 221",
    email: "long.phan@email.com",
    date: "08/11/2026",
    time: "19:00",
    guests: 4,
    table: "B04",
    status: "Đã xác nhận",
    deposit: "Không yêu cầu",
    note: "Bàn không hút thuốc.",
    dishes: [],
  },
];

export const initialAdminTables = [
  {
    id: "B01",
    capacity: 2,
    status: "Trống",
    time: "Sẵn sàng",
    booking: "",
    customer: "",
    guests: 0,
  },
  {
    id: "B02",
    capacity: 2,
    status: "Đã hoàn tất",
    time: "12:30 – 14:00",
    booking: "ANM-20261108-008",
    customer: "Bùi Anh Tuấn",
    guests: 2,
  },
  {
    id: "B03",
    capacity: 4,
    status: "Đã đặt",
    time: "11:30 – 13:00",
    booking: "ANM-20261107-001",
    customer: "Nguyễn Văn Nam",
    guests: 4,
  },
  {
    id: "B04",
    capacity: 4,
    status: "Trống",
    time: "Sẵn sàng",
    booking: "",
    customer: "",
    guests: 0,
  },
  {
    id: "B05",
    capacity: 6,
    status: "Đã đặt",
    time: "12:00 – 13:30",
    booking: "ANM-20261107-002",
    customer: "Trần Thị Mai",
    guests: 6,
  },
  {
    id: "B06",
    capacity: 6,
    status: "Trống",
    time: "Sẵn sàng",
    booking: "",
    customer: "",
    guests: 0,
  },
  {
    id: "B07",
    capacity: 4,
    status: "Đang phục vụ",
    time: "18:00 – 19:30",
    booking: "ANM-20261107-003",
    customer: "Lê Quang Huy",
    guests: 4,
  },
  {
    id: "B08",
    capacity: 8,
    status: "Đang phục vụ",
    time: "18:30 – 20:30",
    booking: "ANM-20261107-006",
    customer: "Đỗ Khánh Linh",
    guests: 4,
  },
  {
    id: "B09",
    capacity: 8,
    status: "Đã đặt",
    time: "19:00 – 21:00",
    booking: "ANM-20261107-004",
    customer: "Phạm Minh Thư",
    guests: 8,
  },
  {
    id: "B10",
    capacity: 6,
    status: "Đã hoàn tất",
    time: "17:00 – 18:15",
    booking: "ANM-20261108-009",
    customer: "Ngô Bảo Ngọc",
    guests: 6,
  },
];

export const money = (value: number) => `${value.toLocaleString("vi-VN")}đ`;
export const totalDishValue = (booking: AdminBooking) =>
  booking.dishes.reduce((sum, item) => sum + item.price * item.quantity, 0);


export const initialUsersList: AdminUserItem[] = [
  {
    id: 1,
    username: "admin",
    full_name: "Quản Lý Nhà Hàng An Nam",
    email: "admin@annamquan.info",
    phone: "078 866 1233",
    role: "ADMIN",
    is_active: true,
    created_at: "10/11/2026 08:00",
  },
  {
    id: 2,
    username: "staff",
    full_name: "Thu Ngân / Phục Vụ An Nam",
    email: "staff@annamquan.info",
    phone: "0912 345 678",
    role: "STAFF",
    is_active: true,
    created_at: "10/11/2026 09:15",
  },
];

export interface AnalyticsReportRow {
  period: string;
  bookings: number;
  guests: number;
  confirmed: number;
  served: number;
  canceled: number;
  noShow: number;
}

export const reportRows: AnalyticsReportRow[] = [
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

export function mapApiBookingStatus(raw: string): BookingStatusLabel {
  switch ((raw || "").toUpperCase()) {
    case "CONFIRMED":
    case "RESERVED":
      return "Đã xác nhận";
    case "HOLDING":
      return "Chờ đặt cọc";
    case "OCCUPIED":
    case "COMPLETED":
      return "Đã phục vụ";
    case "CANCELLED":
      return "Đã hủy";
    default:
      return (raw as BookingStatusLabel) || "Chờ đặt cọc";
  }
}

export function mapApiDepositStatus(paymentStatus: string, depositAmount = 0): DepositStatusLabel {
  if ((paymentStatus || "").toUpperCase() === "PAID") return "Đã xác minh";
  if (!depositAmount || depositAmount <= 0) return "Không yêu cầu";
  return "Chưa xác minh";
}

export function mapApiBookingToAdmin(b: any): AdminBooking {
  if (b.customer && b.table && b.status) return b as AdminBooking;
  return {
    id: b.booking_code || String(b.id),
    dbId: b.id,
    customer: b.customer_name || "Khách hàng",
    phone: b.customer_phone || "",
    email: b.customer_email || "",
    date: b.booking_date || "",
    time: b.time_slot || "",
    guests: b.party_size || 2,
    table: b.table_number || `Bàn ${b.table_id || ""}`,
    status: mapApiBookingStatus(b.booking_status),
    deposit: mapApiDepositStatus(b.payment_status, b.deposit_amount),
    note: b.notes || "",
    booking_status: b.booking_status,
    payment_status: b.payment_status,
    base_table_deposit: b.base_table_deposit,
    menu_deposit_amount: b.menu_deposit_amount,
    deposit_amount: b.deposit_amount,
    total_menu_amount: b.total_menu_amount,
    created_at: b.created_at,
    reminder_sent: b.reminder_sent,
    reminder_sent_at: b.reminder_sent_at,
    transaction: b.transaction || null,
    dishes: Array.isArray(b.items)
      ? b.items.map((it: any, idx: number) => ({
          name: it.menu_item_name || it.name || "Món ăn",
          price: it.unit_price || it.price || 0,
          quantity: it.quantity || 1,
          image: it.menu_item_image || foodImages[idx % foodImages.length],
        }))
      : [],
  };
}
