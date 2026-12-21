// Profile, saved addresses and Kart wallet for the logged-in user.
import type { Address, AddressLabel } from "@/lib/types";
import { ApiError, str } from "./http";
import { newId, write, type UserRecord } from "./db";
import { publicUser } from "./auth";

const LABELS: AddressLabel[] = ["Home", "Work", "Parents", "Other"];

export function updateProfile(user: UserRecord, body: Record<string, unknown>) {
  const name = body.name === undefined ? undefined : str(body.name, "name", { max: 60, required: false });
  const email = body.email === undefined ? undefined : str(body.email, "email", { max: 120, required: false });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "bad_email", "Enter a valid email address.");
  return write((d) => {
    const u = d.users.find((x) => x.id === user.id)!;
    if (name !== undefined) u.name = name || undefined;
    if (email !== undefined) u.email = email || undefined;
    return publicUser(u);
  });
}

function parseAddress(body: Record<string, unknown>, base?: Address): Omit<Address, "id"> {
  const get = (k: keyof Address, max: number, required = true) =>
    body[k] === undefined && base ? String(base[k] ?? "") : str(body[k], k, { max, required });
  const label = (body.label ?? base?.label ?? "Home") as AddressLabel;
  if (!LABELS.includes(label)) throw new ApiError(400, "bad_field", `label must be one of: ${LABELS.join(", ")}.`);
  const phone = get("phone", 10);
  if (!/^[6-9]\d{9}$/.test(phone)) throw new ApiError(400, "bad_field", "phone must be a 10-digit mobile number.");
  const pincode = get("pincode", 6);
  if (!/^\d{6}$/.test(pincode)) throw new ApiError(400, "bad_field", "pincode must be 6 digits.");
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
  };
}

export function addAddress(user: UserRecord, body: Record<string, unknown>) {
  const fields = parseAddress(body);
  return write((d) => {
    const u = d.users.find((x) => x.id === user.id)!;
    if (u.addresses.length >= 10) throw new ApiError(400, "too_many_addresses", "You can save up to 10 addresses.");
    const a: Address = { id: newId("addr"), ...fields, isDefault: fields.isDefault || u.addresses.length === 0 };
    if (a.isDefault) u.addresses.forEach((x) => (x.isDefault = false));
    u.addresses.push(a);
    return a;
  });
}

export function updateAddress(user: UserRecord, id: string, body: Record<string, unknown>) {
  return write((d) => {
    const u = d.users.find((x) => x.id === user.id)!;
    const i = u.addresses.findIndex((x) => x.id === id);
    if (i < 0) throw new ApiError(404, "not_found", "Address not found.");
    const a: Address = { id, ...parseAddress(body, u.addresses[i]) };
    if (a.isDefault) u.addresses.forEach((x) => (x.isDefault = false));
    u.addresses[i] = a;
    if (!u.addresses.some((x) => x.isDefault)) u.addresses[0].isDefault = true;
    return a;
  });
}

export function deleteAddress(user: UserRecord, id: string) {
  write((d) => {
    const u = d.users.find((x) => x.id === user.id)!;
    const before = u.addresses.length;
    u.addresses = u.addresses.filter((x) => x.id !== id);
    if (u.addresses.length === before) throw new ApiError(404, "not_found", "Address not found.");
    if (u.addresses.length && !u.addresses.some((x) => x.isDefault)) u.addresses[0].isDefault = true;
  });
}
