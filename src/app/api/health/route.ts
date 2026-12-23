import { connection } from "next/server";
import { ok } from "@/server/http";
import { databaseInfo } from "@/server/store/postgres";
import { after } from "next/server";
import { sendDueRefunds } from "@/server/bank-refunds";
import { runRepeatsSoon } from "@/server/repeat-run";
import { getStore } from "@/server/db";
import { emailOn } from "@/server/email";
import { payMode } from "@/server/payments-mode";
import { otpDemoMode } from "@/server/sms";
import { backupStatus } from "@/server/backup";
import { openProblems } from "@/server/problems";
import { closeDue } from "@/server/together";
import { pushHealth } from "@/server/push";

// GET /api/health - is the API up? Also read every few minutes by scripts/site-watch.mjs, which
// emails the owner. Anyone can open it, so it holds counts only.
export async function GET() {
  await connection();
  const store = getStore();
  try {
    await store.counts(); // only to see that the database answers; the numbers are the shop's own business
    after(() => sendDueRefunds().catch((e) => console.error("[refunds] round failed", e)));
    after(runRepeatsSoon); // tomorrow's daily deliveries, should Vercel's own timer be late
    after(closeDue); // shared orders nobody has open on a screen
    const [problems, backup, push] = await Promise.all([openProblems(), backupStatus(), pushHealth()]);
    return ok({ ok: true, time: new Date().toISOString(), database: store.kind, ...(store.kind === "postgres" ? { connection: databaseInfo() } : {}), otpMode: otpDemoMode() ? "demo" : "sms", payments: payMode(), push, email: emailOn() ? "on" : "off", problems, backup: backup.late ? "late" : backup.on ? "on" : "off" });
  } catch (e) {
    console.error("[api] database check failed", e);
    return ok({ ok: false, database: store.kind, connection: databaseInfo(), error: "Can't reach the database. Check DATABASE_URL." }, { status: 503 });
  }
}
