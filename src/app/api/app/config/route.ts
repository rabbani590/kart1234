import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { appConfig } from "@/server/app-config";

// GET /api/app/config?platform=ios|android&version=1.0.0 -> update, maintenance, store rules, links
export const GET = route(async (req: NextRequest) => {
  const s = req.nextUrl.searchParams;
  return ok(await appConfig(s.get("platform"), s.get("version")));
});
