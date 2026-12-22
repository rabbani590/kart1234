import { ok, readJson, route } from "@/server/http";
import { addPaper, paperFile, removePaper, requireApplicant } from "@/server/partners";

type Ctx = RouteContext<"/api/partner/papers/[kind]">;

// GET /api/partner/papers/:kind -> { type, data }: the person's own photo as base64
export const GET = route(async (req: Request, ctx: Ctx) => {
  const f = await paperFile(await requireApplicant(req), (await ctx.params).kind);
  return ok({ type: f.type, data: f.data.toString("base64") });
});

// PUT /api/partner/papers/:kind  { data: base64 }: adds or replaces one photo
export const PUT = route(async (req: Request, ctx: Ctx) => {
  const a = await requireApplicant(req);
  return ok({ application: await addPaper(a, (await ctx.params).kind, (await readJson(req)).data) });
});

export const DELETE = route(async (req: Request, ctx: Ctx) => {
  const a = await requireApplicant(req);
  return ok({ application: await removePaper(a, (await ctx.params).kind) });
});
