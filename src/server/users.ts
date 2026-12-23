// Profile, saved addresses and Pakkinti wallet for the logged-in user.
import type { Address, AddressLabel, GeoPoint } from "@/lib/types";
import { ApiError, str } from "./http";
import { getStore, newId, type UserRecord } from "./db";
import { publicMe } from "./auth";
import { isEmail } from "./email";

const LABELS: AddressLabel[] = ["Home", "Work", "Parents", "Other"];

export async function updateProfile(user: UserRecord, body: Record<string, unknown>) {
  const name = body.name === undefined ? undefined : str(body.name, "name", { max: 60, required: false });
  const email = body.email === undefined ? undefined : str(body.email, "email", { max: 120, required: false });
  if (email && !isEmail(email)) throw new ApiError(400, "bad_email", "Enter a valid email address.");
  const u = await getStore().updateUser(user.id, {
    ...(name !== undefined ? { name: name || null } : {}),
    ...(email !== undefined ? { email: email || null } : {}),
  });
  return await publicMe(u);
}

/** A place on the map: undefined when none was sent, null to clear it. */
export function parseSpot(v: unknown): GeoPoint | null | undefined {
  if (v === undefined || v === null) return v;
  const { lat, lng } = v as Partial<Record<keyof GeoPoint, unknown>>;
  if (typeof lat !== "number" || typeof lng !== "number" || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) {
    throw new ApiError(400, "bad_field", "spot must have lat and lng as numbers.");
  }
  return { lat, lng };
}

export function parseAddress(body: Record<string, unknown>, base?: Address): Omit<Address, "id"> {
  const get = (k: keyof Address, max: number, required = true) =>
    body[k] === undefined && base ? String(base[k] ?? "") : str(body[k], k, { max, required });
  const label = (body.label ?? base?.label ?? "Home") as AddressLabel;
  if (!LABELS.includes(label)) throw new ApiError(400, "bad_field", `label must be one of: ${LABELS.join(", ")}.`);
  const phone = get("phone", 10);
  if (!/^[6-9]\d{9}$/.test(phone)) throw new ApiError(400, "bad_field", "phone must be a 10-digit mobile number.");
  const pincode = get("pincode", 6);
  if (!/^\d{6}$/.test(pincode)) throw new ApiError(400, "bad_field", "pincode must be 6 digits.");
  const sent = parseSpot(body.spot);
  const moved = base && (["line1", "area", "city", "pincode"] as const).some((k) => body[k] !== undefined && body[k] !== base[k]);
  const spot = sent === undefined && !moved ? base?.spot : sent; // an address that moved loses its old place on the map
  return {
    label,
    name: get("name", 60),
    phone,
    line1: get("line1", 120),
    area: get("area", 120),
    landmark: get("landmark", 80, false) || undefined,
    city: get("city", 60),
    state: get("state", 60, false) || "Andhra Pradesh",
    pincode,
    isDefault: body.isDefault === undefined ? !!base?.isDefault : !!body.isDefault,
    ...(spot ? { spot } : {}),
  };
}

export async function addAddress(user: UserRecord, body: Record<string, unknown>) {
  const fields = parseAddress(body);
  return getStore().changeAddresses(user.id, (list) => {
    if (list.length >= 10) throw new ApiError(400, "too_many_addresses", "You can save up to 10 addresses.");
    const a: Address = { id: newId("addr"), ...fields, isDefault: fields.isDefault || list.length === 0 };
    if (a.isDefault) list.forEach((x) => (x.isDefault = false));
    return { list: [...list, a], result: a };
  });
}

export async function updateAddress(user: UserRecord, id: string, body: Record<string, unknown>) {
  return getStore().changeAddresses(user.id, (list) => {
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) throw new ApiError(404, "not_found", "Address not found.");
    const a: Address = { id, ...parseAddress(body, list[i]) };
    if (a.isDefault) list.forEach((x) => (x.isDefault = false));
    list[i] = a;
    if (!list.some((x) => x.isDefault)) list[0].isDefault = true;
    return { list, result: a };
  });
}

export async function deleteAddress(user: UserRecord, id: string) {
  return getStore().changeAddresses(user.id, (all) => {
    const list = all.filter((x) => x.id !== id);
    if (list.length === all.length) throw new ApiError(404, "not_found", "Address not found.");
    if (list.length && !list.some((x) => x.isDefault)) list[0].isDefault = true;
    return { list, result: undefined };
  });
}
