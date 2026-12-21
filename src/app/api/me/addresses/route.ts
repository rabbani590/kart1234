import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { addAddress } from "@/server/users";

// GET /api/me/addresses
export const GET = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ addresses: u.addresses });
});

// POST /api/me/addresses  { label, name, phone, line1, area, landmark?, city, state?, pincode, isDefault? }
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ address: await addAddress(u, await readJson(req)) }, { status: 201 });
});
