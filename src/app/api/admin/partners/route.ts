import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { listApplications } from "@/server/partners";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/partners?status=submitted|changes|approved|rejected -> { applications, counts }
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  return ok(await listApplications(req.nextUrl.searchParams.get("status")));
});
