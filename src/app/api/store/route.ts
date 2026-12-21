import { connection } from "next/server";
import { DEFAULT_SETTINGS, storeState } from "@/lib/store-rules";
import { ok } from "@/server/http";

// GET /api/store -> open now?, hours, phone numbers
export async function GET() {
  await connection();
  const s = storeState(DEFAULT_SETTINGS, Date.now());
  return ok({ ...s, storePhone: DEFAULT_SETTINGS.storePhone, whatsapp: DEFAULT_SETTINGS.whatsapp });
}
