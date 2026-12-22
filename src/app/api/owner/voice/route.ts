import { ok, readJson, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { planVoice, voiceHome } from "@/server/owner-voice";

// GET /api/owner/voice -> { examples, hints: item names for the phone's speech recognition, log: what voice changed before }
export const GET = route(async (req: Request) => ok(await voiceHome(await requireOwner(req))));

// POST /api/owner/voice  { text } or { texts: [best guess, second guess...] } -> what it means. Changes nothing.
export const POST = route(async (req: Request) => {
  const o = await requireOwner(req);
  return ok(await planVoice(o, await readJson(req)));
});
