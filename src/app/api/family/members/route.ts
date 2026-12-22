import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { addMember } from "@/server/family";

// POST /api/family/members  { name, phone, relation, limit? }  (owner only; limit = rupees a month)
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ family: await addMember(u, await readJson(req)) }, { status: 201 });
});
