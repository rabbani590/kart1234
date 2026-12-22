// The customer's receipt for an order, as a PDF. A plain receipt, not a tax invoice: Pakkinti
// Basket has no GST registration, so it shows no GST number and no tax.
import path from "node:path";
import PDFDocument from "pdfkit";
import { translate, translateUnit, type Vars } from "@/lib/i18n/translate";
import { refundOf } from "@/lib/packer";
import { kindInfo, LICENCE_NAME } from "@/lib/shops";
import { SITE_URL } from "@/lib/site";
import { sign, verify } from "./crypto";
import { getStore, type OrderRecord, type UserRecord } from "./db";
import { ApiError } from "./http";
import { statusOf, type Lang } from "./store/types";
import { storeById } from "./stores";

const LINK_MINUTES = 10;

type LinkToken = { kind: "receipt"; sub: string; user: string; exp: number };

/** Receipts are for finished orders: before that the total can still change. */
function checkReady(o: OrderRecord | null): OrderRecord {
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  const s = statusOf(o);
  if (s !== "delivered" && !(s === "cancelled" && o.cancel?.refund)) {
    throw new ApiError(409, "not_ready", s === "cancelled" ? "Nothing was paid for this order, so it has no receipt." : "The receipt is ready once the order is delivered.");
  }
  return o;
}

export async function receiptOrder(user: UserRecord, id: string) {
  return checkReady(await getStore().getOrder(user.id, id));
}

/** A link that opens the receipt without logging in, for the phone app's browser. */
export async function receiptLink(user: UserRecord, id: string, lang: Lang) {
  const o = await receiptOrder(user, id);
  const token = sign({ kind: "receipt", sub: o.id, user: user.id, exp: Date.now() + LINK_MINUTES * 60_000 } satisfies LinkToken);
  return { url: `/api/orders/${encodeURIComponent(o.id)}/receipt?${new URLSearchParams({ ...(lang === "te" ? { lang } : {}), token })}`, expiresIn: LINK_MINUTES * 60 };
}

export async function receiptOrderByLink(token: string, id: string) {
  const t = verify<LinkToken>(token);
  if (t?.kind !== "receipt" || t.sub !== id || !(t.exp > Date.now())) throw new ApiError(401, "link_expired", "This receipt link has expired. Open the receipt again from your order.");
  return checkReady(await getStore().getOrder(t.user, id));
}

/** The money on the receipt. `final` is what the customer paid once refunds are taken off. */
export function receiptRows(o: OrderRecord) {
  const rows: { label: string; vars?: Vars; amount: number; free?: boolean }[] = [
    { label: "Items total", amount: o.subtotal },
    ...(o.pickup ? [] : [{ label: "Delivery charge", amount: o.delivery, free: !o.delivery }]),
    ...(o.handling ? [{ label: "Handling charge", amount: o.handling }] : []),
    ...(o.fees ?? []).map((f) => ({ label: f.label, amount: f.amount })),
    ...(o.discount ? [{ label: "Coupon {code}", vars: { code: o.coupon ?? "" }, amount: -o.discount }] : []),
    ...(o.tip ? [{ label: "Delivery partner tip", amount: o.tip }] : []),
  ];
  const reported = (o.issues ?? []).filter((i) => i.status === "refunded").reduce((n, i) => n + i.refund, 0);
  const packing = o.packRefund ?? Math.min(refundOf(o), o.total);
  const refunds = [
    { label: "Refund for items not sent", amount: packing },
    { label: "Refund for reported items", amount: reported },
    { label: "Refund for the cancelled order", amount: o.cancel?.refund ?? 0 },
  ].filter((r) => r.amount > 0);
  return { rows, total: o.total, refunds, final: o.total - refunds.reduce((n, r) => n + r.amount, 0) };
}

const FONTS = path.join(process.cwd(), "src/server/fonts");
const INK = "#14241B";
const MUTED = "#5F7268";
const GREEN = "#0A7A3C";
const LINE = "#C9D6CE";

const money = (n: number) => `${n < 0 ? "− " : ""}₹${Math.abs(n).toLocaleString("en-IN")}`;
const when = (ms: number) =>
  new Date(ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export async function receiptPdf(o: OrderRecord, lang: Lang): Promise<Buffer> {
  const t = (s: string, v?: Vars) => translate(lang, s, v);
  const seller = o.shop && (await storeById(o.shop.id));
  const kind = seller && kindInfo(seller.kind ?? "")?.licence;
  const licence = seller?.licence && kind ? `${t(LICENCE_NAME[kind])}: ${seller.licence}` : "";
  const doc = new PDFDocument({
    size: "A5",
    margin: 32,
    font: path.join(FONTS, "NotoSansTelugu-Regular.ttf"),
    info: { Title: `Pakkinti Basket receipt ${o.id}`, Author: "Pakkinti Basket" },
  });
  doc.registerFont("text", path.join(FONTS, "NotoSansTelugu-Regular.ttf"));
  doc.registerFont("bold", path.join(FONTS, "NotoSansTelugu-Bold.ttf"));
  const parts: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (b: Buffer) => parts.push(b));
    doc.on("end", () => resolve(Buffer.concat(parts)));
    doc.on("error", reject);
  });

  // Letters the font doesn't have (emoji in a name, other scripts) would print as empty boxes.
  const face = (doc as unknown as { _font: { font: { hasGlyphForCodePoint(cp: number): boolean } } })._font.font;
  const clean = (s: string) => [...s].filter((c) => face.hasGlyphForCodePoint(c.codePointAt(0)!)).join("").replace(/ {2,}/g, " ").trim();

  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  const bottom = () => doc.page.height - doc.page.margins.bottom;
  const room = (h: number) => {
    if (doc.y + h > bottom()) doc.addPage();
  };
  const say = (s: string, { size = 9, color = INK, bold = false, ...rest }: { size?: number; color?: string; bold?: boolean } & PDFKit.Mixins.TextOptions = {}) =>
    doc.font(bold ? "bold" : "text").fontSize(size).fillColor(color).text(clean(s), left, doc.y, { width, ...rest });
  const rule = () => {
    doc.moveTo(left, doc.y + 4).lineTo(left + width, doc.y + 4).lineWidth(0.7).strokeColor(LINE).stroke();
    doc.y += 10;
  };
  /** Text on the left, an amount on the right. */
  const row = (label: string, value: string, { size = 9, color = MUTED, valueColor = INK, bold = false } = {}) => {
    const amount = 90;
    doc.font(bold ? "bold" : "text").fontSize(size);
    const text = clean(label);
    const h = doc.heightOfString(text, { width: width - amount });
    room(h);
    const y = doc.y;
    doc.fillColor(color).text(text, left, y, { width: width - amount });
    doc.fillColor(valueColor).text(clean(value), left + width - amount, y, { width: amount, align: "right" });
    doc.y = y + h + 2;
  };

  say(t("Pakkinti Basket"), { size: 18, bold: true, color: GREEN });
  say(t("Vuyyuru, Andhra Pradesh"), { color: MUTED });
  say(new URL(SITE_URL).host, { color: MUTED });
  doc.y += 8;
  say(t("Order receipt"), { size: 13, bold: true });
  rule();
  row(t("Order id"), `#${o.id}`);
  row(t("Ordered on"), "");
  doc.y -= doc.currentLineHeight(true) + 2;
  say(when(o.placedAt), { align: "right" });
  doc.y += 2;
  const delivered = o.fulfilment?.deliveredAt;
  const status = o.cancelledAt ? t("Cancelled on {date}", { date: when(o.cancelledAt) }) : delivered ? t(o.pickup ? "Collected on {date}" : "Delivered on {date}", { date: when(delivered) }) : t(o.pickup ? "Collected" : "Delivered");
  say(status, { color: o.cancelledAt ? "#B42318" : GREEN, bold: true });
  if (o.shop) {
    doc.y += 4;
    say(t("Sold by"), { color: MUTED });
    say(o.shop.name, { bold: true });
    if (o.shop.address) say(o.shop.address);
    if (licence) say(licence, { color: MUTED });
  }
  doc.y += 4;
  say(t(o.pickup ? "Store pickup" : o.cancelledAt ? "Delivery address" : "Delivered to"), { color: MUTED });
  const who = o.forOther ?? o.contact;
  if (who?.name || who?.phone) say([who.name, who.phone].filter(Boolean).join(" · "), { bold: true });
  say(o.pickup ? [o.pickup.name, o.pickup.address].filter(Boolean).join(", ") : o.address);
  rule();

  for (const l of o.lines) {
    row(t(l.name), money(l.price * l.qty), { color: INK, bold: true });
    say(`${translateUnit(lang, l.unit)} · ${l.qty} × ${money(l.price)}`, { size: 8, color: MUTED });
    const p = o.fulfilment?.lines[l.productId];
    const out = (p?.missing ?? 0) + (p?.sub?.status === "rejected" ? p.sub.qty : 0);
    if (out) say(t("{n} not available, refunded", { n: out }), { size: 8, color: "#B42318" });
    if (p?.sub && p.sub.status !== "rejected") say(`${t("{n} replaced with {name}", { n: p.sub.qty, name: t(p.sub.name) })} (${translateUnit(lang, p.sub.unit)})`, { size: 8, color: MUTED });
    doc.y += 3;
  }
  rule();

  const { rows, total, refunds, final } = receiptRows(o);
  for (const r of rows) row(t(r.label, r.vars), r.free ? t("FREE") : money(r.amount));
  doc.y += 2;
  row(t("Total"), money(total), { size: 12, color: INK, bold: true });
  for (const r of refunds) row(t(r.label), money(-r.amount));
  if (refunds.length) row(t("Total after refunds"), money(final), { size: 12, color: INK, bold: true });
  rule();
  say(`${t("Payment")}: ${t(o.payment)}`);
  if (o.saved > 0 && !o.cancelledAt) say(t("You saved {amount} on this order", { amount: money(o.saved) }), { color: GREEN, bold: true });
  doc.y += 8;
  room(14);
  say(t("Thank you for shopping with Pakkinti Basket."), { color: MUTED, align: "center" });
  doc.end();
  return done;
}
