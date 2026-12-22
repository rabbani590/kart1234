import type { NextRequest } from "next/server";
import { int, ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { listOrders, placeOrder } from "@/server/orders";
import { settleOpenPayments } from "@/server/payments";

// GET /api/orders?limit=50 -> your orders, newest first, each with live status
export const GET = route(async (req: NextRequest) => {
  const u = await requireUser(req);
  await settleOpenPayments(u);
  return ok({ orders: await listOrders(u, int(req.nextUrl.searchParams.get("limit"), "limit", 1, 200, 50)) });
});

// POST /api/orders
// { items, addressId | address+pincode, payment: {kind, label?}, coupon?, tip?, areaId?, fees?, expectedTotal? }
export const POST = route(async (req: NextRequest) => {
  const u = await requireUser(req);
  return ok({ order: await placeOrder(u, await readJson(req)) }, { status: 201 });
});
