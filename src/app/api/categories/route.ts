import { ok } from "@/server/http";
import { listCategories } from "@/server/catalog";

// GET /api/categories
export async function GET() {
  return ok({ categories: listCategories() });
}
