import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { parseLang } from "@/server/notify";
import { receiptOrder } from "@/server/receipt";
import { emailReceipt, receiptEmailInfo } from "@/server/receipt-email";

// GET /api/orders/:id/receipt/email -> { on, email }: can receipts be emailed, and the address we have
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]/receipt/email">) => {
  const u = await requireUser(req);
  await receiptOrder(u, (await ctx.params).id);
  return ok(receiptEmailInfo(u));
});

// POST /api/orders/:id/receipt/email?lang=te  { email? } -> { sent, email }
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]/receipt/email">) => {
  const u = await requireUser(req);
  const body = await readJson(req);
  return ok(await emailReceipt(u, (await ctx.params).id, body.email, parseLang(req.nextUrl.searchParams.get("lang"))));
});
