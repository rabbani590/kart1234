// The admin adds towns and villages to deliver to, without a code change. Whether an area is
// paused and its delivery fee stay in the store settings (zones), like every other area's.
import { serviceAreas, serviceMandals, type AddedArea } from "@/lib/data/serviceability";
import { slugify } from "./admin-catalog";
import { AREAS_DOC, addedAreas, keepAreas } from "./areas";
import { diff, logChange } from "./changes";
import { getStore } from "./db";
import { ApiError, int, str } from "./http";
import { getSettings, updateSettings } from "./settings";
import { allStores } from "./stores";

const MAX_NAME = 24; // the longest a WhatsApp list shows
const MAX_AREAS = 200;
const MAX_VILLAGES = 60;
const TELUGU = /[\u0C00-\u0C7F]/;

export async function townsView() {
  const added = new Map((await addedAreas()).map((a) => [a.id, a]));
  const { zones } = await getSettings();
  return {
    mandals: [...serviceMandals],
    areas: serviceAreas.map((a) => ({
      ...a,
      cityTe: added.get(a.id)?.cityTe ?? "",
      added: added.has(a.id), // only these can be edited or removed here
      paused: !!zones[a.id]?.paused,
      fee: zones[a.id]?.fee ?? 0,
    })),
  };
}

function coordinate(v: unknown, field: string, min: number, max: number) {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new ApiError(400, "bad_location", `Mark the town on the map (${field} is missing or outside India).`);
  return Math.round(v * 1e5) / 1e5;
}

function villagesOf(v: unknown): AddedArea["villages"] {
  if (!Array.isArray(v) || v.length > MAX_VILLAGES) throw new ApiError(400, "bad_field", `villages must be a list of up to ${MAX_VILLAGES} [English, Telugu] names.`);
  const seen = new Set<string>();
  return v.flatMap((x): AddedArea["villages"] => {
    const [en, te] = Array.isArray(x) ? x : [x, ""];
    const name = str(en, "village name", { max: 40 });
    const telugu = str(te, "Telugu village name", { max: 40, required: false });
    if (seen.has(name.toLowerCase())) return [];
    seen.add(name.toLowerCase());
    return [[name, telugu || name]];
  });
}

/** The fields given, checked. `full` wants everything a new area needs. */
function fields(body: Record<string, unknown>, full: boolean): Partial<AddedArea> {
  const f: Partial<AddedArea> = {};
  if (body.name !== undefined || full) f.name = str(body.name, "name", { max: MAX_NAME });
  if (body.city !== undefined || full) f.city = str(body.city ?? body.name, "city", { max: MAX_NAME });
  if (body.cityTe !== undefined) {
    f.cityTe = str(body.cityTe, "cityTe", { max: 40, required: false });
    if (f.cityTe && !TELUGU.test(f.cityTe)) throw new ApiError(400, "bad_field", "Write the Telugu name in Telugu letters, or leave it blank.");
  }
  if (body.pincode !== undefined || full) {
    f.pincode = str(body.pincode, "pincode", { max: 6 });
    if (!/^[1-9]\d{5}$/.test(f.pincode)) throw new ApiError(400, "bad_pincode", "Enter a 6-digit pincode.");
  }
  if (body.etaMinutes !== undefined || full) f.etaMinutes = int(body.etaMinutes, "etaMinutes", 5, 240);
  if (body.lat !== undefined || body.lng !== undefined || full) {
    f.lat = coordinate(body.lat, "lat", 6, 38);
    f.lng = coordinate(body.lng, "lng", 68, 98);
  }
  if (body.radiusKm !== undefined) f.radiusKm = int(body.radiusKm, "radiusKm", 1, 25);
  if (body.villages !== undefined || full) f.villages = villagesOf(body.villages ?? []);
  if (body.villagesOnly !== undefined) {
    if (typeof body.villagesOnly !== "boolean") throw new ApiError(400, "bad_field", "villagesOnly must be true or false.");
    f.villagesOnly = body.villagesOnly;
  }
  return f;
}

function checked(a: AddedArea, others: { id: string; name: string; city: string }[]) {
  if (a.villagesOnly && !a.villages.length) throw new ApiError(400, "missing_field", "Add at least one village, or deliver to the whole pincode.");
  const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();
  if (others.some((o) => o.id !== a.id && same(o.name, a.name) && same(o.city, a.city))) throw new ApiError(409, "exists", `${a.name} is already on the list.`);
  // "vuyyuru" and "Vuyyuru" are one mandal.
  a.city = others.find((o) => same(o.city, a.city))?.city ?? a.city;
  return a;
}

const change = async <R>(fn: (list: AddedArea[]) => { list: AddedArea[]; result: R }) => {
  const { list, result } = await getStore().updateDoc<AddedArea[], { list: AddedArea[]; result: R }>(AREAS_DOC, (now) => {
    const next = fn(now ?? []);
    return { value: next.list, result: next };
  });
  keepAreas(list);
  return result;
};

const LOGGED = ["name", "city", "cityTe", "pincode", "etaMinutes", "lat", "lng", "radiusKm", "villages", "villagesOnly"] as const;
const readable = (a: AddedArea) => ({ ...a, villages: a.villages.map(([v]) => v) });

/** Fee and pause go to the store settings; both optional. */
async function saveZone(id: string, body: Record<string, unknown>) {
  const zone = { ...(body.fee !== undefined ? { fee: body.fee } : {}), ...(body.paused !== undefined ? { paused: body.paused } : {}) };
  if (Object.keys(zone).length) await updateSettings({ zones: { [id]: zone } });
}

function checkZone(body: Record<string, unknown>) {
  if (body.fee !== undefined) int(body.fee, "fee", 0, 200);
  if (body.paused !== undefined && typeof body.paused !== "boolean") throw new ApiError(400, "bad_field", "paused must be true or false.");
}

export async function addTown(body: Record<string, unknown>) {
  const f = fields(body, true) as AddedArea;
  checkZone(body);
  const area = await change((list) => {
    if (list.length >= MAX_AREAS) throw new ApiError(409, "too_many", `You can add up to ${MAX_AREAS} areas.`);
    const a = checked({ ...f }, serviceAreas);
    const base = slugify(a.name) || `area-${a.pincode}`;
    let id = base;
    for (let n = 2; serviceAreas.some((x) => x.id === id) || list.some((x) => x.id === id); n++) id = `${base}-${n}`;
    const saved = { ...a, id };
    return { list: [...list, saved], result: saved };
  });
  await saveZone(area.id, { fee: 0, paused: false, ...body });
  await logChange({ kind: "town", what: area.name, ref: area.id, fields: diff(null, readable(area), ["name", "city", "pincode", "etaMinutes", "villages"]) });
  return area;
}

export async function editTown(id: string, body: Record<string, unknown>) {
  const f = fields(body, false);
  checkZone(body);
  const { before, after } = await change((list) => {
    const old = list.find((a) => a.id === id);
    if (!old) throw new ApiError(404, "not_found", "Only towns you added here can be changed.");
    const next = checked({ ...old, ...f }, serviceAreas.filter((a) => a.id !== id));
    return { list: list.map((a) => (a.id === id ? next : a)), result: { before: old, after: next } };
  });
  await saveZone(id, body);
  await logChange({ kind: "town", what: after.name, ref: id, fields: diff(readable(before), readable(after), LOGGED) });
  return after;
}

export async function removeTown(id: string) {
  const user = (await allStores()).find((s) => s.areaIds.includes(id) || s.homeAreaId === id);
  if (user) throw new ApiError(409, "in_use", `${user.name} delivers here. Untick this area on its page first, or pause the area instead.`, { storeId: user.id });
  const gone = await change((list) => {
    const old = list.find((a) => a.id === id);
    if (!old) throw new ApiError(404, "not_found", "Only towns you added here can be removed.");
    return { list: list.filter((a) => a.id !== id), result: old };
  });
  await logChange({ kind: "town", what: gone.name, ref: id, fields: [{ field: "removed", from: gone.name, to: null }] });
}
