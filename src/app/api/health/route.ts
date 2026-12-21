import { connection } from "next/server";
import { ok } from "@/server/http";
import { read } from "@/server/db";
import { otpDemoMode } from "@/server/sms";

// GET /api/health - is the API up?
export async function GET() {
  await connection();
  const counts = read((d) => ({ users: d.users.length, orders: d.orders.length }));
  return ok({ ok: true, time: new Date().toISOString(), otpMode: otpDemoMode() ? "demo" : "sms", ...counts });
}
