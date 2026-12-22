import { ok, readJson, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { ownerCustomer, setCustomerNote } from "@/server/owner-crm";

// GET /api/owner/customers/:id -> profile, addresses, totals, what they buy most, khata, note, last 50 orders
export const GET = route(async (req: Request, ctx: RouteContext<"/api/owner/customers/[id]">) => {
  const o = await requireOwner(req);
  return ok(await ownerCustomer((await ctx.params).id, o.storeId));
});

// PATCH /api/owner/customers/:id  { note } - the store's private note; blank removes it
export const PATCH = route(async (req: Request, ctx: RouteContext<"/api/owner/customers/[id]">) => {
  const o = await requireOwner(req);
  await ownerCustomer((await ctx.params).id, o.storeId); // their own customer
  return ok({ note: await setCustomerNote((await ctx.params).id, (await readJson(req)).note, o.storeId) });
});
