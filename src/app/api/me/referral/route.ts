import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { joinWithCode, myReferrals } from "@/server/referrals";

// GET /api/me/referral -> { on, code, link, rewards, friends, earned, joined, canJoin }
export const GET = route(async (req: Request) => ok(await myReferrals(await requireUser(req))));

// POST /api/me/referral  { code } - a new customer uses a friend's code, before their first order
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok(await joinWithCode(u, await readJson(req)), { status: 201 });
});
