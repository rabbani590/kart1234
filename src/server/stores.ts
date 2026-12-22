// Stores and their owner logins. The admin creates a store, sets the owner's phone and a
// first password, and can turn the store off or reset a forgotten login. The owner signs
// in to the store owner app with that phone and password and must pick their own password
// the first time (mustChangePassword).
//
// The main store (id "main") is in the list too once the admin sets up its owner login: it
// has no areaIds (it serves every area no other store has ticked) and can't be turned off.
//
// Saved as one "stores" document (few stores, written only by the admin and owners).
// Passwords are kept as salted scrypt hashes; `version` changes on every reset or password
// change, which logs out every phone holding an older token.
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import { sameText } from "./crypto";
import { areaById } from "./catalog";
import { getStore } from "./db";
import { MAIN_STORE } from "./store/types";
import { ApiError, str } from "./http";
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
};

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
const changeStores = <R>(change: (list: StoreRecord[]) => R) =>
  getStore().updateDoc<StoreRecord[], R>(DOC, (cur) => {
    const list = filled(cur);
    const result = change(list);
    return { value: list, result };
  });

export const MAIN_STORE_NAME = "Pakkinti Basket main store";

/** The stores the admin created, without the main store's entry. */
export const branches = (list: StoreRecord[]) => list.filter((s) => s.id !== MAIN_STORE);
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

/** Area ids, each known and not served by another active store. */
function areasFor(list: StoreRecord[], v: unknown, exceptId?: string): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 100) throw new ApiError(400, "bad_field", "areaIds must be a list of delivery area ids.");
  const ids = [...new Set(v.map(String))];
  const unknown = ids.filter((id) => !areaById(id));
  if (unknown.length) throw new ApiError(400, "unknown_area", `Unknown delivery area: ${unknown.join(", ")}.`, { areaIds: unknown });
  for (const id of ids) {
    const other = list.find((s) => s.id !== exceptId && s.active && s.areaIds.includes(id));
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

/** POST /api/admin/stores. Leave password out to get a temporary one back (shown once). */
export function createStore(body: Record<string, unknown>) {
  return changeStores((list) => {
    const owner = (body.owner && typeof body.owner === "object" ? body.owner : body) as Record<string, unknown>;
    const phone = ownerPhone(owner.phone ?? body.ownerPhone);
    phoneTaken(list, phone);
    const given = owner.password ?? body.password;
    const password = given === undefined || given === "" ? tempPassword() : checkPassword(given);
    const now = Date.now();
    const n = branches(list).reduce((m, s) => Math.max(m, Number(s.id.slice(2)) || 0), 0) + 1;
    const rec: StoreRecord = {
      id: `ST${String(n).padStart(2, "0")}`,
      name: str(body.name, "name", { max: 80 }),
      address: str(body.address, "address", { max: 300, required: false }),
      phone: shopPhone(body.phone),
      areaIds: areasFor(list, body.areaIds),
      active: true,
      closed: false,
      createdAt: now,
      updatedAt: now,
      owner: {
        name: str(owner.name ?? body.ownerName, "owner name", { max: 80 }),
        phone,
        passHash: hashPassword(password),
        version: 1,
        mustChange: true,
      },
    };
    list.push(rec);
    return { store: adminView(rec), password };
  });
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
      if (body.active && !s.active) areasFor(list, s.areaIds, s.id); // its areas may have gone to another shop meanwhile
      if (body.active !== s.active) s.owner.version++; // turning off signs the owner out
      s.active = body.active;
    }
    if (body.areaIds !== undefined && s.id !== MAIN_STORE) s.areaIds = areasFor(list, body.areaIds, s.id);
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
