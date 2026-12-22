// Store running rules (hours, fees, zones, phone numbers) on the server, set by the
// admin and used for every bill. Saved as the "settings" document.
import { serviceAreas } from "@/lib/data/serviceability";
import { realPhone } from "@/lib/data/help";
import { BUSY_ORDERS, BUSY_WINDOW_MIN, DEFAULT_SETTINGS, type StoreSettings, type ZoneRule } from "@/lib/store-rules";
import { diff, logChange } from "./changes";
import { getStore } from "./db";
import { ApiError } from "./http";

const g = globalThis as unknown as { __kartSettings?: { at: number; s: StoreSettings } };

export async function getSettings(): Promise<StoreSettings> {
  const c = g.__kartSettings;
  if (c && Date.now() - c.at < 5000) return c.s;
  const saved = await getStore().getDoc<Partial<StoreSettings>>("settings");
  const s: StoreSettings = { ...DEFAULT_SETTINGS, ...(saved ?? {}), zones: { ...DEFAULT_SETTINGS.zones, ...(saved?.zones ?? {}) } };
  s.storePhone = realPhone(s.storePhone);
  s.whatsapp = realPhone(s.whatsapp);
  g.__kartSettings = { at: Date.now(), s };
  return s;
}

/** The latest orders, as far as the busy-hour fee needs them. Every open shop page and every bill asks for it. */
export async function recentOrders(now: number) {
  const s = await getSettings();
  if (!s.autoSurge || s.surgeOn) return []; // then nobody looks at them
  return (await getStore().recentOrderTimes(now - BUSY_WINDOW_MIN * 60_000, BUSY_ORDERS)).map((placedAt) => ({ placedAt }));
}

const hour = (v: unknown, f: string) => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 23) throw new ApiError(400, "bad_field", `${f} must be an hour from 0 to 23.`);
  return v;
};
const fee = (v: unknown, f: string) => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 200) throw new ApiError(400, "bad_field", `${f} must be rupees from 0 to 200.`);
  return v;
};
const text = (v: unknown, f: string, max: number) => {
  if (typeof v !== "string" || v.length > max) throw new ApiError(400, "bad_field", `${f} must be text up to ${max} characters.`);
  return v.trim();
};
const bool = (v: unknown, f: string) => {
  if (typeof v !== "boolean") throw new ApiError(400, "bad_field", `${f} must be true or false.`);
  return v;
};

const SHOWN = ["openHour", "closeHour", "forceClosed", "surgeOn", "surgeFee", "surgeReason", "autoSurge", "lateFrom", "lateFee", "storePhone", "whatsapp", "pickup", "pickupAddress"] as const;

/** Applies the fields given (others stay) and saves. */
export async function updateSettings(body: Record<string, unknown>): Promise<StoreSettings> {
  const before = await getSettings();
  const s = { ...before };
  const has = (k: string) => body[k] !== undefined;
  if (has("openHour")) s.openHour = hour(body.openHour, "openHour");
  if (has("closeHour")) s.closeHour = hour(body.closeHour, "closeHour");
  if (has("lateFrom")) s.lateFrom = hour(body.lateFrom, "lateFrom");
  if (has("forceClosed")) s.forceClosed = bool(body.forceClosed, "forceClosed");
  if (has("surgeOn")) s.surgeOn = bool(body.surgeOn, "surgeOn");
  if (has("autoSurge")) s.autoSurge = bool(body.autoSurge, "autoSurge");
  if (has("surgeFee")) s.surgeFee = fee(body.surgeFee, "surgeFee");
  if (has("lateFee")) s.lateFee = fee(body.lateFee, "lateFee");
  if (has("surgeReason")) s.surgeReason = text(body.surgeReason, "surgeReason", 40);
  if (has("storePhone")) s.storePhone = text(body.storePhone, "storePhone", 20);
  if (has("whatsapp")) s.whatsapp = text(body.whatsapp, "whatsapp", 20);
  if (has("pickup")) s.pickup = bool(body.pickup, "pickup");
  if (has("pickupAddress")) s.pickupAddress = text(body.pickupAddress, "pickupAddress", 200);
  if (has("zones")) {
    if (!body.zones || typeof body.zones !== "object") throw new ApiError(400, "bad_field", "zones must be an object.");
    const zones: Record<string, ZoneRule> = { ...s.zones };
    for (const [id, z] of Object.entries(body.zones as Record<string, Record<string, unknown>>)) {
      if (!serviceAreas.some((a) => a.id === id)) throw new ApiError(400, "bad_field", `Unknown zone "${id}".`);
      zones[id] = {
        paused: z?.paused === undefined ? !!zones[id]?.paused : bool(z.paused, `zones.${id}.paused`),
        fee: z?.fee === undefined ? (zones[id]?.fee ?? 0) : fee(z.fee, `zones.${id}.fee`),
      };
    }
    s.zones = zones;
  }
  await getStore().setDoc("settings", s);
  g.__kartSettings = { at: Date.now(), s };
  const zoneIds = Object.keys(s.zones).filter((id) => s.zones[id] !== before.zones[id]);
  await logChange([
    { kind: "setting", what: "Hours, fees and phone numbers", fields: diff(before, s, SHOWN) },
    ...zoneIds.map((id) => ({
      kind: "setting" as const,
      what: `Delivery to ${serviceAreas.find((a) => a.id === id)?.name ?? id}`,
      ref: id,
      fields: diff(before.zones[id] ?? { paused: false, fee: 0 }, s.zones[id], ["fee", "paused"]),
    })),
  ]);
  return s;
}
