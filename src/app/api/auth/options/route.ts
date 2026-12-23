import { ok, route } from "@/server/http";
import { loginOptions } from "@/server/login-options";

// GET /api/auth/options -> { google, email, password }: which ways to log in are on, besides a code by SMS
export const GET = route(async () => ok(loginOptions()));
