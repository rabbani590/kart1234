import { ok, readJson, route } from "@/server/http";
import { hasPassword } from "@/server/passwords";

// POST /api/auth/methods  { login: phone or email } -> { password: boolean }
export const POST = route(async (req: Request) => ok({ password: await hasPassword(req, (await readJson(req)).login) }));
