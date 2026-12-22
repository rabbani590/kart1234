import { ok, readJson, route } from "@/server/http";
import { register } from "@/server/partners";

// POST /api/partner/register  { role: "store" | "rider", phone, otp, otpToken, password } -> { token, application }
// The code comes from POST /api/auth/send-otp. Riders choose a 6-digit PIN as the password.
export const POST = route(async (req: Request) => ok(await register(await readJson(req)), { status: 201 }));
