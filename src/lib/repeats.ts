// Repeating deliveries: the same things every morning (milk, eggs), or a restaurant's tiffin every
// day. Rules shared by the website and the server. Dates are India's, like "2026-12-24".
import { slotDate } from "@/lib/delivery-slot";
import type { ShopItemView } from "@/lib/shops";
import type { GeoPoint } from "@/lib/types";

export type Meal = "lunch" | "dinner";
export const MEALS: Meal[] = ["lunch", "dinner"];

export type RepeatWindow = { label: string; from: number; meal?: Meal };
/** Pakkinti Basket's own products. */
export const DAILY_WINDOWS: RepeatWindow[] = [
  { label: "6 – 7 AM", from: 6 },
  { label: "7 – 9 AM", from: 7 },
  { label: "5 – 7 PM", from: 17 },
];
/** Dishes a restaurant offers as a tiffin. */
export const MEAL_WINDOWS: Record<Meal, RepeatWindow> = {
  lunch: { label: "12 – 2 PM", from: 12, meal: "lunch" },
  dinner: { label: "7 – 9 PM", from: 19, meal: "dinner" },
};
export const windowOf = (label: string) => [...DAILY_WINDOWS, ...Object.values(MEAL_WINDOWS)].find((w) => w.label === label);

/** The evening before, at this hour, the order for a day is made. Until then the day can be changed. */
export const CUTOFF_HOUR = 20;
/** Until this hour the store can still put missing stock on the shelf. */
export const FINAL_HOUR = 22;
export const MAX_REPEATS = 10; // for one customer

const HOUR = 3_600_000;
const IST = 5.5 * HOUR;

/** That hour of that day in India, as epoch ms. */
export const istTime = (date: string, hour: number) => Date.parse(`${date}T00:00:00Z`) - IST + hour * HOUR;
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 24 * HOUR).toISOString().slice(0, 10);
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
export const isDate = (v: unknown): v is string => typeof v === "string" && /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && addDays(v, 0) === v;
/** The first day that can still be planned: tomorrow, or the day after once tomorrow's orders are being made. */
export const firstOpenDay = (now: number) => slotDate(now + (24 - CUTOFF_HOUR) * HOUR, 1);

export type RepeatDay = {
  state: "making" | "ordered" | "skipped" | "missed";
  at: number;
  orderId?: string;
  why?: string; // missed: the reason, in words for the customer
};

/** A repeating delivery, as its customer sees it. */
export type RepeatPlan = {
  id: string;
  createdAt: number;
  kind: "daily" | "tiffin";
  shopId?: string; // tiffin: the restaurant
  items: Record<number, number>; // like a cart
  weekdays: number[]; // 0 = Sunday
  window: string;
  from: string; // the first day
  until?: string; // the last day; left out: until the customer stops it
  to: { text: string; name: string; phone: string; pincode: string; spot?: GeoPoint }; // where to, as it was picked
  areaId: string;
  note?: string;
  total: number; // of one day, as the customer last saw it
  pause?: { from: string; until?: string; why?: string }; // until: the day it starts again
  resumedAt?: number;
  stoppedAt?: number;
  days: Record<string, RepeatDay>;
};

/** Nothing recorded yet: does this day want a delivery? */
export function wants(r: Pick<RepeatPlan, "weekdays" | "from" | "until" | "pause">, date: string) {
  if (date < r.from || (r.until && date > r.until) || !r.weekdays.includes(weekday(date))) return false;
  return !(r.pause && date >= r.pause.from && (!r.pause.until || date < r.pause.until));
}

/** One day as the customer sees it. */
export type DayView = {
  date: string;
  state: "planned" | "ordered" | "delivered" | "skipped" | "missed" | "cancelled" | "paused" | "off";
  orderId?: string;
  total?: number; // what the order costs or cost
  why?: string;
  can?: "skip" | "undo";
};

/** GET /api/me/repeats */
export type RepeatView = {
  id: string;
  kind: "daily" | "tiffin";
  shop: { id: string; name: string } | null;
  lines: { productId: number; name: string; unit: string; icon: string; photo?: string; price: number; qty: number }[];
  weekdays: number[];
  window: string;
  from: string;
  until: string | null;
  ended: boolean;
  to: RepeatPlan["to"];
  note: string;
  bill: { subtotal: number; delivery: number; fees: { label: string; amount: number }[]; total: number } | null; // of one day at today's prices
  problem: string | null; // why it can't be delivered as it is
  pause: { from: string; until: string | null; why: string | null } | null;
  days: DayView[]; // the coming two weeks
  past: DayView[]; // newest first
  month: { delivered: number; paid: number }; // this calendar month
};

/** GET /api/repeats/options */
export type RepeatOptions = {
  firstDay: string;
  cutoffHour: number;
  windows: string[];
  meals: { meal: Meal; window: string }[];
  daily: { id: number; name: string; unit: string; icon: string; price: number }[];
  tiffins: { shop: { id: string; name: string; logo: string; icon: string; rating: number; ratingCount: number }; items: ShopItemView[] }[];
};

// ---------- Words both the website and the app show ----------

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** "Every day", "Every day except Sun" or "Mon, Wed, Fri". */
export function weekdaysText(days: number[], t: (en: string, vars?: Record<string, string | number>) => string) {
  if (days.length === 7) return t("Every day");
  const off = EVERY_DAY.filter((d) => !days.includes(d));
  if (off.length <= 2) return t("Every day except {days}", { days: off.map((d) => t(WEEKDAYS[d])).join(", ") });
  return days.map((d) => t(WEEKDAYS[d])).join(", ");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Tomorrow" or "Fri, 25 Dec". */
export function dayText(date: string, now: number, t: (en: string) => string) {
  if (date === slotDate(now)) return t("Today");
  if (date === slotDate(now, 1)) return t("Tomorrow");
  return `${t(WEEKDAYS[weekday(date)])}, ${Number(date.slice(8))} ${t(MONTHS[Number(date.slice(5, 7)) - 1])}`;
}

export const DAY_STATES: Record<DayView["state"], { icon: string; label: string }> = {
  planned: { icon: "✓", label: "Coming" },
  ordered: { icon: "📦", label: "Order made" },
  delivered: { icon: "✅", label: "Delivered" },
  skipped: { icon: "–", label: "Skipped" },
  missed: { icon: "✕", label: "No delivery" },
  cancelled: { icon: "✕", label: "Cancelled" },
  paused: { icon: "⏸", label: "Paused" },
  off: { icon: "✕", label: "Store is off" },
};

/** One of the coming days, as a store sees it (GET /api/owner/coming). Riders get no customers. */
export type ComingDay = {
  date: string;
  off: boolean; // the store doesn't deliver on this day
  made: boolean; // the evening before has passed: the orders are being made or are there
  windows: {
    window: string;
    deliveries: number;
    items: { productId: number; name: string; unit: string; icon: string; qty: number; stock: number | null }[]; // stock null: not counted
    areas: { name: string; deliveries: number }[];
    customers?: { name: string; phone: string; area: string; items: string; orderId: string | null }[];
  }[];
};
