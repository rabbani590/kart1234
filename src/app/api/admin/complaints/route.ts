import type { NextRequest } from "next/server";
import { adminComplaints } from "@/server/complaints";
import { int, ok, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/complaints?status=open|answered|closed&userId=&limit=  -> { complaints, counts }
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  const q = req.nextUrl.searchParams;
  return ok(await adminComplaints({ status: q.get("status"), userId: q.get("userId"), limit: int(q.get("limit"), "limit", 1, 200, 100) }));
});
