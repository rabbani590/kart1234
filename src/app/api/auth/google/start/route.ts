import { NextResponse } from "next/server";
import { route } from "@/server/http";
import { googleStart } from "@/server/google";

// GET /api/auth/google/start?to=web|webapp|app&challenge=... -> Google's login page
export const GET = route(async (req: Request) => NextResponse.redirect(googleStart(req)));
