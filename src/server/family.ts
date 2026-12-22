// Family accounts: one shared Pakkinti wallet (the owner's), members who log in on their own
// phones, and a monthly spending limit for each member that every order is checked against.
import { randomInt } from "node:crypto";
import { normalizeCode, RELATIONS, type Relation } from "@/lib/family";
import { startOfMonthIST } from "@/lib/khata";
import { ApiError, int, str } from "./http";
import { AlreadyInFamily, getStore, newId, type UserRecord } from "./db";
import { toApiOrder } from "./orders";
import type { FamilyRecord, MemberRecord } from "./store/accounts-types";
import { parseAddress } from "./users";

const MAX_MEMBERS = 12;
// No 0/O or 1/I/L, so a code can be read out over the phone.
const CODE_CHARS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const newCode = () => Array.from({ length: 8 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");

const inFamily = () => new ApiError(409, "already_in_family", "You're already in a family account. Leave it first.");
const notFound = () => new ApiError(404, "no_family", "You're not in a family account yet.");

export const memberOf = (f: FamilyRecord, user: UserRecord) => f.members.find((m) => m.userId === user.id)!;

async function view(f: FamilyRecord, user: UserRecord) {
  const me = memberOf(f, user);
  const spent = await getStore().memberSpend(f.members.map((m) => m.id), startOfMonthIST(Date.now()));
  return {
    id: f.id,
    name: f.name,
    code: `PB-${f.code}`,
    me: me.id,
    isOwner: !!me.owner,
    homeAddress: f.homeAddress ?? null,
    spentThisMonth: Object.values(spent).reduce((a, b) => a + b, 0),
    members: f.members.map((m) => ({
      id: m.id,
      name: m.name,
      phone: m.phone,
      relation: m.relation,
      owner: !!m.owner,
      joined: !!m.userId,
      limit: m.limit ?? null,
      spent: spent[m.id] ?? 0,
      left: m.limit ? Math.max(0, m.limit - (spent[m.id] ?? 0)) : null,
    })),
  };
}

export async function getFamily(user: UserRecord) {
  const f = await getStore().familyOf(user.id);
  return f ? view(f, user) : null;
}

function memberFields(raw: unknown, base?: MemberRecord): Omit<MemberRecord, "id" | "userId" | "owner"> {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const name = b.name === undefined && base ? base.name : str(b.name, "name", { max: 60 });
  const phone = b.phone === undefined && base ? base.phone : str(b.phone, "phone", { max: 10 });
  if (!/^[6-9]\d{9}$/.test(phone)) throw new ApiError(400, "bad_field", "phone must be a 10-digit mobile number.");
  const relation = (b.relation ?? base?.relation ?? "Other") as Relation;
  if (!RELATIONS.includes(relation)) throw new ApiError(400, "bad_field", `relation must be one of: ${RELATIONS.join(", ")}.`);
  // null or 0 = no limit
  const limit = b.limit === undefined ? base?.limit : int(b.limit, "limit", 0, 1_000_000, 0) || undefined;
  return { name, phone, relation, ...(limit ? { limit } : {}) };
}

export async function createFamily(user: UserRecord, body: Record<string, unknown>) {
  const name = str(body.name, "name", { max: 60 });
  const myName = str(body.myName, "myName", { max: 60, required: false }) || user.name || "Me";
  if (body.members !== undefined && !Array.isArray(body.members)) throw new ApiError(400, "bad_field", "members must be a list.");
  const others = (body.members as unknown[] | undefined) ?? [];
  if (others.length >= MAX_MEMBERS) throw tooMany();
  const f: FamilyRecord = {
    id: newId("fam"),
    name,
    code: newCode(),
    ownerId: user.id,
    createdAt: Date.now(),
    members: [
      { id: newId("mem"), userId: user.id, name: myName, phone: user.phone, relation: "Self", owner: true },
      ...others.map((m) => ({ id: newId("mem"), ...memberFields(m) })),
    ],
  };
  try {
    await getStore().createFamily(f);
  } catch (e) {
    if (e instanceof AlreadyInFamily) throw inFamily();
    throw e;
  }
  return view(f, user);
}

const tooMany = () => new ApiError(400, "too_many_members", `A family can have up to ${MAX_MEMBERS} people.`);

/** Runs a change that only the owner may make. */
async function ownerChange(user: UserRecord, fn: (f: FamilyRecord) => FamilyRecord) {
  const mine = await getStore().familyOf(user.id);
  if (!mine) throw notFound();
  const f = await getStore().changeFamily(mine.id, (f) => {
    if (f.ownerId !== user.id) throw new ApiError(403, "owner_only", "Only the family owner can change this.");
    return fn(f);
  });
  if (!f) throw notFound();
  return view(f, user);
}

export async function updateFamily(user: UserRecord, body: Record<string, unknown>) {
  const name = body.name === undefined ? undefined : str(body.name, "name", { max: 60 });
  const home = body.homeAddress === undefined ? undefined : body.homeAddress === null ? null : parseAddress(body.homeAddress as Record<string, unknown>);
  return ownerChange(user, (f) => {
    const next = { ...f, ...(name ? { name } : {}), ...(home ? { homeAddress: home } : {}) };
    if (home === null) delete next.homeAddress;
    if (body.newCode === true) next.code = newCode(); // the old invite stops working
    return next;
  });
}

export async function addMember(user: UserRecord, body: Record<string, unknown>) {
  const m: MemberRecord = { id: newId("mem"), ...memberFields(body) };
  return ownerChange(user, (f) => {
    if (f.members.length >= MAX_MEMBERS) throw tooMany();
    return { ...f, members: [...f.members, m] };
  });
}

export async function updateMember(user: UserRecord, id: string, body: Record<string, unknown>) {
  return ownerChange(user, (f) => {
    const old = f.members.find((m) => m.id === id);
    if (!old) throw new ApiError(404, "not_found", "Family member not found.");
    const fields = memberFields(body, old);
    if (old.userId && fields.phone !== old.phone) throw new ApiError(409, "member_joined", "This person has already joined with that number. Remove them and add the new number.");
    const next: MemberRecord = { id, ...(old.userId ? { userId: old.userId } : {}), ...(old.owner ? { owner: true } : {}), ...fields };
    return { ...f, members: f.members.map((m) => (m.id === id ? next : m)) };
  });
}

export async function removeMember(user: UserRecord, id: string) {
  return ownerChange(user, (f) => {
    const m = f.members.find((x) => x.id === id);
    if (!m) throw new ApiError(404, "not_found", "Family member not found.");
    if (m.owner) throw new ApiError(400, "is_owner", "The owner can't be removed. Delete the family account instead.");
    return { ...f, members: f.members.filter((x) => x.id !== id) };
  });
}

/**
 * The code alone is not enough, because joining opens the shared wallet: the owner must
 * also have added this phone number, which the login OTP has already proved.
 */
export async function joinFamily(user: UserRecord, code: string) {
  const store = getStore();
  const found = await store.familyByCode(normalizeCode(code));
  const refused = new ApiError(404, "bad_code", "We couldn't match that code with your number. Check the code, and ask the family owner to add your mobile number.");
  if (!found) throw refused;
  try {
    const f = await store.changeFamily(found.id, (f) => {
      if (f.members.some((m) => m.userId === user.id)) throw inFamily();
      const spot = f.members.find((m) => !m.userId && m.phone === user.phone);
      if (!spot) throw refused;
      return { ...f, members: f.members.map((m) => (m.id === spot.id ? { ...m, userId: user.id } : m)) };
    });
    if (!f) throw refused;
    return await view(f, user);
  } catch (e) {
    if (e instanceof AlreadyInFamily) throw inFamily();
    throw e;
  }
}

/** A member leaves; when the owner leaves, the family account is deleted. */
export async function leaveFamily(user: UserRecord) {
  const f = await getStore().familyOf(user.id);
  if (!f) throw notFound();
  await getStore().changeFamily(f.id, (f) => (f.ownerId === user.id ? null : { ...f, members: f.members.filter((m) => m.userId !== user.id) }));
}

/** Orders placed for the family: all of them for the owner, their own for everyone else. */
export async function familyOrders(user: UserRecord, limit: number) {
  const f = await getStore().familyOf(user.id);
  if (!f) throw notFound();
  const me = memberOf(f, user);
  const orders = await getStore().memberOrders(me.owner ? f.members.map((m) => m.id) : [me.id], limit);
  const now = Date.now();
  return orders.map((o) => toApiOrder(o, now));
}
