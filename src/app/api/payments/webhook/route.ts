import { ok, route } from "@/server/http";
import { settlePayment } from "@/server/payments";

// POST /api/payments/webhook: Cashfree says something happened to a payment.
// Nothing in the message is believed: it only makes us ask Cashfree ourselves, so a forged one
// does no harm. If that fails, the error makes Cashfree send it again.
export const POST = route(async (req: Request) => {
  const id = /"order_id"\s*:\s*"(pay_[0-9a-f]{36})"/.exec((await req.text()).slice(0, 100_000))?.[1];
  if (id) await settlePayment(id);
  return ok({ ok: true });
});
