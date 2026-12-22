// Products and prices of one branch (a store the admin created that shares the main product list).
// What its owner changes counts only in the areas that branch serves: their own prices, shared
// products they don't sell, and products only they sell. The shared list itself stays the admin's
// and the main store's.
import type { Product } from "@/lib/types";
import { checkPrice, LOW_STOCK, parseFields, productRecord, type FullFields } from "./admin-catalog";
import { BRANCHES_KEY, branchesDoc, cacheBranches, catalog, EMPTY_BRANCH, storeCatalog, withStock, type ApiProduct, type BranchCatalog, type BranchesDoc, type ProductEdit } from "./catalog";
import { logChange, productChange } from "./changes";
import { getStore } from "./db";
import { ApiError, int } from "./http";
import { BRANCH_OWN_FIELDS, BRANCH_SHARED_FIELDS, onlyAllowed } from "./owner-powers";

/** Numbers of branches' own products start here: above the shared list, below the local shops' items. */
const OWN_FROM = 100_000;
const MAX_OWN = 1000;

export type BranchProduct = ApiProduct & {
  own: boolean; // only this branch sells it
  hidden: boolean; // a shared product this branch doesn't sell
  shared?: { price: number; mrp: number }; // the shared price, when the branch has its own
};

export async function changeBranch<R>(storeId: string, change: (b: BranchCatalog, nextId: () => number) => R): Promise<R> {
  const { doc, result } = await getStore().updateDoc<BranchesDoc, { doc: BranchesDoc; result: R }>(BRANCHES_KEY, (cur) => {
    const doc: BranchesDoc = { last: cur?.last ?? 0, stores: { ...cur?.stores } };
    const old = doc.stores[storeId] ?? EMPTY_BRANCH;
    const b: BranchCatalog = { prices: { ...old.prices }, hidden: [...old.hidden], added: [...old.added] };
    const result = change(b, () => OWN_FROM + ++doc.last);
    doc.stores[storeId] = b;
    return { value: doc, result: { doc, result } };
  });
  cacheBranches(doc);
  return result;
}

async function views(storeId: string) {
  const [{ products }, { byId: shared }, branches, stock] = await Promise.all([storeCatalog(storeId, true), catalog(), branchesDoc(), getStore().stock(undefined, storeId)]);
  const b = branches.stores[storeId] ?? EMPTY_BRANCH;
  const hidden = new Set(b.hidden);
  const own = new Set(b.added.map((p) => p.id));
  return products.map((p): BranchProduct => {
    const s = shared.get(p.id);
    return { ...withStock(p, stock), own: own.has(p.id), hidden: hidden.has(p.id), ...(b.prices[p.id] && s ? { shared: { price: s.price, mrp: s.mrp } } : {}) };
  });
}

export async function branchProducts(storeId: string, q: { search?: string | null; category?: string | null; lowStock?: boolean; page: number; limit: number }) {
  let list = await views(storeId);
  const s = q.search?.trim().toLowerCase();
  if (s) list = list.filter((p) => p.name.toLowerCase().includes(s) || p.brand.toLowerCase().includes(s) || String(p.id) === s);
  if (q.category === "own") list = list.filter((p) => p.own);
  else if (q.category === "hidden") list = list.filter((p) => p.hidden);
  else if (q.category) list = list.filter((p) => p.category === q.category);
  if (q.lowStock) list = list.filter((p) => !p.hidden && p.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock);
  const start = (q.page - 1) * q.limit;
  return { items: list.slice(start, start + q.limit), total: list.length, page: q.page, limit: q.limit };
}

export async function branchProduct(storeId: string, id: number) {
  const p = (await views(storeId)).find((x) => x.id === id);
  if (!p) throw new ApiError(404, "not_found", "Product not found.");
  return p;
}

/** Puts a new product of the branch's own in `b`; the caller sets its stock. */
export function addOwn(b: BranchCatalog, nextId: () => number, fields: FullFields, body: Record<string, unknown>): Product {
  if (b.added.length >= MAX_OWN) throw new ApiError(409, "too_many", `A store can add ${MAX_OWN} products of its own.`);
  if (b.added.some((p) => p.name.toLowerCase() === fields.name.toLowerCase() && p.unit.toLowerCase() === fields.unit.toLowerCase())) {
    throw new ApiError(409, "exists", `${fields.name} (${fields.unit}) is already on your list.`);
  }
  const p = productRecord(nextId(), fields, body);
  b.added.push(p);
  return p;
}

export async function addBranchProduct(storeId: string, body: Record<string, unknown>) {
  const fields = (await parseFields(body, true)) as FullFields;
  checkPrice(fields);
  const qty = int(body.stock, "stock", 0, 100_000, 0);
  const p = await changeBranch(storeId, (b, nextId) => addOwn(b, nextId, fields, body));
  await getStore().setStock(p.id, qty, storeId);
  await logChange(productChange(null, p, storeId));
  return branchProduct(storeId, p.id);
}

/** Where nobody typed an MRP it is the price, and stays so when the price changes. */
const mrpFollows = (now: { price: number; mrp: number }, f: ProductEdit) => (f.price !== undefined && f.mrp === undefined && now.mrp === now.price ? { mrp: f.price } : {});

/** Changes one product in `b`. `shared` is the product on the shared list, if it is there. */
export function editIn(b: BranchCatalog, id: number, shared: Product | undefined, fields: ProductEdit, body: Record<string, unknown>) {
  const own = b.added.findIndex((p) => p.id === id);
  if (own >= 0) {
    onlyAllowed(body, BRANCH_OWN_FIELDS);
    const next = { ...b.added[own], ...fields, ...mrpFollows(b.added[own], fields) };
    checkPrice(next);
    b.added[own] = next;
    return;
  }
  if (!shared) throw new ApiError(404, "not_found", "Product not found.");
  onlyAllowed(body, BRANCH_SHARED_FIELDS);
  if (body.price === null) delete b.prices[id];
  else if (fields.price !== undefined || fields.mrp !== undefined) {
    const now = b.prices[id] ?? { price: shared.price, mrp: shared.mrp };
    const next = { price: fields.price ?? now.price, mrp: fields.mrp ?? now.mrp, ...mrpFollows(now, fields) };
    checkPrice(next);
    if (next.price === shared.price && next.mrp === shared.mrp) delete b.prices[id];
    else b.prices[id] = next;
  }
  if (body.hidden !== undefined) {
    if (typeof body.hidden !== "boolean") throw new ApiError(400, "bad_field", "hidden must be true or false.");
    b.hidden = [...b.hidden.filter((x) => x !== id), ...(body.hidden ? [id] : [])];
  }
}

/** { price: null } goes back to the shared price; { hidden: true } stops selling a shared product here. */
export async function editBranchProduct(storeId: string, id: number, body: Record<string, unknown>) {
  const { price, ...rest } = body;
  const fields = await parseFields(price === null ? rest : body, false);
  const qty = body.stock === undefined ? undefined : int(body.stock, "stock", 0, 100_000);
  const { byId } = await catalog();
  const before = await branchProduct(storeId, id);
  if (Object.keys(body).some((k) => k !== "stock")) await changeBranch(storeId, (b) => editIn(b, id, byId.get(id), fields, body));
  if (qty !== undefined) await getStore().setStock(id, qty, storeId);
  const after = await branchProduct(storeId, id);
  const change = productChange(before, after, storeId);
  if (before.hidden !== after.hidden) change.fields.push({ field: "hidden", from: before.hidden, to: after.hidden });
  await logChange(change);
  return after;
}

export async function deleteBranchProduct(storeId: string, id: number) {
  const gone = await changeBranch(storeId, (b) => {
    const p = b.added.find((x) => x.id === id);
    const left = b.added.filter((p) => p.id !== id);
    if (!p) throw new ApiError(403, "admin_only", "This product is shared by every store. You can stop selling it in your store instead.");
    b.added = left;
    return p;
  });
  await getStore().setStock(id, 0, storeId);
  await logChange(productChange(gone, null, storeId));
}

