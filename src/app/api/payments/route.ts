import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { startPayment } from "@/server/payments";

// POST /api/payments  { purpose: "order", order: {same body as POST /api/orders, without payment} }
//                     { purpose: "wallet" | "khata", amount }
// -> { payment }: open payment.payUrl in a browser, then GET /api/payments/:id until it is settled
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ payment: await startPayment(u, await readJson(req)) }, { status: 201 });
});
