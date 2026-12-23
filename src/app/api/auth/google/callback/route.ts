import { route } from "@/server/http";
import { googleBack } from "@/server/google";

// GET /api/auth/google/callback: Google sends the customer here; they go on to where they started.
export const GET = route(async (req: Request) => new Response(null, { status: 302, headers: { location: googleBack(req), "referrer-policy": "no-referrer" } }));
