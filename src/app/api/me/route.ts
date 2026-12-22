import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { deleteAccount } from "@/server/account";
import { clearSessionCookie, publicMe, requireUser } from "@/server/auth";
import { updateProfile } from "@/server/users";

// GET /api/me -> { user, addresses }
export const GET = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ user: await publicMe(u), addresses: u.addresses });
});

// PATCH /api/me  { name?, email? }
export const PATCH = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ user: await updateProfile(u, await readJson(req)) });
});

// DELETE /api/me?confirm=true  (add forfeitWallet=true when there is wallet money left)
export const DELETE = route(async (req: NextRequest) => {
  const u = await requireUser(req);
  const s = req.nextUrl.searchParams;
  await deleteAccount(u, { confirm: s.get("confirm") === "true", forfeitWallet: s.get("forfeitWallet") === "true" });
  await clearSessionCookie();
  return ok({ ok: true });
});
