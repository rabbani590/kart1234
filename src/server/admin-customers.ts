// Admin page for customers: every shop's orders, the store's note, ratings, and stopping
// someone from ordering. The numbers are the owner app's (owner-crm.ts), for all shops together.
import { blockedCustomers, setBlocked } from "./blocked";
import { logChange } from "./changes";
import { ApiError, str } from "./http";
import { ownerCustomer, ownerCustomers, setCustomerNote } from "./owner-crm";
import { storeReviews } from "./reviews";

export async function adminCustomers(q: Omit<Parameters<typeof ownerCustomers>[0], "storeId">) {
  const [r, blocked] = await Promise.all([ownerCustomers(q), blockedCustomers()]);
  return { ...r, customers: r.customers.map((c) => ({ ...c, blocked: !!blocked[c.id] })) };
}

export async function adminCustomer(id: string) {
  const c = await ownerCustomer(id);
  const [blocked, { reviews }] = await Promise.all([blockedCustomers(), storeReviews({ userId: id, limit: 50, offset: 0 })]);
  return { ...c, blocked: blocked[id] ?? null, reviews };
}

/** { note?, blocked?, reason? } */
export async function editCustomer(id: string, body: Record<string, unknown>) {
  const { blocked } = body;
  if (blocked !== undefined && typeof blocked !== "boolean") throw new ApiError(400, "bad_field", "blocked must be true or false.");
  await ownerCustomer(id); // 404 for an unknown customer
  if (body.note !== undefined) await setCustomerNote(id, body.note);
  if (blocked !== undefined) {
    const was = !!(await blockedCustomers())[id];
    await setBlocked(id, blocked ? str(body.reason, "reason", { max: 200 }) : null);
    if (was !== blocked) await logChange({ kind: "setting", what: "Customer stopped from ordering", ref: id, fields: [{ field: "blocked", from: was, to: blocked }] });
  }
  return adminCustomer(id);
}
