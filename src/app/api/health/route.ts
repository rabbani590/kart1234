import { connection } from "next/server";
import { ok } from "@/server/http";
import { getStore } from "@/server/db";
import { otpDemoMode } from "@/server/sms";

// GET /api/health - is the API up?
export async function GET() {
  await connection();
  const store = getStore();
  try {
    const counts = await store.counts();
    return ok({ ok: true, time: new Date().toISOString(), database: store.kind, otpMode: otpDemoMode() ? "demo" : "sms", ...counts });
  } catch (e) {
    console.error("[api] database check failed", e);
    return ok({ ok: false, database: store.kind, error: "Can't reach the database. Check DATABASE_URL." }, { status: 503 });
  }
}
