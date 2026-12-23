import { adminBoxes, saveBoxes } from "@/server/boxes";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await adminBoxes());
});

// PATCH /api/admin/boxes  { kind, boxes } and/or { kidsLists: { snacks?, stationery? } }
export const PATCH = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await saveBoxes(await readJson(req)));
});
