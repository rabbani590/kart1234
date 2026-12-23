import { ok, route } from "@/server/http";
import { googleLoginOn } from "@/server/google";

// GET /api/auth/options -> which ways to log in are on, besides the phone number
export const GET = route(async () => ok({ google: googleLoginOn() }));
