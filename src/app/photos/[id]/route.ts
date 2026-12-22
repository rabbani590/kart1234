import { getStore } from "@/server/db";
import { ApiError, route } from "@/server/http";
import { photoResponse } from "@/server/photos";

// GET /photos/:id - public pictures only: shop logos, shops and items. Private papers answer
// "not found" here. A changed picture gets a new id, so browsers and Vercel may keep this one.
export const GET = route(async (_req: Request, ctx: RouteContext<"/photos/[id]">) => {
  const { id } = await ctx.params;
  const f = /^[\w-]{10,40}$/.test(id) ? await getStore().file(id) : null;
  if (!f?.public) throw new ApiError(404, "not_found", "Photo not found.");
  return photoResponse(f, "public, max-age=31536000, s-maxage=31536000, immutable");
});
