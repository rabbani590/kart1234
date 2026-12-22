import { ok } from "@/server/http";
import { openApiSpec } from "@/server/openapi";

// GET /api/openapi.json -> the whole API described in OpenAPI 3.0 (for Swagger, Postman, code generators)
export async function GET() {
  return ok(openApiSpec());
}
