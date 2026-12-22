import type { NextRequest } from "next/server";
import { requireBackupKey, sendBackup } from "@/server/backup";
import { route } from "@/server/http";

export const maxDuration = 300;

// GET /api/backup               (Authorization: Bearer <backup key>) -> every table, gzipped
// GET /api/backup?photosAfter=  the next photos after the given place ("" = from the first)
export const GET = route(async (req: NextRequest) => {
  await requireBackupKey(req);
  return sendBackup(req.nextUrl.searchParams.get("photosAfter"));
});
