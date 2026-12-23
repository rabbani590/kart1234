import { ok, readJson, route, ApiError } from "@/server/http";
import { requireRider } from "@/server/riders";
import { askClosing, closingOf, keepAccount, riderWho } from "@/server/partner-closing";

// GET /api/rider/closing -> { requestedAt }: when they asked for their account to be deleted, or null
export const GET = route(async (req: Request) => ok(await closingOf(riderWho(await requireRider(req)))));

// POST /api/rider/closing  { confirm: true }: ask the admin to delete the account
export const POST = route(async (req: Request) => {
  const who = riderWho(await requireRider(req));
  if ((await readJson(req)).confirm !== true) throw new ApiError(400, "confirm_needed", "Send confirm=true to ask for the account to be deleted.");
  return ok(await askClosing(who), { status: 201 });
});

// DELETE /api/rider/closing: keep the account after all
export const DELETE = route(async (req: Request) => ok(await keepAccount(riderWho(await requireRider(req)))));
