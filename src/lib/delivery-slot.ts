// Delivery times a customer can pick instead of "now". Dates and hours are India time.
export type OrderSlot = { date: string; window: string }; // "2026-12-23", "5 – 7 PM"

const WINDOWS = [
  { label: "7 – 9 AM", from: 7 },
  { label: "9 – 11 AM", from: 9 },
  { label: "12 – 2 PM", from: 12 },
  { label: "5 – 7 PM", from: 17 },
  { label: "7 – 9 PM", from: 19 },
];
const DAY_MS = 86_400_000;
const inIndia = (at: number) => new Date(at + 5.5 * 3_600_000); // read it with the UTC getters

/** "2026-12-22" for today, or a number of days later. */
export const slotDate = (now: number, daysLater = 0) => inIndia(now + daysLater * DAY_MS).toISOString().slice(0, 10);

/** Times that haven't started yet on that date: today or tomorrow only. */
export function openWindows(date: string, now: number): string[] {
  if (date === slotDate(now, 1)) return WINDOWS.map((w) => w.label);
  if (date !== slotDate(now)) return [];
  const hour = inIndia(now).getUTCHours();
  return WINDOWS.filter((w) => w.from > hour).map((w) => w.label);
}

/** "Today, 5 – 7 PM", "Tomorrow, 9 – 11 AM" or "23 Dec, 9 – 11 AM". */
export function orderSlotLabel(s: OrderSlot, now: number, t: (en: string) => string = (x) => x) {
  const day =
    s.date === slotDate(now) ? t("Today") : s.date === slotDate(now, 1) ? t("Tomorrow") : new Date(`${s.date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  return `${day}, ${s.window}`;
}
