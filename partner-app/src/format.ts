import { Linking } from "react-native";

export const rupee = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function ago(ms: number, t: (en: string, vars?: { n: number }) => string = (en, v) => en.replace("{n}", String(v?.n)), now = Date.now()) {
  const min = Math.max(0, Math.floor((now - ms) / 60_000));
  if (min < 1) return t("just now");
  if (min < 60) return t("{n} min ago", { n: min });
  if (min < 24 * 60) return t("{n} h ago", { n: Math.floor(min / 60) });
  const days = Math.floor(min / 1440);
  return days === 1 ? t("yesterday") : days < 60 ? t("{n} days ago", { n: days }) : t("{n} months ago", { n: Math.floor(days / 30) });
}

export const dateTime = (ms: number) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
/** "2026-12-22" -> "Tue 22 Dec" */
export const dayName = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

/** India's date, "2026-12-22" for today. */
const indiaDate = (at: number) => new Date(at + 5.5 * 3_600_000).toISOString().slice(0, 10);
export type Slot = { date: string; window: string };
/** The delivery time a customer picked: "Tomorrow, 9 – 11 AM". */
export function slotLabel(s: Slot, t: (en: string) => string = (x) => x, now = Date.now()) {
  const day = s.date === indiaDate(now) ? t("Today") : s.date === indiaDate(now + 86_400_000) ? t("Tomorrow") : dayName(s.date);
  return `${day}, ${s.window}`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const tenDigits = (p: string) => p.replace(/\D/g, "").slice(-10);
const open = (url: string) => void Linking.openURL(url).catch(() => {});
export const callPhone = (p: string) => open(`tel:+91${tenDigits(p)}`);
export const whatsapp = (p: string) => open(`https://wa.me/91${tenDigits(p)}`);
export const openUrl = open;
