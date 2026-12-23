import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { changeRunningLow, runningLowView } from "@/server/running-low";

const areaOf = (req: Request) => new URL(req.url).searchParams.get("areaId");

// GET /api/me/running-low?areaId=... -> { on, alerts, items: [{ key, name, product, qty, everyDays, lastAt, dueAt }], next, never, learning, started }
export const GET = route(async (req: Request) => ok(await runningLowView(await requireUser(req), areaOf(req))));

// PATCH /api/me/running-low  { on?, alerts?, later?: key, never?: key, again?: key }
export const PATCH = route(async (req: Request) => {
  const u = await requireUser(req);
  await changeRunningLow(u, await readJson(req));
  return ok(await runningLowView(u, areaOf(req)));
});
