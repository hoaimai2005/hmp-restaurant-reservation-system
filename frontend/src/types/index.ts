export type UserRole = "ADMIN" | "STAFF";

export interface AuthUser {
  id: number;
  username: string;
  full_name: string;
  role: UserRole;
  email?: string | null;
  phone?: string;
}

export interface TableItem {
  id: number;
  table_number: string;
  area: string;
  capacity: number;
  capacity_label?: string;
  status: "AVAILABLE" | "HOLDING" | "OCCUPIED" | "RESERVED" | "COMPLETED" | "MAINTENANCE";
  slot_effective_status?: string;
  pos_x?: number;
  pos_y?: number;
  width?: number;
  height?: number;
  shape?: "rect" | "round" | string;
  current_booking_id?: number | null;
  current_booking_code?: string | null;
  current_customer_name?: string;
  current_customer_phone?: string;
  current_party_size?: number;
  current_time_slot?: string;
  current_booking_status?: string;
  current_payment_status?: string;
}

export interface ClientMenuItem {
  id: number;
  name: string;
  category: string;
  price: number;
  description: string;
  tag?: string;
  image: string;
  is_available?: boolean;
}

export interface ReservationData {
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  guests: number;
  note: string;
  tableId: string;
  tableNumericId?: number;
  area: string;
}

export type Cart = Record<number, number>;

export type ClientStepPage = 1 | 2 | 3 | 4 | 5;

export type AdminPageKey =
  | "booking"
  | "detail"
  | "tables"
  | "preorders"
  | "menu"
  | "analytics"
  | "users"
  | "logs";

export type BookingStatusLabel =
  | "Chờ đặt cọc"
  | "Đã xác nhận"
  | "Đã hủy"
  | "Đã phục vụ"
  | "No-show";

export type DepositStatusLabel = "Đã xác minh" | "Chưa xác minh" | "Không yêu cầu";

export interface AdminDishItem {
  name: string;
  price: number;
  quantity: number;
  note?: string;
  image: string;
}

export interface AdminBooking {
  id: string;
  dbId?: number;
  customer: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  guests: number;
  table: string;
  status: BookingStatusLabel;
  deposit: DepositStatusLabel;
  note: string;
  dishes: AdminDishItem[];
  booking_status?: string;
  payment_status?: string;
  base_table_deposit?: number;
  menu_deposit_amount?: number;
  deposit_amount?: number;
  total_menu_amount?: number;
  created_at?: string;
  reminder_sent?: boolean;
  reminder_sent_at?: string | null;
  transaction?: PaymentTransactionInfo | null;
  audit_logs?: AuditLogEntry[];
}

export interface PaymentTransactionInfo {
  id: number;
  booking_id: number;
  transaction_code: string;
  provider: string;
  amount: number;
  paid_amount: number;
  status: string;
  is_verified: boolean;
  bank_reference?: string | null;
  verified_at?: string | null;
  created_at?: string;
}

export interface ReviewItem {
  id: number;
  booking_id?: number | null;
  booking_code?: string | null;
  customer_name: string;
  rating: number;
  comment: string;
  area?: string | null;
  favorite_dish?: string | null;
  is_verified: boolean;
  created_at?: string | null;
}

export interface ContactInquiry {
  id: number;
  name: string;
  phone: string;
  email?: string | null;
  topic: string;
  message?: string;
  status: "NEW" | "CONTACTED" | "RESOLVED" | string;
  created_at?: string | null;
}

export interface AdminUserItem {
  id: number;
  username: string;
  email: string;
  phone: string;
  role: UserRole;
  full_name: string;
  is_active: boolean;
  created_at?: string;
}

export interface PreorderOrderDetail {
  booking_code: string;
  table_number: string;
  customer_name: string;
  time_slot: string;
  quantity: number;
  booking_status: string;
}

export interface PreorderDishSummary {
  name: string;
  category: string;
  image_url?: string;
  total_quantity: number;
  orders: PreorderOrderDetail[];
}

export interface AdminStatsResponse {
  period?: string;
  total_tables: number;
  occupied_count: number;
  occupancy_rate: number;
  total_deposit_revenue: number;
  total_food_revenue: number;
  total_guests?: number;
  avg_party_size?: number;
  conversion_rate?: number;
  cancelled_count?: number;
  total_bookings?: number;
  period_bookings?: number;
  generated_at?: string;
  slot_stats: Record<string, number>;
  status_stats: Record<string, number>;
  daily_series?: Array<{ date: string; label: string; bookings: number; guests: number; revenue: number }>;
  weekly_rows?: Array<{
    week: string;
    bookings: number;
    guests: number;
    revenue: number;
    occupancy_rate: number;
    cancel_rate: number;
  }>;
  top_items: Array<{ rank?: number; name: string; category?: string; total_qty: number; total_amount: number }>;
}

export interface AuditLogEntry {
  id: number;
  booking_id: number | null;
  user_id: number | null;
  user_name: string;
  action: string;
  timestamp: string;
  details: string;
}

