import { ok, readJson, route, str } from "@/server/http";
import { requireUser } from "@/server/auth";
import { joinFamily } from "@/server/family";

// POST /api/family/join  { code }  (the owner must have added your phone number first)
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  const { code } = await readJson(req);
  return ok({ family: await joinFamily(u, str(code, "code", { max: 40 })) });
});
