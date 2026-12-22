import { connection } from "next/server";
import { ok } from "@/server/http";
import { getStore } from "@/server/db";
import { otpDemoMode } from "@/server/sms";

// GET /api/health - is the API up?
export async function GET() {
  await connection();
  const store = getStore();
  try {
    await store.counts(); // only to see that the database answers; the numbers are the shop's own business
    return ok({ ok: true, time: new Date().toISOString(), database: store.kind, otpMode: otpDemoMode() ? "demo" : "sms" });
  } catch (e) {
    console.error("[api] database check failed", e);
    return ok({ ok: false, database: store.kind, error: "Can't reach the database. Check DATABASE_URL." }, { status: 503 });
  }
}
