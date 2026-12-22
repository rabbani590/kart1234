import { ok, readJson, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { runVoice } from "@/server/owner-voice";

// POST /api/owner/voice/run  { action, heard, requestId } - the action of the choice the owner confirmed -> { id, say, undo? }
export const POST = route(async (req: Request) => {
  const o = await requireOwner(req);
  return ok(await runVoice(o, await readJson(req)));
});
