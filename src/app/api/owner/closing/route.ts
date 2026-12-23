import { ok, readJson, route, ApiError } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { askClosing, closingOf, keepAccount, ownerWho } from "@/server/partner-closing";

// GET /api/owner/closing -> { requestedAt }: when they asked for their account to be deleted, or null
export const GET = route(async (req: Request) => ok(await closingOf(ownerWho(await requireOwner(req, { temporaryOk: true })))));

// POST /api/owner/closing  { confirm: true }: ask the admin to delete the account
export const POST = route(async (req: Request) => {
  const who = ownerWho(await requireOwner(req, { temporaryOk: true }));
  if ((await readJson(req)).confirm !== true) throw new ApiError(400, "confirm_needed", "Send confirm=true to ask for the account to be deleted.");
  return ok(await askClosing(who), { status: 201 });
});

// DELETE /api/owner/closing: keep the account after all
export const DELETE = route(async (req: Request) => ok(await keepAccount(ownerWho(await requireOwner(req, { temporaryOk: true })))));
