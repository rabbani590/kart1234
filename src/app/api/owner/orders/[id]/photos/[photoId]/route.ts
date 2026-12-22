import type { NextRequest } from "next/server";
import { customerPhoto } from "@/server/complaints";
import { ApiError, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { ownerOrder } from "@/server/owner-shop";

// GET /api/owner/orders/:id/photos/:photoId - the customer's photo from a refund request on this order (issues[].photos)
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/orders/[id]/photos/[photoId]">) => {
  const o = await requireOwner(req);
  const { id, photoId } = await ctx.params;
  const { order } = await ownerOrder(id, o.storeId);
  if (!order.issues?.some((i) => i.photos?.includes(photoId))) throw new ApiError(404, "not_found", "Photo not found.");
  return customerPhoto(photoId);
});
