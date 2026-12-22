// Packers (store staff who pick and pack orders). The admin adds them on the admin page with
// a name, a 4 to 6 digit PIN and the store they work in, and can change the PIN, move them to
// another store or block them. They log in to the packer screen with their staff ID and PIN.
//
// Saved as one "packers" document, changed with updateDoc so two saves can't undo each other.
// PINs are salted scrypt hashes; pinVersion goes up on a new PIN or a block, which ends old logins.
//
// Demo packers PK01 to PK03 (PIN 1234, src/lib/packer) work only on a demo site: never once
// ADMIN_PASSWORD is set, and never for an ID the admin has used.
import { randomBytes, scryptSync } from "node:crypto";
import { STAFF } from "@/lib/packer";
import { sameText } from "./crypto";
import { getStore } from "./db";
import { ApiError, str } from "./http";
import { MAIN_STORE } from "./store/types";
import { storeById } from "./stores";

export type PackerRecord = {
  id: string; // PK04, PK05... (staff ID they log in with)
  name: string;
  pinHash: string;
  pinVersion: number;
  storeId: string; // "main" or ST01...
  active: boolean;
  createdAt: number;
  updatedAt: number;
};

const DOC = "packers";

const hashPin = (pin: string, salt = randomBytes(8).toString("hex")) => `${salt}:${scryptSync(pin, salt, 32).toString("hex")}`;
export const pinMatches = (pin: string, hash: string) => sameText(hashPin(pin, hash.split(":")[0]), hash);

function parsePin(v: unknown) {
  if (typeof v !== "string" || !/^\d{4,6}$/.test(v)) throw new ApiError(400, "bad_field", "pin must be 4 to 6 digits.");
  return v;
}

async function parseStore(v: unknown) {
  if (v === undefined || v === null || v === "" || v === MAIN_STORE) return MAIN_STORE;
  const id = str(v, "storeId", { max: 10 }).toUpperCase();
  const s = await storeById(id);
  if (!s || id === MAIN_STORE.toUpperCase()) throw new ApiError(400, "bad_store", "No such store.");
  return id;
}

export async function allPackers(): Promise<PackerRecord[]> {
  return (await getStore().getDoc<PackerRecord[]>(DOC)) ?? [];
}

export async function packerById(id: string) {
  return (await allPackers()).find((p) => p.id === id) ?? null;
}

const change = <R,>(fn: (list: PackerRecord[]) => R) =>
  getStore().updateDoc<PackerRecord[], R>(DOC, (cur) => {
    const list = cur ?? [];
    const result = fn(list);
    return { value: list, result };
  });

/** What the admin sees: never the PIN hash. */
export const packerView = (p: PackerRecord) => ({ id: p.id, name: p.name, storeId: p.storeId, active: p.active, createdAt: p.createdAt, updatedAt: p.updatedAt });

/** Demo packers: a demo site only, and only IDs the admin hasn't used. */
export function demoPacker(id: string, list: PackerRecord[]) {
  if (process.env.ADMIN_PASSWORD || list.some((p) => p.id === id)) return null;
  return STAFF.find((s) => s.id === id) ?? null;
}

/** POST /api/admin/packers  { name, pin, storeId? } */
export async function addPacker(body: Record<string, unknown>) {
  const name = str(body.name, "name", { max: 60 });
  const pinHash = hashPin(parsePin(body.pin));
  const storeId = await parseStore(body.storeId);
  return change((list) => {
    // Numbers after the demo IDs, so a demo login never shares an ID with a real packer.
    const n = Math.max(STAFF.length, ...list.map((p) => Number(p.id.slice(2)) || 0)) + 1;
    const now = Date.now();
    const p: PackerRecord = { id: `PK${String(n).padStart(2, "0")}`, name, pinHash, pinVersion: 1, storeId, active: true, createdAt: now, updatedAt: now };
    list.push(p);
    return packerView(p);
  });
}

/** PATCH /api/admin/packers/:id  { name?, pin?, storeId?, active? }. A new PIN or a block ends old logins. */
export async function editPacker(id: string, body: Record<string, unknown>) {
  const name = body.name === undefined ? undefined : str(body.name, "name", { max: 60 });
  const pinHash = body.pin === undefined ? undefined : hashPin(parsePin(body.pin));
  const storeId = body.storeId === undefined ? undefined : await parseStore(body.storeId);
  if (body.active !== undefined && typeof body.active !== "boolean") throw new ApiError(400, "bad_field", "active must be true or false.");
  const active = body.active as boolean | undefined;
  return change((list) => {
    const p = list.find((x) => x.id === id);
    if (!p) throw new ApiError(404, "not_found", "No such packer.");
    if (name !== undefined) p.name = name;
    if (storeId !== undefined) p.storeId = storeId;
    if (pinHash) {
      p.pinHash = pinHash;
      p.pinVersion++;
    }
    if (active !== undefined && active !== p.active) {
      p.active = active;
      p.pinVersion++;
    }
    p.updatedAt = Date.now();
    return packerView(p);
  });
}
