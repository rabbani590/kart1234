import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { myComplaints, newComplaint } from "@/server/complaints";
import { ok, readJson, route } from "@/server/http";

// GET /api/me/complaints -> { complaints }, last changed first
export const GET = route(async (req: NextRequest) => {
  const u = await requireUser(req);
  return ok({ complaints: await myComplaints(u) });
});

// POST /api/me/complaints  { topic, text, orderId?, photos?: [base64, up to 3] } -> { complaint }
export const POST = route(async (req: NextRequest) => {
  const u = await requireUser(req);
  return ok({ complaint: await newComplaint(u, await readJson(req)) }, { status: 201 });
});
