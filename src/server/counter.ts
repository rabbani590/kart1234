// Walk-in sales billed at the store counter. Prices come from the server's catalogue;
// the bill takes its units off the shelf.
import { catalog } from "./catalog";
import { getStore } from "./db";
import { ApiError, int, str } from "./http";
import type { CounterBill } from "./store/types";

const PAY = ["Cash", "UPI", "Card"] as const;

export async function createCounterBill(body: Record<string, unknown>, cashier: string) {
  const { byId } = await catalog();
  const raw = Array.isArray(body.lines) ? body.lines : [];
  if (!raw.length) throw new ApiError(400, "empty_bill", "Add at least one item to the bill.");
  if (raw.length > 100) throw new ApiError(400, "too_many_items", "Too many lines on one bill (max 100).");
  const merged = new Map<number, number>();
  for (const l of raw as Record<string, unknown>[]) {
    const id = int(l?.productId, "productId", 1, 10_000_000);
    if (!byId.get(id)) throw new ApiError(400, "unknown_product", `Product ${id} is not in the catalogue.`);
    merged.set(id, (merged.get(id) ?? 0) + int(l?.qty, "qty", 1, 999));
  }
  const lines = [...merged].map(([id, qty]) => {
    const p = byId.get(id)!;
    return { productId: id, name: p.name, icon: p.icon, unit: p.unit, price: p.price, mrp: p.mrp, qty };
  });
  const payment = (typeof body.payment === "string" ? body.payment : "Cash") as CounterBill["payment"];
  if (!PAY.includes(payment)) throw new ApiError(400, "bad_payment", "payment must be Cash, UPI or Card.");
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const mrp = lines.reduce((s, l) => s + l.mrp * l.qty, 0);
  const discount = Math.min(int(body.discount, "discount", 0, 100000, 0), subtotal);
  const customer = str(body.customer, "customer", { max: 60, required: false }) || undefined;
  return getStore().createCounterBill((id) => ({
    id,
    at: Date.now(),
    lines,
    subtotal,
    discount,
    total: subtotal - discount,
    saved: mrp - subtotal + discount,
    payment,
    ...(customer ? { customer } : {}),
    cashier,
  }));
}
