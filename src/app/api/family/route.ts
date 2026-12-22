import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { createFamily, getFamily, updateFamily } from "@/server/family";

// GET /api/family -> { family } or { family: null }
export const GET = route(async (req: Request) => ok({ family: await getFamily(await requireUser(req)) }));

// POST /api/family  { name, myName?, members?: [{name, phone, relation, limit?}] }
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ family: await createFamily(u, await readJson(req)) }, { status: 201 });
});

// PATCH /api/family  { name?, homeAddress?, newCode?: true }  (owner only)
export const PATCH = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ family: await updateFamily(u, await readJson(req)) });
});
