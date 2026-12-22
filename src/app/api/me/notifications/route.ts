import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { listNotifications, parseLang } from "@/server/notify";

// GET /api/me/notifications?limit=30&before=<nextBefore>&lang=en|te -> { unread, notifications, nextBefore }
export const GET = route(async (req: NextRequest) => {
  const u = await requireUser(req);
  const s = req.nextUrl.searchParams;
  const before = int(s.get("before"), "before", 0, Number.MAX_SAFE_INTEGER, 0) || undefined;
  return ok(await listNotifications(u, { limit: int(s.get("limit"), "limit", 1, 100, 30), before, lang: parseLang(s.get("lang")) }));
});
