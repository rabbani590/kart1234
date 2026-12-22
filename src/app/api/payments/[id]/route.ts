import { ApiError, ok, route } from "@/server/http";
import { settlePayment } from "@/server/payments";

// GET /api/payments/:id -> { payment }, asking Cashfree first. No login: the payment page also
// opens in a phone's browser for people who are logged in in the app only. The id can't be guessed.
export const GET = route(async (_req: Request, { params }: RouteContext<"/api/payments/[id]">) => {
  const payment = await settlePayment((await params).id);
  if (!payment) throw new ApiError(404, "not_found", "Payment not found.");
  return ok({ payment });
});
