export const rupee = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const signed = (n: number) => `${n < 0 ? "−" : "+"}${rupee(Math.abs(n))}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function time(ms: number) {
  const d = new Date(ms);
  return `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${d.getHours() < 12 ? "AM" : "PM"}`;
}
export function date(ms: number) {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
export const dateTime = (ms: number) => `${date(ms)}, ${time(ms)}`;

export const addressText = (a: { line1: string; area: string; landmark?: string; city: string; pincode: string }) =>
  [a.line1, a.area, a.landmark, `${a.city} ${a.pincode}`].filter(Boolean).join(", ");
