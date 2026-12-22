import { ok, readJson, route, str } from "@/server/http";
import { listProblems, solveProblems } from "@/server/problems";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/problems -> { problems } newest first
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ problems: await listProblems() });
});

// POST /api/admin/problems { id? } - marks one problem as solved, or all of them without an id
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  const id = str((await readJson(req)).id, "id", { required: false });
  return ok({ problems: await solveProblems(id || null) });
});
