// Delivery riders: login (rider ID + PIN), online switch, location, phone for push, and
// what the store admin does with them (add, edit, block, take in cash).
// Riders use their own token (kind "rider"), so it opens neither customer nor store pages.
import { SAMPLE_DATA } from "@/lib/sample-data";
import { randomBytes, scryptSync } from "node:crypto";
import { cookies } from "next/headers";
import type { Rider } from "@/lib/orders";
import { sameText, sign, verify } from "./crypto";
import { getStore, newId } from "./db";
import { DEMO_PIN, DEMO_RIDERS, demoRidersAllowed } from "./demo-riders";
import { ApiError, int, str } from "./http";
import { guardLogin } from "./login-guard";
import { parseLang } from "./notify";
import { isValidPhone } from "./otp";
import type { RiderRecord } from "./store/rider-types";
import { MAIN_STORE, type Device } from "./store/types";
import { storeById } from "./stores";

type RiderSession = { kind: "rider"; sub: string; v: number; iat: number; exp: number };

const RIDER_COOKIE = "kart_rider";
const DAYS = 7;
const MAX_PHONES = 3;
const NEW_RIDER_RATING = 5;

const hashPin = (pin: string, salt = randomBytes(8).toString("hex")) => `${salt}:${scryptSync(pin, salt, 32).toString("hex")}`;
const pinMatches = (pin: string, hash: string) => sameText(hashPin(pin, hash.split(":")[0]), hash);

const usable = (r: RiderRecord) => r.active && (!r.demo || demoRidersAllowed());
const cashLeft = (r: RiderRecord, collected: number) => collected - r.deposits.reduce((n, d) => n + d.amount, 0);

const phoneText = (p: string) => `+91 ${p.slice(0, 5)} ${p.slice(5)}`;
/** What the customer sees. */
// Only stars customers gave. Nobody rated them yet: 0, which shows nothing (samples keep their invented number).
const ratingOf = (r: RiderRecord) => r.stars?.rating ?? (SAMPLE_DATA ? r.rating : 0);
export const riderCard = (r: RiderRecord): Rider => ({ name: r.name, phone: phoneText(r.phone), rating: ratingOf(r), vehicle: r.vehicle });

const profile = (r: RiderRecord) => ({ id: r.id, name: r.name, phone: r.phone, vehicle: r.vehicle, rating: ratingOf(r), online: r.online });

// ---------- Login ----------

async function demoRider(id: string): Promise<RiderRecord | null> {
  const d = demoRidersAllowed() && DEMO_RIDERS.find((x) => x.id === id);
  if (!d) return null;
  await getStore().addRider({
    ...d.card,
    id,
    phone: d.card.phone.replace(/\D/g, "").slice(-10),
    pinHash: hashPin(DEMO_PIN),
    pinVersion: 1,
    active: true,
    demo: true,
    online: false,
    devices: [],
    deposits: [],
    createdAt: Date.now(),
  });
  return getStore().rider(id);
}

/** The rider with this phone number, when there is exactly one. */
export async function riderByPhone(phone: string) {
  const mine = (await getStore().riders()).filter((r) => r.phone === phone && !r.demo);
  return mine.length === 1 ? mine[0] : (mine.find((r) => r.active) ?? null);
}

/** `riderId`: the rider ID (RD04), or the rider's 10-digit phone number. */
export async function riderLogin(req: Request, riderId: unknown, pin: unknown) {
  const id = str(riderId, "riderId", { max: 16 }).toUpperCase();
  const code = str(pin, "pin", { max: 6 });
  const now = Date.now();
  const digits = id.replace(/\D/g, "").slice(-10);
  const r = isValidPhone(digits) ? await riderByPhone(digits) : ((await getStore().rider(id)) ?? (await demoRider(id)));
  await guardLogin(req, "rider", r?.id ?? "?", () => (r && pinMatches(code, r.pinHash) ? true : null), "Wrong rider ID or PIN.");
  if (!r || !usable(r)) throw new ApiError(403, "rider_blocked", "This rider login is turned off. Please ask the store.");
  const token = sign({ kind: "rider", sub: r.id, v: r.pinVersion, iat: now, exp: now + DAYS * 86400_000 } satisfies RiderSession);
  (await cookies()).set(RIDER_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DAYS * 86400 });
  return { token, expiresIn: DAYS * 86400, rider: profile(r) };
}

export async function requireRider(req: Request): Promise<RiderRecord> {
  const h = req.headers.get("authorization");
  const token = h?.startsWith("Bearer ") ? h.slice(7).trim() : (await cookies()).get(RIDER_COOKIE)?.value;
  const s = verify<RiderSession>(token);
  const r = s?.kind === "rider" && s.exp > Date.now() ? await getStore().rider(s.sub) : null;
  if (!r || !usable(r) || r.pinVersion !== s!.v) throw new ApiError(401, "unauthorized", "Please log in to the rider app.");
  return r;
}

async function change(id: string, fn: (r: RiderRecord) => RiderRecord) {
  const r = await getStore().changeRider(id, fn);
  if (!r) throw new ApiError(404, "not_found", "Rider not found.");
  return r;
}

/** Goes offline and, when the phone's push token is sent, stops messages to it. */
export async function riderLogout(rider: RiderRecord, deviceToken: unknown) {
  await change(rider.id, (r) => ({ ...r, online: false, devices: r.devices.filter((d) => d.token !== deviceToken) }));
  (await cookies()).delete(RIDER_COOKIE);
}

// ---------- The rider's own settings ----------

export async function riderProfile(r: RiderRecord) {
  return { ...profile(r), cashInHand: cashLeft(r, await getStore().riderCash(r.id)) };
}

export async function setOnline(rider: RiderRecord, online: unknown) {
  if (typeof online !== "boolean") throw new ApiError(400, "bad_field", "online must be true or false.");
  return profile(await change(rider.id, (r) => ({ ...r, online })));
}

export async function saveLocation(rider: RiderRecord, body: Record<string, unknown>) {
  const { lat, lng } = body;
  if (typeof lat !== "number" || typeof lng !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
    throw new ApiError(400, "bad_field", "lat and lng must be numbers from the phone's GPS.");
  }
  await change(rider.id, (r) => ({ ...r, location: { lat, lng, at: Date.now() } }));
}

const PLATFORMS: Device["platform"][] = ["ios", "android", "web"];

export async function saveRiderDevice(rider: RiderRecord, body: Record<string, unknown>) {
  const token = str(body.token, "token", { max: 4096 });
  const platform = body.platform as Device["platform"];
  if (!PLATFORMS.includes(platform)) throw new ApiError(400, "bad_field", `platform must be one of: ${PLATFORMS.join(", ")}.`);
  const d = { token, platform, lang: parseLang(body.lang), updatedAt: Date.now() };
  // A phone belongs to whoever logged in on it last.
  for (const other of await getStore().riders()) {
    if (other.id !== rider.id && other.devices.some((x) => x.token === token)) {
      await change(other.id, (r) => ({ ...r, devices: r.devices.filter((x) => x.token !== token) }));
    }
  }
  await change(rider.id, (r) => ({ ...r, devices: [d, ...r.devices.filter((x) => x.token !== token)].slice(0, MAX_PHONES) }));
  return { platform: d.platform, lang: d.lang, updatedAt: d.updatedAt };
}

// ---------- Store admin ----------

async function forAdmin(r: RiderRecord) {
  const [collected, open] = await Promise.all([getStore().riderCash(r.id), getStore().riderOrders(r.id, { state: "open", limit: 50 })]);
  return {
    ...profile(r),
    active: r.active,
    storeId: r.storeId ?? MAIN_STORE,
    demo: !!r.demo,
    location: r.location ?? null,
    openOrders: open.filter((o) => !o.dispatch?.failed).map((o) => o.id),
    cashInHand: cashLeft(r, collected),
    deposits: r.deposits.slice(0, 20),
    createdAt: r.createdAt,
  };
}

export async function listRiders() {
  const riders = (await getStore().riders()).filter((r) => !r.demo || demoRidersAllowed());
  return Promise.all(riders.map(forAdmin));
}

function parsePin(v: unknown) {
  if (typeof v !== "string" || !/^\d{4,6}$/.test(v)) throw new ApiError(400, "bad_field", "pin must be 4 to 6 digits.");
  return v;
}
function parsePhone(v: unknown) {
  if (!isValidPhone(v)) throw new ApiError(400, "bad_field", "phone must be a 10-digit mobile number.");
  return v;
}

/** A store id from the admin: blank = the main shop. */
async function parseStoreId(v: unknown) {
  if (v === undefined || v === null || v === "" || v === MAIN_STORE) return undefined;
  const id = str(v, "storeId", { max: 10 }).toUpperCase();
  if (!(await storeById(id))) throw new ApiError(400, "bad_store", "No such store.");
  return id;
}

/** storeId: the shop the rider delivers for (a shop owner adding a rider passes their own). */
export async function addRider(body: Record<string, unknown>) {
  const storeId = await parseStoreId(body.storeId);
  const base = {
    ...(storeId ? { storeId } : {}),
    name: str(body.name, "name", { max: 60 }),
    phone: parsePhone(body.phone),
    vehicle: str(body.vehicle, "vehicle", { max: 30, required: false }),
    pinHash: hashPin(parsePin(body.pin)),
  };
  return forAdmin(await newRider(base));
}

/** A rider who registered in the app, with the PIN they chose. Trying again gives the rider that was already made. */
export async function riderFromApplication(body: Record<string, unknown>, made: { applicationId: string; pinHash: string }) {
  const before = (await getStore().riders()).find((r) => r.applicationId === made.applicationId);
  if (before) return before;
  if (await riderByPhone(parsePhone(body.phone))) throw new ApiError(409, "phone_taken", "Another rider already uses this phone number.");
  const storeId = await parseStoreId(body.storeId);
  return newRider({ ...(storeId ? { storeId } : {}), name: str(body.name, "name", { max: 60 }), phone: parsePhone(body.phone), vehicle: str(body.vehicle, "vehicle", { max: 30, required: false }), ...made });
}

async function newRider(base: Pick<RiderRecord, "name" | "phone" | "vehicle" | "pinHash" | "storeId" | "applicationId">): Promise<RiderRecord> {
  const used = [...(await getStore().riders()), ...DEMO_RIDERS].map((r) => Number(r.id.slice(2)) || 0);
  for (let n = Math.max(...used) + 1; ; n++) {
    const r: RiderRecord = {
      ...base,
      id: `RD${String(n).padStart(2, "0")}`,
      rating: NEW_RIDER_RATING,
      pinVersion: 1,
      active: true,
      online: false,
      devices: [],
      deposits: [],
      createdAt: Date.now(),
    };
    if (await getStore().addRider(r)) return r; // taken by another request: try the next number
  }
}

export async function editRider(id: string, body: Record<string, unknown>) {
  const name = body.name === undefined ? undefined : str(body.name, "name", { max: 60 });
  const phone = body.phone === undefined ? undefined : parsePhone(body.phone);
  const vehicle = body.vehicle === undefined ? undefined : str(body.vehicle, "vehicle", { max: 30, required: false });
  const pinHash = body.pin === undefined ? undefined : hashPin(parsePin(body.pin));
  const { active } = body;
  if (active !== undefined && typeof active !== "boolean") throw new ApiError(400, "bad_field", "active must be true or false.");
  const storeId = body.storeId === undefined ? null : await parseStoreId(body.storeId);
  const r = await change(id, (r) => ({
    ...r,
    ...(storeId !== null ? { storeId } : {}),
    name: name ?? r.name,
    phone: phone ?? r.phone,
    vehicle: vehicle ?? r.vehicle,
    // With its own PIN a demo rider becomes a real one.
    ...(pinHash ? { pinHash, pinVersion: r.pinVersion + 1, demo: false } : {}),
    active: active ?? r.active,
    online: active === false ? false : r.online,
  }));
  return forAdmin(r);
}

/** The rider hands collected cash to the store. */
export async function takeDeposit(id: string, body: Record<string, unknown>, by: string) {
  const amount = int(body.amount, "amount", 1, 1_000_000);
  const collected = await getStore().riderCash(id);
  const r = await change(id, (r) => {
    const left = cashLeft(r, collected);
    if (amount > left) throw new ApiError(409, "too_much", `This rider only has ₹${left} of the store's cash.`, { cashInHand: left });
    return { ...r, deposits: [{ id: newId("dep"), at: Date.now(), amount, by }, ...r.deposits] };
  });
  return forAdmin(r);
}

/**
 * The rider asked for their account to be deleted (partner-closing.ts). The record stays without personal
 * details, because the store's pay and cash records point to it. Gives back their registration's id.
 */
export async function closeRider(id: string) {
  let applicationId: string | undefined;
  await change(id, (r) => {
    applicationId = r.applicationId;
    return { ...r, name: "Deleted rider", phone: "", vehicle: "", pinHash: "", pinVersion: r.pinVersion + 1, active: false, online: false, location: undefined, devices: [], applicationId: undefined };
  });
  // Customers' old orders carry a copy of the name and phone number.
  for (let offset = 0; ; offset += 100) {
    const orders = await getStore().riderOrders(id, { state: "delivered", limit: 100, offset });
    await Promise.all(orders.map((o) => getStore().changeOrder(o.id, null, (cur) => ({ order: { ...cur, rider: { ...cur.rider, name: "", phone: "", vehicle: "" } } }))));
    if (orders.length < 100) return applicationId;
  }
}
