import { confirmBackup, requireBackupKey } from "@/server/backup";
import { ok, readJson, route, str } from "@/server/http";

// POST /api/backup/confirm { sha256 } - the file was saved and read back; is it complete?
export const POST = route(async (req: Request) => {
  await requireBackupKey(req);
  return ok(await confirmBackup(str((await readJson(req)).sha256, "sha256", { max: 64 })));
});
