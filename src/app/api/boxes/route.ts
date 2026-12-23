import { connection } from "next/server";
import { publicBoxes } from "@/server/boxes";
import { ok, route } from "@/server/http";

// GET /api/boxes -> { kids: [...], gym: [...], diet: [...], ration: [...], kidsLists: { snacks, stationery } }
export const GET = route(async () => {
  await connection();
  return ok(await publicBoxes());
});
