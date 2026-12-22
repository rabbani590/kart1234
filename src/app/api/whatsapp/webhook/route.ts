import type { NextRequest } from "next/server";
import { ApiError, ok, route } from "@/server/http";
import { signatureOk, verifyTokenOk, whatsappReady } from "@/server/whatsapp/client";
import { handleWebhook } from "@/server/whatsapp/webhook";

export const maxDuration = 60;

// GET /api/whatsapp/webhook: Meta calls this once, when the address is saved in its dashboard.
export const GET = route(async (req: NextRequest) => {
  const q = req.nextUrl.searchParams;
  if (q.get("hub.mode") !== "subscribe" || !verifyTokenOk(q.get("hub.verify_token"))) throw new ApiError(403, "forbidden", "Wrong verify token.");
  return new Response(q.get("hub.challenge") ?? "", { headers: { "content-type": "text/plain" } });
});

// POST /api/whatsapp/webhook: customers' messages, signed by Meta.
export const POST = route(async (req: NextRequest) => {
  if (!whatsappReady()) throw new ApiError(503, "whatsapp_off", "WhatsApp ordering is not set up yet.");
  const raw = await req.text();
  if (!signatureOk(raw, req.headers.get("x-hub-signature-256"))) throw new ApiError(401, "bad_signature", "Bad signature.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new ApiError(400, "bad_json", "Send JSON.");
  }
  await handleWebhook(body);
  return ok({ received: true });
});
