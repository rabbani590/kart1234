import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { editPacker } from "@/server/packers";
import { requireAdmin } from "@/server/staff";

// PATCH /api/admin/packers/:id  { name?, pin?, storeId?, active? } - a new PIN or active=false logs the packer out
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/packers/[id]">) => {
  await requireAdmin(req);
  return ok({ packer: await editPacker((await ctx.params).id.toUpperCase(), await readJson(req)) });
});
