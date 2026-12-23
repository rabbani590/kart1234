// The admin's log of price and setting changes: who changed what, from what, to what.
// Call logChange() after the change is saved. It never makes the change itself fail.
import { currentActor } from "./actor";
import { getStore, newId } from "./db";
import { ApiError } from "./http";
import { CHANGE_KINDS, type ChangeEntry, type ChangeKind, type ChangeValue, type ChangedField } from "./store/ops-types";

type NewChange = Pick<ChangeEntry, "kind" | "what" | "ref" | "storeId" | "fields">;

/** Saves one change, or many at once (bulk upload). Entries where nothing changed are left out. */
export async function logChange(change: NewChange | NewChange[]) {
  const list = (Array.isArray(change) ? change : [change]).filter((c) => c.fields.length);
  if (!list.length) return;
  const at = Date.now();
  const by = currentActor();
  try {
    await getStore().addChanges(list.map((c) => ({ id: newId("chg"), at, by, ...c, what: c.what.slice(0, 200) })));
  } catch (e) {
    console.error("[changes] could not save the change log", e);
  }
}

/** A size or add-on: "Half ₹120 (sold out)". */
const word = (v: unknown) => {
  const o = v as { name?: string; price?: number; off?: boolean } | null;
  return o && typeof o === "object" && o.name ? `${o.name} ₹${o.price}${o.off ? " (sold out)" : ""}` : String(v);
};

const plain = (v: unknown): ChangeValue => {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v === "number" || typeof v === "boolean") return v;
  const s = typeof v === "string" ? v : Array.isArray(v) ? v.map(word).join(", ") : JSON.stringify(v);
  return s.length > 200 ? `${s.slice(0, 199)}…` : s;
};

/** The fields that differ. `before` null: something new. `after` null: removed. */
export function diff<T extends object>(before: T | null, after: T | null, fields: readonly (keyof T & string)[]): ChangedField[] {
  return fields.flatMap((field) => {
    const from = plain(before?.[field]);
    const to = plain(after?.[field]);
    return from === to ? [] : [{ field, from, to }];
  });
}

const PRODUCT_FIELDS = ["price", "mrp", "sizes", "addons", "name", "brand", "unit", "category", "subcategory", "description", "icon", "photo", "tags", "nutrition", "food"] as const;
type ProductLike = Partial<Record<(typeof PRODUCT_FIELDS)[number], unknown>> & { id: number; name: string; unit?: string };

/** The log entry for a product before and after; a new or changed price counts as a price change. */
export function productChange(before: ProductLike | null, after: ProductLike | null, storeId?: string): NewChange {
  const p = (after ?? before)!;
  const fields = diff(before, after, before && after ? PRODUCT_FIELDS : ["price", "mrp", "sizes", "addons"]);
  if (!before) fields.unshift({ field: "added", from: null, to: p.name });
  if (!after) fields.unshift({ field: "removed", from: p.name, to: null });
  const kind = after && fields.some((f) => ["price", "mrp", "sizes", "addons"].includes(f.field)) ? "price" : "product";
  return { kind, what: p.unit ? `${p.name} (${p.unit})` : p.name, ref: String(p.id), ...(storeId ? { storeId } : {}), fields };
}

export async function listChanges(q: { kind?: string | null; search?: string | null; after?: string | null; limit: number }) {
  if (q.kind && !CHANGE_KINDS.includes(q.kind as ChangeKind)) throw new ApiError(400, "bad_field", `kind must be one of: ${CHANGE_KINDS.join(", ")}.`);
  const [at, id] = (q.after ?? "").split("~"); // "<time>~<id>" of the last entry shown
  if (q.after && !(Number(at) > 0 && id)) throw new ApiError(400, "bad_field", "after must be the next value of the page before.");
  const changes = await getStore().changes({ kind: (q.kind as ChangeKind) || undefined, search: q.search ?? undefined, after: q.after ? { at: Number(at), id } : undefined, limit: q.limit });
  const last = changes[changes.length - 1];
  return { changes, next: changes.length === q.limit ? `${last.at}~${last.id}` : null };
}
