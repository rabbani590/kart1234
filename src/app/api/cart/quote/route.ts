import { currentUser } from "@/server/auth";
import { int, ok, readJson, route, str } from "@/server/http";
import { parseItems, quote } from "@/server/orders";
import { connection } from "next/server";

// POST /api/cart/quote  { items: {"12": 2} | [{productId, qty}], coupon?, tip?, areaId?, pickup? }
// -> the bill the server will charge: subtotal, delivery, handling, fees, discount, total
export const POST = route(async (req: Request) => {
  await connection();
  const b = await readJson(req);
  return ok(
    await quote({
      items: await parseItems(b.items),
      coupon: str(b.coupon, "coupon", { max: 30, required: false }) || undefined,
      tip: int(b.tip, "tip", 0, 500, 0),
      areaId: typeof b.areaId === "string" ? b.areaId : undefined,
      pickup: b.pickup === true,
      userId: (await currentUser(req))?.id, // a coupon works once per customer
    }),
  );
});
