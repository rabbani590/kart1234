import { backupStatus, newBackupKey, stopBackups } from "@/server/backup";
import { ok, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/backup -> is it on, and when did the last one arrive safely?
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await backupStatus());
});

// POST /api/admin/backup -> { key, site } for the Google Drive script. Shown once; older keys stop working.
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await newBackupKey());
});

// DELETE /api/admin/backup - the key stops working
export const DELETE = route(async (req: Request) => {
  await requireAdmin(req);
  await stopBackups();
  return ok(await backupStatus());
});
