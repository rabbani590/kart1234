import { Linking } from "react-native";

export const rupee = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function ago(ms: number, now = Date.now()) {
  const min = Math.max(0, Math.floor((now - ms) / 60_000));
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  const days = Math.floor(min / 1440);
  return days === 1 ? "yesterday" : days < 60 ? `${days} days ago` : `${Math.floor(days / 30)} months ago`;
}

export const dateTime = (ms: number) => new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
/** "2026-12-22" -> "Tue 22 Dec" */
export const dayName = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const tenDigits = (p: string) => p.replace(/\D/g, "").slice(-10);
const open = (url: string) => void Linking.openURL(url).catch(() => {});
export const callPhone = (p: string) => open(`tel:+91${tenDigits(p)}`);
export const whatsapp = (p: string) => open(`https://wa.me/91${tenDigits(p)}`);
export const openUrl = open;
