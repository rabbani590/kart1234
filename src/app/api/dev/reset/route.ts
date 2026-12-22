import { sameText } from "@/server/crypto";
import { ApiError, ok, route } from "@/server/http";
import { getStore } from "@/server/db";

// POST /api/dev/reset  (header x-reset-key: $KART_RESET_KEY) -> back to the dummy data.
// Off unless KART_RESET_KEY is set (or while running `next dev`).
export const POST = route(async (req: Request) => {
  const key = process.env.KART_RESET_KEY;
  const allowed = key ? sameText(req.headers.get("x-reset-key") ?? "", key) : process.env.NODE_ENV === "development";
  if (!allowed) throw new ApiError(403, "forbidden", "Reset is turned off.");
  await getStore().reset();
  return ok({ ok: true });
});
