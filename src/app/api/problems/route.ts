import { ok, readJson, route } from "@/server/http";
import { reportFromBrowser } from "@/server/problems";

// POST /api/problems { place, message } - sent by src/lib/report-problem.ts when a page breaks.
export const POST = route(async (req: Request) => {
  await reportFromBrowser(req, await readJson(req));
  return ok({ ok: true });
});
