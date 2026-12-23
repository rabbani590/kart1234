import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { orderLunch } from "@/server/lunch";

// POST /api/lunch/:code/order { addressId, or address, pincode and spot; areaId?, expectedTotal?, note? } - the starter orders everybody's dishes, cash on delivery
export const POST = route(async (req: Request, ctx: RouteContext<"/api/lunch/[code]/order">) =>
  ok({ lunch: await orderLunch((await ctx.params).code, await requireUser(req), await readJson(req)) }, { status: 201 }));
