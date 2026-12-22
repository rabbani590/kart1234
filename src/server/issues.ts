// Problem reports after delivery (missing, damaged, wrong or expired items).
// Every refund waits for the store owner or the admin to approve it (answerRefund in owner-shop.ts).
import { stepStartedAt, type Issue, type IssueKind } from "@/lib/orders";
import { lineOf, lineRefund, notSent } from "@/lib/packer";
import { MAX_LINE_ID } from "@/lib/shops";
import { withPhotos } from "./complaints";
import { ApiError, int, str } from "./http";
import { getStore, newId, type UserRecord } from "./db";
import { toApiOrder } from "./orders";
import { statusOf } from "./store/types";

export const REPORT_HOURS = 48;
const KINDS: IssueKind[] = ["missing", "damaged", "wrong", "expired"];

export async function reportIssue(user: UserRecord, orderId: string, body: Record<string, unknown>) {
  const productId = int(body.productId, "productId", 1, MAX_LINE_ID);
  const qty = int(body.qty, "qty", 1, 99, 1);
  const kind = str(body.kind, "kind", { max: 20 }) as IssueKind;
  if (!KINDS.includes(kind)) throw new ApiError(400, "bad_field", `kind must be one of: ${KINDS.join(", ")}.`);
  const note = str(body.note, "note", { max: 300, required: false });
  return withPhotos(user.id, body.photos, async (photos) => {
    const now = Date.now();
    let issue: Issue | undefined;
    const order = await getStore().changeOrder(orderId, user.id, (o) => {
      if (statusOf(o) !== "delivered") throw new ApiError(409, "not_delivered", "You can report a problem once the order is delivered.");
      if (now - stepStartedAt(o, 3) > REPORT_HOURS * 3600_000) throw new ApiError(409, "too_late", `Problems can be reported within ${REPORT_HOURS} hours of delivery.`);
      const line = o.lines.find((l) => l.productId === productId);
      if (!line) throw new ApiError(400, "bad_field", "That item is not in this order.");
      const issues = o.issues ?? [];
      const mine = issues.filter((i) => i.productId === productId);
      // What was missing at packing is already refunded, so it can't be claimed again.
      const packed = o.packRefund === undefined ? { picked: 0 } : lineOf(o.fulfilment, productId);
      const left = line.qty - notSent(packed) - mine.reduce((n, i) => n + i.qty, 0);
      if (qty > left) throw new ApiError(409, "already_reported", left ? `Only ${left} of this item can still be reported.` : "This item was already reported or refunded.");
      const claimed = issues.reduce((n, i) => n + i.refund, 0);
      const lineLeft = line.price * line.qty - lineRefund(line, packed) - mine.reduce((n, i) => n + i.refund, 0);
      const refund = Math.max(0, Math.min(line.price * qty, lineLeft, o.total - (o.packRefund ?? 0) - claimed)); // never more than was paid
      issue = { id: newId("iss"), productId, qty, kind, ...(note ? { note } : {}), photo: photos.length > 0 || body.photo === true, ...(photos.length ? { photos } : {}), at: now, refund, status: "review" };
      return { order: { ...o, issues: [...issues, issue] } };
    });
    if (!order) throw new ApiError(404, "not_found", "Order not found.");
    return { issue: issue!, order: toApiOrder(order, now) };
  });
}
