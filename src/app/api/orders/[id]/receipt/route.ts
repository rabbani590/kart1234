import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { parseLang } from "@/server/notify";
import { receiptLink, receiptOrder, receiptOrderByLink, receiptPdf } from "@/server/receipt";

// GET /api/orders/:id/receipt?lang=te -> the receipt as a PDF file, for the logged-in customer
// or with the ?token= of a link made by POST.
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]/receipt">) => {
  const { id } = await ctx.params;
  const q = req.nextUrl.searchParams;
  const lang = parseLang(q.get("lang"));
  const token = q.get("token");
  const o = token ? await receiptOrderByLink(token, id) : await receiptOrder(await requireUser(req), id);
  return new Response(new Uint8Array(await receiptPdf(o, lang)), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="Pakkinti-Basket-${o.id}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
});

// POST /api/orders/:id/receipt?lang=te -> { url, expiresIn }: a link the phone's browser can open without a login, for 10 minutes
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]/receipt">) => {
  const u = await requireUser(req);
  return ok(await receiptLink(u, (await ctx.params).id, parseLang(req.nextUrl.searchParams.get("lang"))));
});
