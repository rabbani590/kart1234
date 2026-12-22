import type { NextRequest } from "next/server";
import { listChanges } from "@/server/changes";
import { int, ok, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/changes?kind=price|product|setting|town|store|promotion&q=&after=&limit=50
// -> { changes: [{ at, by, kind, what, fields: [{ field, from, to }] }], next }  newest first; send next as after
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  const s = req.nextUrl.searchParams;
  return ok(await listChanges({ kind: s.get("kind"), search: s.get("q"), after: s.get("after"), limit: int(s.get("limit"), "limit", 1, 200, 50) }));
});
