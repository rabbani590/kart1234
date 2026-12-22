import type { NextRequest } from "next/server";
import { ok, readJson, route, str } from "@/server/http";
import { requireUser } from "@/server/auth";
import { getStore } from "@/server/db";
import { registerDevice } from "@/server/notify";

// POST /api/me/devices  { token, platform: ios|android|web, lang?: en|te, offers?, appVersion? }
// Call after login and whenever Firebase gives the app a new token.
export const POST = route(async (req: NextRequest) => {
  const u = await requireUser(req);
  return ok({ device: await registerDevice(u, await readJson(req)) }, { status: 201 });
});

// DELETE /api/me/devices?token=...  (call before logging out, so this phone stops getting pushes)
export const DELETE = route(async (req: NextRequest) => {
  const u = await requireUser(req);
  await getStore().removeDevice(u.id, str(req.nextUrl.searchParams.get("token"), "token", { max: 4096 }));
  return ok({ ok: true });
});
