import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { familyOrders } from "@/server/family";

// GET /api/family/orders?limit=30  (owner: everyone's orders; members: their own)
export const GET = route(async (req: NextRequest) => {
  const u = await requireUser(req);
  return ok({ orders: await familyOrders(u, int(req.nextUrl.searchParams.get("limit"), "limit", 1, 100, 30)) });
});
