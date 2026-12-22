import { ok, readJson, route } from "@/server/http";
import { changePassword, requireOwner } from "@/server/owner";

// POST /api/owner/password  { current, next } -> { token, expiresIn, owner, store, mustChangePassword: false }
// Every other phone with this login is signed out; this one gets the new token (and cookie).
export const POST = route(async (req: Request) => {
  const o = await requireOwner(req, { temporaryOk: true });
  const b = await readJson(req);
  return ok(await changePassword(req, o, b.current, b.next));
});
