// Picking details on the server: what the packer picked, what was missing and which
// replacements were offered, and the customer's answer to each replacement.
import type { Fulfilment, PackLine } from "@/lib/orders";
import { SUB_REPLY_SECONDS } from "@/lib/packer";
import { shopIdOf } from "@/lib/shops";
import { getStore, type UserRecord } from "./db";
import { ApiError } from "./http";
import { inShop, toApiOrder } from "./orders";
import { release } from "./together";
import { productLookup } from "./shop-items";
import { isOpen, statusOf, storeIdOf } from "./store/types";

const n = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 0 ? Math.min(v as number, max) : 0);

/**
 * Packer (or admin) sends the picking state: { lines: { [productId]: { picked, missing?, sub? } }, bags? }.
 * sub = { productId, qty } offers a replacement; name and price come from the catalogue.
 * A replacement keeps the customer's answer; a new or changed one waits for an answer.
 */
export async function savePacking(id: string, body: Record<string, unknown>, staffId: string, storeId?: string) {
  const lines = body.lines && typeof body.lines === "object" ? (body.lines as Record<string, Record<string, unknown>>) : null;
  if (!lines) throw new ApiError(400, "bad_lines", "Send lines: { [productId]: { picked, missing?, sub? } }.");
  await release(id, { storeId });
  const seller = await getStore().findOrder(id);
  const find = await productLookup(Object.values(lines).map((l) => Number((l?.sub as { productId?: unknown } | undefined)?.productId)).filter(Number.isInteger), seller ? storeIdOf(seller) : undefined);
  const now = Date.now();
  const o = await getStore().changeOrder(id, null, (o) => {
    if (!inShop(o, storeId)) throw new ApiError(404, "not_found", "Order not found.");
    const st = statusOf(o);
    if (!isOpen(st) || st === "out") throw new ApiError(409, "order_closed", `This order is ${st}; packing can't change now.`);
    const f: Fulfilment = { lines: {}, ...o.fulfilment, packer: o.fulfilment?.packer ?? staffId };
    const next: Record<number, PackLine> = { ...f.lines };
    for (const [pidText, raw] of Object.entries(lines)) {
      const pid = Number(pidText);
      const line = o.lines.find((l) => l.productId === pid);
      if (!line || !raw || typeof raw !== "object") throw new ApiError(400, "bad_lines", `Product ${pidText} is not in this order.`);
      const pl: PackLine = { picked: n(raw.picked, line.qty), ...(raw.missing ? { missing: n(raw.missing, line.qty) } : {}) };
      const s = raw.sub as Record<string, unknown> | undefined | null;
      if (s && typeof s === "object") {
        const sp = find(Number(s.productId));
        if (sp?.rx) throw new ApiError(409, "needs_prescription", "A prescription medicine can't be a replacement.");
        if (!sp || shopIdOf(sp.id) !== shopIdOf(pid)) throw new ApiError(400, "bad_lines", "The replacement product is not in the catalogue.");
        const old = f.lines[pid]?.sub;
        const same = old && old.productId === sp.id && old.qty === n(s.qty, line.qty);
        // The packer may only settle an unanswered replacement after the wait.
        const timedOut = s.status === "rejected" && old?.status === "pending" && now - (old.askedAt ?? now) >= SUB_REPLY_SECONDS * 1000;
        pl.sub = same
          ? { ...old, ...(timedOut ? { status: "rejected" as const } : {}) }
          : { productId: sp.id, name: sp.name, icon: sp.icon, unit: sp.unit, qty: Math.max(1, n(s.qty, line.qty)), price: sp.price, status: "pending", askedAt: now };
      }
      if (pl.picked + (pl.missing ?? 0) + (pl.sub?.qty ?? 0) > line.qty) throw new ApiError(400, "bad_lines", `More than ${line.qty} handled for ${line.name}.`);
      next[pid] = pl;
    }
    const bags = body.bags === undefined ? f.bags : n(body.bags, 20) || undefined;
    return { order: { ...o, fulfilment: { ...f, lines: next, ...(bags ? { bags } : {}), startedAt: f.startedAt ?? now } } };
  });
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  return toApiOrder(o, now, true);
}

/** Customer approves or declines a replacement while the order is being packed. */
export async function answerReplacement(user: UserRecord, id: string, productId: number, approve: unknown) {
  if (typeof approve !== "boolean") throw new ApiError(400, "bad_field", "approve must be true or false.");
  const now = Date.now();
  const o = await getStore().changeOrder(id, user.id, (o) => {
    const pl = o.fulfilment?.lines[productId];
    if (!pl?.sub) throw new ApiError(404, "not_found", "No replacement was offered for this item.");
    if (pl.sub.status !== "pending") throw new ApiError(409, "already_answered", "This replacement was already settled.");
    if (o.packRefund !== undefined || o.cancelledAt) throw new ApiError(409, "order_closed", "This order is already packed.");
    const lines = { ...o.fulfilment!.lines, [productId]: { ...pl, sub: { ...pl.sub, status: approve ? ("approved" as const) : ("rejected" as const) } } };
    return { order: { ...o, fulfilment: { ...o.fulfilment!, lines } } };
  });
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  return toApiOrder(o, now);
}
