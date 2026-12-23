// Stores and their owner logins. The admin creates a store, sets the owner's phone and a
// first password, and can turn the store off or reset a forgotten login. The owner signs
// in to the store owner app with that phone and password and must pick their own password
// the first time (mustChangePassword).
//
// The main store (id "main") is in the list too once the admin sets up its owner login: it
// has no areaIds (it serves every area no other store has ticked) and can't be turned off.
//
// Local shops (kind is set: restaurant, vegetables, medical...) are in the same list. They sell
// their own items (shop-items.ts) and customers pick them, so any number of them can deliver to
// the same area, and they never take an area from a Pakkinti Basket branch.
//
// Saved as one "stores" document (few stores, written only by the admin and owners).
// Passwords are kept as salted scrypt hashes; `version` changes on every reset or password
// change, which logs out every phone holding an older token.
import { distanceKm } from "@/lib/api";
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import { kindInfo, LICENCE_NAME, type ShopKind } from "@/lib/shops";
import { sameText } from "./crypto";
import { areaById } from "./catalog";
import { diff, logChange } from "./changes";
import { getStore } from "./db";
import { MAIN_STORE } from "./store/types";
import { ApiError, int, str } from "./http";
import { isValidPhone } from "./otp";

export type StoreOwner = { name: string; phone: string; passHash: string; version: number; mustChange: boolean; changedAt?: number };
export type StoreRecord = {
  id: string; // ST01, ST02..., or "main" for the main store's owner login
  name: string;
  address: string;
  phone: string; // the shop's own number for customers, may be blank
  areaIds: string[]; // delivery areas this shop serves (ids from serviceAreas)
  active: boolean; // turned off by the admin: no login, its areas go back to the main shop
  closed: boolean; // the owner's open/closed switch: no new orders for its areas
  createdAt: number;
  updatedAt: number;
  owner: StoreOwner;
  // Local shops only:
  kind?: ShopKind; // left out: a branch of Pakkinti Basket
  lat?: number; // the shop on the map; the middle of its area until someone sets it
  lng?: number;
  homeAreaId?: string; // the area the shop itself is in (riders collect there)
  licence?: string; // FSSAI or drug licence number, shown to customers
  openHour?: number; // 0-23, India time; the same hour twice means open all day
  closeHour?: number;
  prepMinutes?: number;
  legalName?: string; // the business name on the licence, when it isn't the shop's name
  gstin?: string;
  pharmacist?: string; // medical shops: name and registration number
  checked?: boolean; // the admin has checked the licence; a changed licence must be checked again
  about?: string; // a line or two for customers
  logo?: string; // photo ids (photos.ts)
  photo?: string; // the shop from outside or inside
  applicationId?: string; // the owner registered in the Partner app (partners.ts)
};
export type LocalShop = StoreRecord & { kind: ShopKind };

const DOC = "stores";
const MIN_PASSWORD = 6;

const tenDigits = (s: unknown) => (typeof s === "string" ? s.replace(/\D/g, "").slice(-10) : "");

export const hashPassword = (pw: string, salt = randomBytes(8).toString("hex")) => `${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
export const passwordMatches = (pw: string, hash: string) => sameText(hashPassword(pw, hash.split(":")[0]), hash);

/** Easy to read out on a phone call: no 0/O or 1/l/I. */
export function tempPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz";
  const digits = "23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += letters[randomInt(letters.length)];
  for (let i = 0; i < 4; i++) s += digits[randomInt(digits.length)];
  return s;
}

export async function allStores(): Promise<StoreRecord[]> {
  return filled(await getStore().getDoc<StoreRecord[]>(DOC));
}

const filled = (list: StoreRecord[] | null) => (list ?? []).map((s) => ({ ...s, areaIds: s.areaIds ?? [], closed: !!s.closed }));

/**
 * Changes the list while no one else can, so two saves at once can't undo each other
 * (an owner closing the shop must not bring back a password the admin just reset).
 */
async function changeStores<R>(change: (list: StoreRecord[]) => R): Promise<R> {
  let before: StoreRecord[] = [];
  let after: StoreRecord[] = [];
  const result = await getStore().updateDoc<StoreRecord[], R>(DOC, (cur) => {
    before = structuredClone(filled(cur));
    after = filled(cur);
    return { result: change(after), value: after };
  });
  await logStores(before, after);
  return result;
}

const LOGGED = ["name", "address", "phone", "areaIds", "active", "closed", "kind", "licence", "openHour", "closeHour", "prepMinutes", "legalName", "gstin", "pharmacist", "checked"] as const;

/** For the admin's log of changes. Passwords are never in it, only that the login was renewed. */
function logStores(before: StoreRecord[], after: StoreRecord[]) {
  return logChange(
    after.map((s) => {
      const old = before.find((x) => x.id === s.id);
      const fields = old ? diff(old, s, LOGGED) : [{ field: "added", from: null, to: s.name }];
      if (old) fields.push(...diff(old.owner, s.owner, ["name", "phone"]).map((f) => ({ ...f, field: `owner ${f.field}` })));
      if (old && old.owner.passHash !== s.owner.passHash) fields.push({ field: "owner password", from: null, to: "changed" });
      return { kind: "store" as const, what: s.name, ref: s.id, storeId: s.id, fields };
    }),
  );
}

export const MAIN_STORE_NAME = "Pakkinti Basket main store";

export const isLocalShop = (s: StoreRecord | null | undefined): s is LocalShop => !!s?.kind;
/** The Pakkinti Basket branches the admin created, without the main store's entry and the local shops. */
export const branches = (list: StoreRecord[]) => list.filter((s) => s.id !== MAIN_STORE && !isLocalShop(s));
export const localShops = (list: StoreRecord[]) => list.filter(isLocalShop);
export const mainEntry = (list: StoreRecord[]) => list.find((s) => s.id === MAIN_STORE) ?? null;

/**
 * Which shop serves an area: the active store that lists it, otherwise the main shop
 * (which serves every area no other shop has taken).
 */
export async function storeForArea(areaId: string): Promise<{ id: string; name: string; closed: boolean }> {
  const list = await allStores();
  const s = branches(list).find((x) => x.active && x.areaIds.includes(areaId));
  return s ? { id: s.id, name: s.name, closed: s.closed } : { id: MAIN_STORE, name: mainEntry(list)?.name ?? MAIN_STORE_NAME, closed: false };
}

/**
 * POST /api/admin/stores/main/owner  { name, phone, password? }
 * Sets up the main store's owner login (or replaces the owner). Every phone is signed out.
 */
export function setMainOwner(body: Record<string, unknown>) {
  return changeStores((list) => {
    const phone = ownerPhone(body.phone);
    phoneTaken(list, phone, MAIN_STORE);
    const password = body.password === undefined || body.password === "" ? tempPassword() : checkPassword(body.password);
    const now = Date.now();
    let s = mainEntry(list);
    if (!s) {
      s = { id: MAIN_STORE, name: MAIN_STORE_NAME, address: "", phone: "", areaIds: [], active: true, closed: false, createdAt: now, updatedAt: now, owner: { name: "", phone, passHash: "", version: 0, mustChange: true } };
      list.push(s);
    }
    s.owner = { name: str(body.name, "owner name", { max: 80 }), phone, passHash: hashPassword(password), version: s.owner.version + 1, mustChange: true };
    s.active = true;
    s.updatedAt = now;
    return { store: adminView(s), password };
  });
}

/** Owner's open/closed switch for a created shop (the main shop uses store settings). */
export function setStoreClosed(id: string, closed: boolean) {
  return changeStores((list) => {
    const s = list.find((x) => x.id === id);
    if (!s) throw new ApiError(404, "not_found", "No such store.");
    s.closed = closed;
    s.updatedAt = Date.now();
    return s;
  });
}

export async function storeById(id: string) {
  return (await allStores()).find((s) => s.id === id) ?? null;
}

export async function storeByOwnerPhone(phone: string) {
  const p = tenDigits(phone);
  return (await allStores()).find((s) => s.owner.phone === p) ?? null;
}

/** What the admin sees: never the password hash. */
export const adminView = (s: StoreRecord) => ({
  id: s.id,
  name: s.name,
  address: s.address,
  phone: s.phone,
  areaIds: s.areaIds,
  active: s.active,
  closed: s.closed,
  createdAt: s.createdAt,
  updatedAt: s.updatedAt,
  ...(s.kind ? { kind: s.kind, homeAreaId: s.homeAreaId ?? "", licence: s.licence ?? "", openHour: s.openHour, closeHour: s.closeHour, prepMinutes: s.prepMinutes, legalName: s.legalName ?? "", gstin: s.gstin ?? "", pharmacist: s.pharmacist ?? "", checked: !!s.checked, lat: s.lat ?? null, lng: s.lng ?? null, about: s.about ?? "", logo: s.logo ?? "", photo: s.photo ?? "" } : {}),
  owner: { name: s.owner.name, phone: s.owner.phone, mustChangePassword: s.owner.mustChange, passwordChangedAt: s.owner.changedAt ?? null },
});

function checkPassword(v: unknown, field = "password") {
  const pw = typeof v === "string" ? v : "";
  if (pw.length < MIN_PASSWORD) throw new ApiError(400, "weak_password", `${field} must be at least ${MIN_PASSWORD} characters.`);
  if (pw.length > 100) throw new ApiError(400, "bad_field", `${field} is too long.`);
  return pw;
}

function ownerPhone(v: unknown) {
  const p = tenDigits(v);
  if (!isValidPhone(p)) throw new ApiError(400, "bad_phone", "Owner phone must be a 10-digit mobile number.");
  return p;
}

function shopPhone(v: unknown) {
  if (v === undefined || v === null || v === "") return "";
  const p = tenDigits(v);
  if (p.length !== 10) throw new ApiError(400, "bad_phone", "Store phone must be a 10-digit number.");
  return p;
}

/** Area ids, each known and not served by another active branch. Local shops may share areas (`shared`). */
function areasFor(list: StoreRecord[], v: unknown, exceptId?: string, shared = false): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 100) throw new ApiError(400, "bad_field", "areaIds must be a list of delivery area ids.");
  const ids = [...new Set(v.map(String))];
  const unknown = ids.filter((id) => !areaById(id));
  if (unknown.length) throw new ApiError(400, "unknown_area", `Unknown delivery area: ${unknown.join(", ")}.`, { areaIds: unknown });
  if (!shared) for (const id of ids) {
    const other = branches(list).find((s) => s.id !== exceptId && s.active && s.areaIds.includes(id));
    if (other) throw new ApiError(409, "area_taken", `${areaById(id)!.name} is already served by ${other.name}.`, { areaId: id, storeId: other.id });
  }
  return ids;
}

function phoneTaken(list: StoreRecord[], phone: string, exceptId?: string) {
  // The demo owner number (owner.ts) is never a real login.
  if (phone === "9000000001") throw new ApiError(409, "phone_taken", "This is the demo owner number. Use another number.");
  if (list.some((s) => s.id !== exceptId && s.owner.phone === phone)) {
    throw new ApiError(409, "phone_taken", "Another store already uses this owner phone number.");
  }
}

function shopKind(v: unknown): ShopKind {
  const k = typeof v === "string" ? kindInfo(v) : null;
  if (!k) throw new ApiError(400, "bad_kind", "Pick what kind of shop this is.");
  return k.id;
}

/** Blank is fine (the shop stays hidden from customers until it is filled in). */
function licenceNumber(kind: ShopKind, v: unknown) {
  const type = kindInfo(kind)!.licence;
  const text = str(v, "licence", { max: 80, required: false });
  if (!text || !type) return text;
  if (type === "food") {
    const digits = text.replace(/[\s-]/g, "");
    if (!/^\d{14}$/.test(digits)) throw new ApiError(400, "bad_licence", "An FSSAI number has 14 digits.");
    return digits;
  }
  if (!/\d/.test(text) || text.length < 4) throw new ApiError(400, "bad_licence", `${LICENCE_NAME.drug} doesn't look right.`);
  return text;
}

/** The fields only local shops have. `full` fills in what is missing (a new shop). */
export function shopFields(kind: ShopKind, body: Record<string, unknown>, full: boolean) {
  const f: Pick<StoreRecord, "homeAreaId" | "licence" | "openHour" | "closeHour" | "prepMinutes" | "legalName" | "gstin" | "pharmacist" | "lat" | "lng" | "about"> = {};
  if (body.homeAreaId !== undefined || full) {
    const id = str(body.homeAreaId, "homeAreaId", { max: 60, required: false });
    if (!areaById(id)) throw new ApiError(400, "unknown_area", "Pick the area the shop is in.");
    f.homeAreaId = id;
  }
  if (body.licence !== undefined || full) f.licence = licenceNumber(kind, body.licence);
  if (body.openHour !== undefined || full) f.openHour = int(body.openHour, "openHour", 0, 23, 9);
  if (body.closeHour !== undefined || full) f.closeHour = int(body.closeHour, "closeHour", 0, 23, 21);
  if (body.prepMinutes !== undefined || full) f.prepMinutes = int(body.prepMinutes, "prepMinutes", 0, 180, kindInfo(kind)!.prepMinutes);
  if (body.legalName !== undefined) f.legalName = str(body.legalName, "legalName", { max: 120, required: false });
  if (body.about !== undefined) f.about = str(body.about, "about", { max: 300, required: false });
  if (body.pharmacist !== undefined) f.pharmacist = str(body.pharmacist, "pharmacist", { max: 120, required: false });
  if (body.lat !== undefined || body.lng !== undefined) {
    const { lat, lng } = body;
    if (lat === null && lng === null) f.lat = f.lng = undefined;
    else if (typeof lat !== "number" || typeof lng !== "number" || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new ApiError(400, "bad_location", "Send lat and lng together, as numbers.");
    else Object.assign(f, { lat, lng });
  }
  if (body.gstin !== undefined) {
    f.gstin = str(body.gstin, "gstin", { max: 20, required: false }).toUpperCase().replace(/\s/g, "");
    if (f.gstin && !/^\d{2}[A-Z0-9]{13}$/.test(f.gstin)) throw new ApiError(400, "bad_gstin", "A GST number has 15 letters and digits.");
  }
  return f;
}

/** Saves those fields. A new licence, holder or pharmacist has to be checked by the admin again. */
function applyShopFields(s: LocalShop, f: ReturnType<typeof shopFields>) {
  const papers = ["licence", "legalName", "pharmacist"] as const;
  if (papers.some((k) => f[k] !== undefined && f[k] !== (s[k] ?? ""))) s.checked = false;
  Object.assign(s, f);
  // Riders are sent there and paid by the distance, so it has to be near the shop's own area.
  const home = areaById(s.homeAreaId ?? "");
  if (home && s.lat !== undefined && s.lng !== undefined && distanceKm(home.lat, home.lng, s.lat, s.lng) > MAX_KM_FROM_AREA) {
    if (f.lat !== undefined) throw new ApiError(400, "bad_location", `That place is too far from ${home.name}. Set the location while you are at the shop.`);
    s.lat = s.lng = undefined; // the shop moved to another area
  }
}
const MAX_KM_FROM_AREA = 12;

/** The shop's owner changes its hours, time to get ready, phone, licence and address. */
export function editOwnShop(id: string, body: Record<string, unknown>) {
  return changeStores((list) => {
    const s = list.find((x) => x.id === id);
    if (!isLocalShop(s)) throw new ApiError(404, "not_found", "No such shop.");
    if (body.phone !== undefined) s.phone = shopPhone(body.phone);
    if (body.address !== undefined) s.address = str(body.address, "address", { max: 300, required: false });
    applyShopFields(s, shopFields(s.kind, body, false));
    s.updatedAt = Date.now();
    return s;
  });
}

/** The shop's logo or photo; the caller has checked that it is this shop's own upload. Returns the one it replaces. */
export function setShopPicture(id: string, which: "logo" | "photo", photo: string) {
  return changeStores((list) => {
    const s = list.find((x) => x.id === id);
    if (!isLocalShop(s)) throw new ApiError(404, "not_found", "No such shop.");
    const old = s[which];
    s[which] = photo || undefined;
    s.updatedAt = Date.now();
    return old;
  });
}

/**
 * A shop whose owner registered in the app: the password is the one they chose then.
 * Trying again after a failure gives the shop that was already made.
 */
export function storeFromApplication(body: Record<string, unknown>, made: { applicationId: string; passHash: string; about?: string; logo?: string; photo?: string }) {
  return changeStores((list) => {
    const before = list.find((s) => s.applicationId === made.applicationId);
    if (before) return before;
    const { passHash, ...extra } = made;
    const rec = Object.assign(newStore(list, body, passHash), extra);
    rec.owner.mustChange = false;
    list.push(rec);
    return rec;
  });
}

/** POST /api/admin/stores. Leave password out to get a temporary one back (shown once). */
export function createStore(body: Record<string, unknown>) {
  return changeStores((list) => {
    const given = ownerPart(body).password ?? body.password;
    const password = given === undefined || given === "" ? tempPassword() : checkPassword(given);
    const rec = newStore(list, body, hashPassword(password));
    list.push(rec);
    return { store: adminView(rec), password };
  });
}

const ownerPart = (body: Record<string, unknown>) => (body.owner && typeof body.owner === "object" ? body.owner : body) as Record<string, unknown>;

function newStore(list: StoreRecord[], body: Record<string, unknown>, passHash: string): StoreRecord {
  const owner = ownerPart(body);
  const phone = ownerPhone(owner.phone ?? body.ownerPhone);
  phoneTaken(list, phone);
  const now = Date.now();
  const kind = body.kind === undefined || body.kind === null || body.kind === "" ? undefined : shopKind(body.kind);
  const n = list.filter((s) => s.id !== MAIN_STORE).reduce((m, s) => Math.max(m, Number(s.id.slice(2)) || 0), 0) + 1;
  return {
    id: `ST${String(n).padStart(2, "0")}`,
    name: str(body.name, "name", { max: 80 }),
    address: str(body.address, "address", { max: 300, required: false }),
    phone: shopPhone(body.phone),
    areaIds: areasFor(list, body.areaIds, undefined, !!kind),
    ...(kind ? { kind, ...shopFields(kind, body, true), checked: body.checked === true } : {}),
    active: true,
    closed: false,
    createdAt: now,
    updatedAt: now,
    owner: { name: str(owner.name ?? body.ownerName, "owner name", { max: 80 }), phone, passHash, version: 1, mustChange: true },
  };
}

/** PATCH /api/admin/stores/:id  { name?, address?, phone?, areaIds?, active?, owner: { name?, phone? } } */
export function editStore(id: string, body: Record<string, unknown>) {
  return changeStores((list) => {
    const s = list.find((x) => x.id === id);
    if (!s) throw new ApiError(404, "not_found", "No such store.");
    const owner = (body.owner && typeof body.owner === "object" ? body.owner : {}) as Record<string, unknown>;
    if (body.name !== undefined) s.name = str(body.name, "name", { max: 80 });
    if (body.address !== undefined) s.address = str(body.address, "address", { max: 300, required: false });
    if (body.phone !== undefined) s.phone = shopPhone(body.phone);
    if (s.id === MAIN_STORE && (body.active === false || (body.areaIds !== undefined && (body.areaIds as unknown[])?.length))) {
      throw new ApiError(400, "main_store", "The main store can't be turned off, and it serves every area no other store has ticked.");
    }
    if (body.active !== undefined) {
      if (typeof body.active !== "boolean") throw new ApiError(400, "bad_field", "active must be true or false.");
      if (body.active && !s.active) areasFor(list, s.areaIds, s.id, isLocalShop(s)); // its areas may have gone to another shop meanwhile
      if (body.active !== s.active) s.owner.version++; // turning off signs the owner out
      s.active = body.active;
    }
    if (body.areaIds !== undefined && s.id !== MAIN_STORE) s.areaIds = areasFor(list, body.areaIds, s.id, isLocalShop(s));
    if (body.kind !== undefined && body.kind !== s.kind) {
      // A branch's shared products and a shop's own items can't turn into each other.
      if (!isLocalShop(s)) throw new ApiError(400, "bad_kind", "A Pakkinti Basket branch can't become a local shop. Create the shop as a new one.");
      s.kind = shopKind(body.kind);
      if (body.licence === undefined && kindInfo(s.kind)!.licence !== null) s.licence = ""; // another kind of licence
      s.checked = false;
    }
    if (isLocalShop(s)) {
      applyShopFields(s, shopFields(s.kind, body, false));
      if (body.checked !== undefined) {
        if (typeof body.checked !== "boolean") throw new ApiError(400, "bad_field", "checked must be true or false.");
        s.checked = body.checked;
      }
    }
    if (owner.name !== undefined) s.owner.name = str(owner.name, "owner name", { max: 80 });
    if (owner.phone !== undefined) {
      const p = ownerPhone(owner.phone);
      phoneTaken(list, p, s.id);
      if (p !== s.owner.phone) {
        s.owner.phone = p;
        s.owner.version++; // new phone number: sign out the old one
      }
    }
    s.updatedAt = Date.now();
    return adminView(s);
  });
}

/** POST /api/admin/stores/:id/reset-login  { password? } -> a new password; every phone is signed out. */
export function resetStoreLogin(id: string, body: Record<string, unknown>) {
  return changeStores((list) => {
    const s = list.find((x) => x.id === id);
    if (!s) throw new ApiError(404, "not_found", "No such store.");
    const password = body.password === undefined || body.password === "" ? tempPassword() : checkPassword(body.password);
    s.owner.passHash = hashPassword(password);
    s.owner.version++;
    s.owner.mustChange = true;
    s.updatedAt = Date.now();
    return { store: adminView(s), password };
  });
}

/** Owner picks their own password. Returns the updated store so a new token can be signed, or null when `current` is wrong. */
export function changeOwnerPassword(id: string, current: unknown, next: unknown) {
  return changeStores((list) => {
    const s = list.find((x) => x.id === id);
    if (!s || !s.active) throw new ApiError(401, "unauthorized", "Please log in to the store owner app.");
    if (typeof current !== "string" || !passwordMatches(current, s.owner.passHash)) return null;
    const pw = checkPassword(next, "New password");
    if (pw === current) throw new ApiError(400, "same_password", "Pick a password different from the old one.");
    s.owner.passHash = hashPassword(pw);
    s.owner.version++;
    s.owner.mustChange = false;
    s.owner.changedAt = Date.now();
    s.updatedAt = s.owner.changedAt;
    return s;
  });
}

/**
 * The owner asked for their account to be deleted (partner-closing.ts). The shop's name stays for the records of
 * its orders. Saved without changeStores(), which would copy the owner's old name and phone into the change log.
 */
export function closeStoreAccount(id: string) {
  return getStore().updateDoc<StoreRecord[], { applicationId?: string; pictures: string[] }>(DOC, (cur) => {
    const list = filled(cur);
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) throw new ApiError(404, "not_found", "No such store.");
    const s = list[i];
    const now = Date.now();
    list[i] = {
      ...s,
      address: "", phone: "", areaIds: [], active: false, closed: true, checked: false, updatedAt: now,
      lat: undefined, lng: undefined, licence: undefined, legalName: undefined, pharmacist: undefined, about: undefined, logo: undefined, photo: undefined, applicationId: undefined,
      owner: { name: "Deleted owner", phone: "", passHash: "", version: s.owner.version + 1, mustChange: true },
    };
    return { value: list, result: { applicationId: s.applicationId, pictures: [s.logo, s.photo].filter((x) => x !== undefined && x !== "") as string[] } };
  });
}
