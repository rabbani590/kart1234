// Ready boxes the admin makes (see src/lib/boxes.ts) and the picture lists of Kids corner, kept in the "boxes" document.
import { BOX_KINDS, KIDS_LISTS, MAX_BOXES, MAX_BOX_ITEMS, MAX_BOX_QTY, MAX_KIDS_LIST, openBox, type BoxKind, type KidsLists, type PublicBoxes, type ReadyBox } from "@/lib/boxes";
import type { Product } from "@/lib/types";
import { catalog } from "./catalog";
import { diff, logChange } from "./changes";
import { getStore, newId } from "./db";
import { ApiError, int, str } from "./http";

type BoxesDoc = Partial<Record<BoxKind, ReadyBox[]>> & { kidsLists?: KidsLists };
const DOC = "boxes";
const LABEL: Record<BoxKind, string> = { kids: "Snack box", gym: "Gym pack", diet: "Diet basket", ration: "Monthly ration" };

const g = globalThis as unknown as { __kartBoxes?: { at: number; doc: BoxesDoc } };

async function doc(): Promise<BoxesDoc> {
  const c = g.__kartBoxes;
  if (c && Date.now() - c.at < 5000) return c.doc; // other server copies follow within 5 s
  const d = (await getStore().getDoc<BoxesDoc>(DOC)) ?? {};
  g.__kartBoxes = { at: Date.now(), doc: d };
  return d;
}

/** Everything, for the admin. */
export async function adminBoxes(): Promise<Record<BoxKind, ReadyBox[]> & { kidsLists: KidsLists }> {
  const d = await doc();
  return { kids: d.kids ?? [], gym: d.gym ?? [], diet: d.diet ?? [], ration: d.ration ?? [], kidsLists: { snacks: [], stationery: [], ...d.kidsLists } };
}

/** For the shop and the apps: boxes that are on and whose products are all still sold, and listed products still sold. */
export async function publicBoxes(): Promise<PublicBoxes> {
  const [all, { byId }] = await Promise.all([adminBoxes(), catalog()]);
  const shown = (kind: BoxKind) =>
    all[kind].filter((b) => b.on && openBox(b, (id) => byId.get(id))).map(({ id, name, nameTe, icon, items }) => ({ id, name, nameTe: nameTe || null, icon, items }));
  const sold = (ids: number[]) => ids.filter((id) => byId.has(id));
  return { kids: shown("kids"), gym: shown("gym"), diet: shown("diet"), ration: shown("ration"), kidsLists: { snacks: sold(all.kidsLists.snacks), stationery: sold(all.kidsLists.stationery) } };
}

/** Checks boxes sent by the admin. A product that was taken off sale may stay in a box that already had it; the box is then hidden. */
export function parseBoxes(v: unknown, old: ReadyBox[], byId: ReadonlyMap<number, Product>): ReadyBox[] {
  if (!Array.isArray(v)) throw new ApiError(400, "bad_field", "boxes must be a list.");
  if (v.length > MAX_BOXES) throw new ApiError(400, "too_many", `You can make up to ${MAX_BOXES} boxes.`);
  const seen = new Set<string>();
  return v.map((x) => {
    if (!x || typeof x !== "object" || Array.isArray(x)) throw new ApiError(400, "bad_field", "Each box must be an object.");
    const b = x as Record<string, unknown>;
    const was = old.find((o) => o.id === b.id && !seen.has(o.id));
    const name = str(b.name, "The name of the box", { max: 40 });
    if (!Array.isArray(b.items) || !b.items.length) throw new ApiError(400, "empty_box", `Put at least one product in "${name}".`);
    if (b.items.length > MAX_BOX_ITEMS) throw new ApiError(400, "too_many", `A box can hold up to ${MAX_BOX_ITEMS} different products.`);
    const items = b.items.map((i) => {
      const { id, qty } = (i ?? {}) as { id?: unknown; qty?: unknown };
      if (typeof id !== "number" || !Number.isInteger(id)) throw new ApiError(400, "bad_field", "Each product in a box needs its id.");
      if (!byId.has(id) && !was?.items.some((o) => o.id === id)) throw new ApiError(400, "unknown_product", "One of these products is no longer sold.", { productIds: [id] });
      return { id, qty: int(qty, "How many", 1, MAX_BOX_QTY) };
    });
    if (new Set(items.map((i) => i.id)).size < items.length) throw new ApiError(400, "bad_field", `A product is twice in "${name}". Change how many instead.`);
    if (typeof b.on !== "boolean") throw new ApiError(400, "bad_field", "on must be true or false.");
    const box: ReadyBox = { id: was?.id ?? newId("box"), name, nameTe: str(b.nameTe, "nameTe", { max: 40, required: false }), icon: str(b.icon, "icon", { max: 16, required: false }) || "🎁", on: b.on, items };
    seen.add(box.id);
    return box;
  });
}

/** Body: `{kind, boxes}` replaces all boxes of one kind, `{kidsLists: {snacks?, stationery?}}` the picture lists. Both write to the change log. */
export async function saveBoxes(body: Record<string, unknown>) {
  const { byId } = await catalog();
  const kind = body.boxes === undefined ? null : (body.kind as BoxKind);
  if (kind && !BOX_KINDS.includes(kind)) throw new ApiError(400, "bad_field", `kind must be one of: ${BOX_KINDS.join(", ")}.`);
  const lists = body.kidsLists as Record<string, unknown> | undefined;
  if (lists !== undefined && (!lists || typeof lists !== "object" || Array.isArray(lists))) throw new ApiError(400, "bad_field", "kidsLists must be an object.");
  if (body.boxes === undefined && !lists) throw new ApiError(400, "missing_field", "Send boxes with their kind, or kidsLists.");
  const { before, after } = await getStore().updateDoc<BoxesDoc, { before: BoxesDoc; after: BoxesDoc }>(DOC, (cur) => {
    const before = cur ?? {};
    const after: BoxesDoc = { ...before };
    if (kind) after[kind] = parseBoxes(body.boxes, before[kind] ?? [], byId);
    if (lists) {
      const next = { snacks: [], stationery: [], ...before.kidsLists } as KidsLists;
      for (const k of KIDS_LISTS) if (lists[k] !== undefined) next[k] = parseIds(lists[k], next[k], byId);
      after.kidsLists = next;
    }
    return { value: after, result: { before, after } };
  });
  g.__kartBoxes = { at: Date.now(), doc: after };
  const nameOf = (id: number) => byId.get(id)?.name ?? `#${id}`;
  const words = (b?: ReadyBox) => (b ? { ...b, items: b.items.map((i) => `${i.qty} x ${nameOf(i.id)}`).join(", ") } : null);
  const was = (kind && before[kind]) || [];
  const now = (kind && after[kind]) || [];
  const listNames = (d: BoxesDoc) => ({ snacks: d.kidsLists?.snacks.map(nameOf) ?? [], stationery: d.kidsLists?.stationery.map(nameOf) ?? [] });
  await logChange([
    ...[...new Set([...was, ...now].map((b) => b.id))].map((id) => {
      const [a, b] = [was.find((x) => x.id === id), now.find((x) => x.id === id)];
      return { kind: "promotion" as const, what: `${LABEL[kind!]}: ${(b ?? a)!.name}`, ref: id, fields: diff(words(a), words(b), ["name", "nameTe", "icon", "on", "items"]) };
    }),
    { kind: "promotion" as const, what: "Kids corner pictures", fields: diff(listNames(before), listNames(after), ["snacks", "stationery"]) },
  ]);
  return adminBoxes();
}

/** A product taken off sale meanwhile just drops off the list. */
function parseIds(v: unknown, old: number[], byId: ReadonlyMap<number, Product>): number[] {
  if (!Array.isArray(v) || v.some((id) => !Number.isInteger(id))) throw new ApiError(400, "bad_field", "The picture lists must be lists of product ids.");
  const ids = [...new Set(v as number[])];
  if (ids.length > MAX_KIDS_LIST) throw new ApiError(400, "too_many", `A picture list can hold up to ${MAX_KIDS_LIST} products.`);
  const gone = ids.filter((id) => !byId.has(id));
  if (gone.some((id) => !old.includes(id))) throw new ApiError(400, "unknown_product", "One of these products is no longer sold.", { productIds: gone });
  return ids.filter((id) => byId.has(id));
}
