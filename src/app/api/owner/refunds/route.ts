import { ok, route } from "@/server/http";
import { refundRequests } from "@/server/owner-shop";
import { requireOwner } from "@/server/owner";

// GET /api/owner/refunds -> { requests }  (problem reports waiting for an answer, oldest first)
export const GET = route(async (req: Request) => {
  const o = await requireOwner(req);
  return ok({ requests: await refundRequests(o.storeId) });
});
