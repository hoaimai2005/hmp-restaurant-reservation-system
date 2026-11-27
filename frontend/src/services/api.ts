async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && data?.success !== false) {
    throw new Error(data?.message || `HTTP ${res.status}`);
  }
  return data as T;
}

export const clientApi = {
  getTables: (date: string, slot: string) =>
    requestJson<{ success: boolean; tables: any[]; total: number }>(
      `/api/client/tables?date=${encodeURIComponent(date)}&slot=${encodeURIComponent(slot)}`
    ),

  recommendTables: (payload: {
    booking_date: string;
    time_slot: string;
    guest_count: number;
    preferred_zone?: string;
  }) =>
    requestJson<{
      success: boolean;
      message?: string;
      recommendations?: Array<{ table: any; score: number; reason: string }>;
      best_table?: any;
    }>("/api/client/tables/recommend", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMenu: () =>
    requestJson<{ success: boolean; menu: any[]; count: number }>("/api/client/menu"),

  createBookingHold: (payload: {
    customer_name: string;
    customer_phone: string;
    customer_email: string;
    table_id: number;
    booking_date: string;
    time_slot: string;
    party_size: number;
    notes: string | null;
    items: Array<{ menu_item_id: number; quantity: number }>;
  }) =>
    requestJson<{ success: boolean; booking?: any; payment?: any; message?: string }>(
      "/api/client/bookings",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    ),

  getBookingStatus: (codeOrId: string) =>
    requestJson<{
      success: boolean;
      booking_code: string;
      booking_status: string;
      payment_status: string;
      is_paid: boolean;
      is_verified?: boolean;
      is_expired: boolean;
      remaining_seconds: number;
      transaction?: any;
      booking?: any;
      message?: string;
    }>(`/api/client/bookings/${encodeURIComponent(codeOrId)}/status`, {
      cache: "no-store",
    }),

  searchBookings: (query: string) =>
    requestJson<{ success: boolean; bookings: any[]; count: number }>(
      `/api/client/bookings/search?q=${encodeURIComponent(query)}`
    ),

  cancelBooking: (codeOrId: string, phone: string) =>
    requestJson<{ success: boolean; message?: string; booking?: any }>(
      `/api/client/bookings/${encodeURIComponent(codeOrId)}/cancel`,
      {
        method: "POST",
        body: JSON.stringify({ phone }),
      }
    ),

  rescheduleBooking: (
    codeOrId: string,
    payload: { phone: string; booking_date: string; time_slot: string }
  ) =>
    requestJson<{ success: boolean; message?: string; booking?: any }>(
      `/api/client/bookings/${encodeURIComponent(codeOrId)}/reschedule`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    ),

  verifyPayment: (bookingCode: string) =>
    requestJson<{
      success: boolean;
      paid?: boolean;
      is_expired?: boolean;
      message?: string;
      booking?: any;
      transaction?: any;
    }>("/api/client/payments/verify", {
      method: "POST",
      cache: "no-store",
      body: JSON.stringify({ booking_code: bookingCode }),
    }),

  getReviews: () =>
    requestJson<{ success: boolean; total: number; avg_rating: number; reviews: any[] }>(
      "/api/client/reviews"
    ),

  createReview: (payload: {
    customer_name: string;
    rating: number;
    comment: string;
    booking_code?: string | null;
    area?: string | null;
    favorite_dish?: string | null;
  }) =>
    requestJson<{ success: boolean; review?: any; message?: string }>("/api/client/reviews", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  sendContact: (payload: {
    name: string;
    phone: string;
    email?: string | null;
    topic: string;
    message?: string | null;
  }) =>
    requestJson<{ success: boolean; contact?: any; message?: string }>("/api/client/contact", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const adminApi = {
  me: () =>
    requestJson<{ authenticated: boolean; user: any | null }>("/api/admin/me"),

  login: (username: string, password: string) =>
    requestJson<{ success: boolean; user?: any; message?: string }>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),

  logout: () =>
    requestJson<{ success: boolean }>("/api/admin/logout", { method: "POST" }),

  getBookings: (params?: { date?: string; slot?: string; status?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.date) sp.set("date", params.date);
    if (params?.slot) sp.set("slot", params.slot);
    if (params?.status) sp.set("status", params.status);
    if (params?.q) sp.set("q", params.q);
    const qs = sp.toString();
    return requestJson<{ success: boolean; bookings: any[]; kpi?: any }>(
      `/api/admin/bookings${qs ? `?${qs}` : ""}`
    );
  },

  getBookingDetail: (bookingIdOrCode: string | number) =>
    requestJson<{ success: boolean; booking?: any; message?: string }>(
      `/api/admin/bookings/${encodeURIComponent(String(bookingIdOrCode))}`
    ),

  createBooking: (payload: Record<string, any>) =>
    requestJson<{ success: boolean; booking?: any; message?: string }>("/api/admin/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateBooking: (bookingIdOrCode: string | number, payload: Record<string, any>) =>
    requestJson<{ success: boolean; booking?: any; message?: string }>(
      `/api/admin/bookings/${encodeURIComponent(String(bookingIdOrCode))}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    ),

  updateBookingStatus: (bookingIdOrCode: string | number, status: string) =>
    requestJson<{ success: boolean; booking?: any; message?: string }>(
      `/api/admin/bookings/${encodeURIComponent(String(bookingIdOrCode))}/status`,
      {
        method: "POST",
        body: JSON.stringify({ status }),
      }
    ),

  remindBooking: (bookingId: number, note?: string) =>
    requestJson<{ success: boolean; booking?: any; reminded_at?: string; message?: string }>(
      `/api/admin/bookings/${bookingId}/remind`,
      {
        method: "POST",
        body: JSON.stringify(note ? { note } : {}),
      }
    ),

  getTables: (params?: { date?: string; slot?: string }) => {
    const sp = new URLSearchParams();
    if (params?.date) sp.set("date", params.date);
    if (params?.slot) sp.set("slot", params.slot);
    const qs = sp.toString();
    return requestJson<{
      success: boolean;
      tables: any[];
      total?: number;
      summary?: Record<string, number>;
      meta?: {
        effective_date?: string;
        effective_slot?: string | null;
        current_slot?: string | null;
        timezone?: string;
      };
    }>(
      `/api/admin/tables${qs ? `?${qs}` : ""}`
    );
  },

  createTable: (payload: { table_number: string; area: string; zone: string; capacity: number }) =>
    requestJson<{ success: boolean; table?: any; message?: string }>("/api/admin/tables", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateTable: (tableId: number, payload: Record<string, any>) =>
    requestJson<{ success: boolean; table?: any; message?: string }>(`/api/admin/tables/${tableId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteTable: (tableId: number) =>
    requestJson<{ success: boolean; message?: string }>(`/api/admin/tables/${tableId}`, {
      method: "DELETE",
    }),

  updateTableStatus: (tableId: number, status: string) =>
    requestJson<{ success: boolean; table?: any; message?: string }>(
      `/api/admin/tables/${tableId}/status`,
      {
        method: "POST",
        body: JSON.stringify({ status }),
      }
    ),

  getMenu: () =>
    requestJson<{ success: boolean; menu: any[]; categories: string[] }>("/api/admin/menu"),

  createMenuItem: (payload: Record<string, any>) =>
    requestJson<{ success: boolean; item?: any; message?: string }>("/api/admin/menu", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateMenuItem: (itemId: number, payload: Record<string, any>) =>
    requestJson<{ success: boolean; item?: any; message?: string }>(`/api/admin/menu/${itemId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  deleteMenuItem: (itemId: number) =>
    requestJson<{ success: boolean; message?: string }>(`/api/admin/menu/${itemId}`, {
      method: "DELETE",
    }),

  toggleMenuItem: (itemId: number) =>
    requestJson<{ success: boolean; is_available: boolean; item?: any }>(
      `/api/admin/menu/${itemId}/toggle`,
      { method: "POST" }
    ),

  getStatistics: (period = "30d") =>
    requestJson<{ success: boolean; statistics: any }>(
      `/api/admin/statistics?period=${encodeURIComponent(period)}`
    ),

  getContacts: () =>
    requestJson<{ success: boolean; contacts: any[] }>("/api/admin/contacts"),

  updateContactStatus: (contactId: number, status: string) =>
    requestJson<{ success: boolean; contact?: any; message?: string }>(
      `/api/admin/contacts/${contactId}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }
    ),

  getLogs: () =>
    requestJson<{ success: boolean; logs: any[] }>("/api/admin/logs"),

  getUsers: () =>
    requestJson<{ success: boolean; users: any[]; count: number }>("/api/admin/users"),

  createUser: (payload: Record<string, any>) =>
    requestJson<{ success: boolean; user?: any; message?: string }>("/api/admin/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateUser: (userId: number, payload: Record<string, any>) =>
    requestJson<{ success: boolean; user?: any; message?: string }>(
      `/api/admin/users/${userId}`,
      {
        method: "PUT",
        body: JSON.stringify(payload),
      }
    ),

  deleteUser: (userId: number) =>
    requestJson<{ success: boolean; message?: string }>(`/api/admin/users/${userId}`, {
      method: "DELETE",
    }),
};

export const staffApi = {
  getTables: () =>
    requestJson<{ success: boolean; tables: any[]; summary: any }>("/api/staff/tables"),

  updateTableStatus: (tableId: number, status: string) =>
    requestJson<{ success: boolean; table?: any; message?: string }>(
      `/api/staff/tables/${tableId}/status`,
      {
        method: "POST",
        body: JSON.stringify({ status }),
      }
    ),

  getBookings: () =>
    requestJson<{ success: boolean; bookings: any[] }>("/api/staff/bookings"),

  getPreorders: (date: string, slot = "") =>
    requestJson<{
      success: boolean;
      date: string;
      slot: string;
      booking_count: number;
      dishes: any[];
    }>(
      `/api/staff/preorders?date=${encodeURIComponent(date)}&slot=${encodeURIComponent(slot)}`
    ),

  bookingAction: (
    bookingId: number,
    action: "checkin" | "complete" | "cancel" | "confirm-deposit" | "remind",
    payload?: { note?: string }
  ) =>
    requestJson<{ success: boolean; booking?: any; reminded_at?: string; message?: string }>(
      `/api/staff/bookings/${bookingId}/${action}`,
      {
        method: "POST",
        ...(payload ? { body: JSON.stringify(payload) } : {}),
      }
    ),

  remindBooking: (bookingId: number, note?: string) =>
    requestJson<{ success: boolean; booking?: any; reminded_at?: string; message?: string }>(
      `/api/staff/bookings/${bookingId}/remind`,
      {
        method: "POST",
        body: JSON.stringify(note ? { note } : {}),
      }
    ),

  getMenu: () =>
    requestJson<{ success: boolean; menu: any[]; categories: string[] }>("/api/staff/menu"),
};

