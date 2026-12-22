import { connection } from "next/server";
import { ok } from "@/server/http";
import { listCategories } from "@/server/catalog";

// GET /api/categories
export async function GET() {
  await connection(); // admin can add categories: read them per request
  return ok({ categories: await listCategories() });
}
