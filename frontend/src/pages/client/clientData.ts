import type { ClientMenuItem, ClientStepPage, ReservationData, TableItem } from "@/types";

export const defaultTables: TableItem[] = [
  { id: 1, table_number: "SC-01", area: "Sảnh chính", capacity: 2, status: "AVAILABLE" },
  { id: 2, table_number: "SC-02", area: "Sảnh chính", capacity: 2, status: "AVAILABLE" },
  { id: 3, table_number: "SC-03", area: "Sảnh chính", capacity: 4, status: "AVAILABLE" },
  { id: 4, table_number: "SC-04", area: "Sảnh chính", capacity: 4, status: "AVAILABLE" },
  { id: 5, table_number: "SC-05", area: "Sảnh chính", capacity: 4, status: "AVAILABLE" },
  { id: 6, table_number: "SC-06", area: "Sảnh chính", capacity: 6, status: "AVAILABLE" },
  { id: 7, table_number: "SC-07", area: "Sảnh chính", capacity: 6, status: "AVAILABLE" },
  { id: 8, table_number: "SC-08", area: "Sảnh chính", capacity: 8, status: "AVAILABLE" },
  { id: 9, table_number: "SV-01", area: "Sân vườn", capacity: 4, status: "AVAILABLE" },
  { id: 10, table_number: "SV-02", area: "Sân vườn", capacity: 4, status: "AVAILABLE" },
  { id: 11, table_number: "SV-03", area: "Sân vườn", capacity: 6, status: "AVAILABLE" },
  { id: 12, table_number: "SV-04", area: "Sân vườn", capacity: 6, status: "AVAILABLE" },
  { id: 13, table_number: "SV-05", area: "Sân vườn", capacity: 6, status: "AVAILABLE" },
  { id: 14, table_number: "SV-06", area: "Sân vườn", capacity: 10, status: "AVAILABLE" },
  { id: 15, table_number: "SV-07", area: "Sân vườn", capacity: 10, status: "AVAILABLE" },
  { id: 16, table_number: "SV-08", area: "Sân vườn", capacity: 12, status: "AVAILABLE" },
  { id: 17, table_number: "VIP-01", area: "Phòng VIP", capacity: 8, status: "AVAILABLE" },
  { id: 18, table_number: "VIP-02", area: "Phòng VIP", capacity: 12, status: "AVAILABLE" },
  { id: 19, table_number: "VIP-03", area: "Phòng VIP", capacity: 16, status: "AVAILABLE" },
];

export const BASE_TABLE_DEPOSIT = 100000;

export function calculateDepositBreakdown(totalMenuAmount: number) {
  const menuTotal = Math.max(0, totalMenuAmount || 0);
  const menuDepositAmount = menuTotal > 0 ? Math.round((menuTotal * 0.2) / 1000) * 1000 : 0;
  return {
    baseTableDeposit: BASE_TABLE_DEPOSIT,
    menuDepositAmount,
    totalDeposit: BASE_TABLE_DEPOSIT + menuDepositAmount,
  };
}

export type MenuSuperSection = "food" | "drink";

export const FOOD_CATEGORY_ORDER = [
  "Cơm niêu",
  "Món khai vị",
  "Món rau",
  "Món heo",
  "Món bò",
  "Món gà",
  "Món cá",
  "Tôm sú",
  "Mực",
  "Món canh",
  "Lẩu",
  "Món ăn khác",
] as const;

export const DRINK_CATEGORY_ORDER = [
  "Thức uống / Nước ép",
  "Bia - Rượu",
] as const;

export function isDrinkCategory(category: string): boolean {
  const normalized = category.trim().toLowerCase();
  if (DRINK_CATEGORY_ORDER.some((c) => c.toLowerCase() === normalized)) {
    return true;
  }
  return (
    normalized.includes("thức uống") ||
    normalized.includes("đồ uống") ||
    normalized.includes("nước ép") ||
    normalized.includes("bia") ||
    normalized.includes("rượu") ||
    normalized.includes("trà")
  );
}

export function getCategoryMenuRank(category: string): number {
  const allOrder: readonly string[] = [...FOOD_CATEGORY_ORDER, ...DRINK_CATEGORY_ORDER];
  const idx = allOrder.indexOf(category);
  return idx === -1 ? (isDrinkCategory(category) ? 900 : 450) : idx;
}

export function sortMenuCategories(categories: string[], sectionFilter?: MenuSuperSection): string[] {
  return [...categories]
    .filter((cat) => {
      if (sectionFilter === "food") return !isDrinkCategory(cat);
      if (sectionFilter === "drink") return isDrinkCategory(cat);
      return true;
    })
    .sort((a, b) => getCategoryMenuRank(a) - getCategoryMenuRank(b) || a.localeCompare(b, "vi"));
}

export interface MenuCategoryGroup {
  category: string;
  section: MenuSuperSection;
  items: ClientMenuItem[];
}

export function groupDishesBySectionAndCategory(dishes: ClientMenuItem[]): {
  foodGroups: MenuCategoryGroup[];
  drinkGroups: MenuCategoryGroup[];
  foodCount: number;
  drinkCount: number;
} {
  const byCategory = new Map<string, ClientMenuItem[]>();
  for (const dish of dishes) {
    const cat = dish.category?.trim() || "Món ăn khác";
    const list = byCategory.get(cat) ?? [];
    list.push(dish);
    byCategory.set(cat, list);
  }
  const sortedCats = sortMenuCategories(Array.from(byCategory.keys()));
  const foodGroups: MenuCategoryGroup[] = [];
  const drinkGroups: MenuCategoryGroup[] = [];
  for (const cat of sortedCats) {
    const items = byCategory.get(cat) ?? [];
    if (isDrinkCategory(cat)) {
      drinkGroups.push({ category: cat, section: "drink", items });
    } else {
      foodGroups.push({ category: cat, section: "food", items });
    }
  }
  return {
    foodGroups,
    drinkGroups,
    foodCount: foodGroups.reduce((acc, g) => acc + g.items.length, 0),
    drinkCount: drinkGroups.reduce((acc, g) => acc + g.items.length, 0),
  };
}

export const photos = [
  "/menu/49_Cơm Niêu Cháy.png",
  "/menu/30_Cá Bống Kho Tộ.png",
  "/menu/15_Thịt Rang Cháy Cạnh.png",
  "/menu/40_Canh Cải Cá Rô.png",
  "/menu/7_Rau Muống Xào Tỏi.jpg",
  "/menu/60_An Nam Breeze (Ly).png",
];

export const initialDishes: ClientMenuItem[] = [
  {
    id: 49,
    name: "Cơm Niêu Cháy",
    category: "Cơm niêu",
    price: 35000,
    description: "Cơm niêu đất nung có lớp cháy vàng giòn (Claypot Rice with Crispy Crust).",
    tag: "Đặc sản",
    image: "/menu/49_Cơm Niêu Cháy.png",
  },
  {
    id: 30,
    name: "Cá Bống Kho Tộ",
    category: "Món cá",
    price: 99000,
    description: "Cá bống kho tộ truyền thống (Gobies Fish Braised in Claypot).",
    tag: "Được yêu thích",
    image: "/menu/30_Cá Bống Kho Tộ.png",
  },
  {
    id: 15,
    name: "Thịt Rang Cháy Cạnh",
    category: "Món heo",
    price: 135000,
    description: "Thịt ba chỉ rang cháy cạnh thơm lừng đậm đà.",
    image: "/menu/15_Thịt Rang Cháy Cạnh.png",
  },
  {
    id: 40,
    name: "Canh Cải Cá Rô",
    category: "Món canh",
    price: 115000,
    description: "Canh cải xanh nấu cá rô đồng thanh ngọt.",
    image: "/menu/40_Canh Cải Cá Rô.png",
  },
  {
    id: 7,
    name: "Rau Muống Xào Tỏi (Luộc)",
    category: "Món rau",
    price: 65000,
    description: "Rau muống xào tỏi hoặc luộc giòn xanh.",
    image: "/menu/7_Rau Muống Xào Tỏi.jpg",
  },
  {
    id: 60,
    name: "An Nam Breeze (Ly)",
    category: "Thức uống / Nước ép",
    price: 40000,
    description: "Soda chanh, chanh dây bạc hà thanh mát (Signature An Nam Soda Glass).",
    image: "/menu/60_An Nam Breeze (Ly).png",
  },
];

const vnDateString = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());

export const money = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value)) + "đ";
export const today = vnDateString();
export const makeReference = () =>
  `ANNAM-${vnDateString().replaceAll("-", "")}-${Math.floor(100 + Math.random() * 900)}`;

export const clientStepRoutes: Record<ClientStepPage, string> = {
  1: "/booking",
  2: "/booking/menu",
  3: "/booking/confirm",
  4: "/booking/payment",
  5: "/booking/result",
};

export const pageFromPath = (pathname: string): ClientStepPage => {
  if (pathname.includes("/chon-mon") || pathname.includes("/booking/menu")) return 2;
  if (pathname.includes("/xac-nhan") || pathname.includes("/booking/confirm")) return 3;
  if (pathname.includes("/thanh-toan") || pathname.includes("/booking/payment")) return 4;
  if (
    pathname.includes("/ket-qua") ||
    pathname.includes("/hoan-tat") ||
    pathname.includes("/booking/result") ||
    pathname.includes("/booking/confirmed")
  )
    return 5;
  return 1;
};

export const emptyReservation: ReservationData = {
  name: "",
  phone: "",
  email: "",
  date: today,
  time: "12:00-14:00",
  guests: 2,
  note: "",
  tableId: "",
  area: "Tất cả khu vực",
};

export const demoReservation: ReservationData = {
  name: "Nguyễn Văn An",
  phone: "0912345678",
  email: "an.nguyen@example.com",
  date: today,
  time: "12:00-14:00",
  guests: 4,
  note: "Bàn gần cửa sổ, có ghế trẻ em.",
  tableId: "SV-02",
  tableNumericId: 2,
  area: "Sân vườn",
};

export const times = [
  "08:00-10:00",
  "10:00-12:00",
  "12:00-14:00",
  "14:00-16:00",
  "16:00-18:00",
  "18:00-20:00",
  "20:00-22:00",
];
