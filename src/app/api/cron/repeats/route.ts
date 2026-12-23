import { after, type NextRequest } from "next/server";
import { sameText } from "@/server/crypto";
import { ApiError, ok, route } from "@/server/http";
import { getStore } from "@/server/db";
import { runRepeats } from "@/server/repeat-run";
import { sendRunningLowReminders } from "@/server/running-low";

export const maxDuration = 60;

// GET /api/cron/repeats - makes the orders of repeating deliveries that are due. Called by Vercel
// (vercel.json). Anyone may call it: it only does what is due anyway, and at most a few times a minute.
// ?now=<ms> says what time it is, for the tests: allowed like POST /api/dev/reset.
export const GET = route(async (req: NextRequest) => {
  const now = req.nextUrl.searchParams.get("now");
  const key = process.env.KART_RESET_KEY;
  if (now && (key ? sameText(req.headers.get("x-reset-key") ?? "", key) : process.env.NODE_ENV === "development")) return ok({ ...(await runRepeats(Number(now))), runningLow: (await sendRunningLowReminders(Number(now))).sent });
  if (!(await getStore().hit("repeat-cron", 60_000, 4)).ok) throw new ApiError(429, "too_many", "This ran a moment ago.");
  const repeats = await runRepeats();
  // Other jobs of once a day go here, one line each. This runs around 9 PM, 11 PM and 5 AM India time,
  // sometimes twice, so a job must check by itself whether it is due.
  after(() => sendRunningLowReminders().catch((e) => console.error("[running low] round failed", e)));
  return ok(repeats);
});
