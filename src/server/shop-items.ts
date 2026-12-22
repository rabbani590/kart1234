// What local shops sell. Each shop's items are one document ("shop_items:ST03"), apart from
// Pakkinti Basket's own catalogue, and their stock is in the same table as the branches' stock.
// The owner changes them from the store app and the admin from the Stores page.
import { discountOf, readyList, searchIn } from "@/lib/api";
import { isCounted, isShopItem, itemId, kindInfo, NOT_COUNTED, shopIdOf, type ShopItem, type ShopItemView } from "@/lib/shops";
import type { Product } from "@/lib/types";
import { catalog } from "./catalog";
import { logChange, productChange } from "./changes";
import { getStore } from "./db";
import { ApiError, int, str } from "./http";
import { dropPhoto, shopPhoto } from "./photos";
import { storeById, isLocalShop, type LocalShop } from "./stores";

type ItemsDoc = { next: number; items: ShopItem[]; sections?: string[] }; // next: numbers are never used twice, so old orders keep their meaning. sections: made before they have an item

const KEY = (shopId: string) => `shop_items:${shopId}`;
const MAX_ITEMS = 1000;
export const LOW = 5;

const g = globalThis as unknown as { __kartShopItems?: Map<string, { at: number; items: ShopItem[]; sections: string[] }> };
const cache = (g.__kartShopItems ??= new Map());
const CACHE_MS = 5000; // other server copies pick up a shop's changes within 5 s

export async function shopItems(shopId: string): Promise<ShopItem[]> {
  const c = cache.get(shopId);
  if (c && Date.now() - c.at < CACHE_MS) return c.items;
  const doc = await getStore().getDoc<ItemsDoc>(KEY(shopId));
  const items = doc?.items ?? [];
  cache.set(shopId, { at: Date.now(), items, sections: doc?.sections ?? [] });
  return items;
}
/** Sections the owner made that may have no item yet. */
async function madeSections(shopId: string) {
  await shopItems(shopId);
  return cache.get(shopId)!.sections;
}

async function changeItems<R>(shopId: string, change: (doc: ItemsDoc) => R) {
  const { items, sections, result } = await getStore().updateDoc<ItemsDoc, { items: ShopItem[]; sections: string[]; result: R }>(KEY(shopId), (cur) => {
    const doc: ItemsDoc = { next: cur?.next ?? 1, items: [...(cur?.items ?? [])], ...(cur?.sections ? { sections: [...cur.sections] } : {}) };
    const result = change(doc);
    return { value: doc, result: { items: doc.items, sections: doc.sections ?? [], result } };
  });
  cache.set(shopId, { at: Date.now(), items, sections });
  return result;
}

/** Finds products by id, whoever sells them. */
export async function productLookup(ids: number[]): Promise<(id: number) => ShopItem | undefined> {
  const shops = [...new Set(ids.flatMap((id) => shopIdOf(id) ?? []))];
  const [{ byId }, ...lists] = await Promise.all([catalog(), ...shops.map(shopItems)]);
  const found = new Map<number, ShopItem>(lists.flat().map((p) => [p.id, p]));
  return (id) => (isShopItem(id) ? found.get(id) : byId.get(id));
}

/** The products one store sells: a local shop's own items, or the shared catalogue. */
export async function productsOf(storeId?: string): Promise<Product[]> {
  if (storeId && isLocalShop(await storeById(storeId))) return shopItems(storeId);
  return (await catalog()).products;
}

export function itemView(p: ShopItem, stock: Record<number, number>): ShopItemView {
  const n = stock[p.id] ?? 0;
  return { ...p, stock: n, inStock: n > 0, discount: discountOf(p) };
}
/** The same for the shop's own people, who also switch items on and off. */
const ownerItem = (p: ShopItem, stock: Record<number, number>) => {
  const v = itemView(p, stock);
  // A sold out item has no stock to tell by, so it keeps how it was sold before.
  return { ...v, section: p.subcategory, available: v.inStock, counted: v.stock ? isCounted(v.stock) : !p.uncounted };
};

/** Sections in the order the shop type usually lists them, then the shop's own. */
export function sectionsOf(kind: string, items: ShopItem[]) {
  const used = [...new Set(items.map((p) => p.subcategory))];
  const usual = kindInfo(kind)?.sections ?? [];
  return [...usual.filter((s) => used.includes(s)), ...used.filter((s) => !usual.includes(s))];
}

export async function localShop(id: string): Promise<LocalShop> {
  const s = await storeById(id);
  if (!isLocalShop(s)) throw new ApiError(404, "not_found", "No such shop.");
  return s;
}

export async function listShopItems(shop: LocalShop, q: { search?: string | null; section?: string | null; lowStock?: boolean; page: number; limit: number }) {
  const [all, stock, made] = await Promise.all([shopItems(shop.id), getStore().stock(undefined, shop.id), madeSections(shop.id)]);
  const s = q.search?.trim().toLowerCase();
  let list = all.map((p) => ownerItem(p, stock));
  if (s) list = list.filter((p) => p.name.toLowerCase().includes(s) || p.subcategory.toLowerCase().includes(s) || String(p.id) === s);
  if (q.section) list = list.filter((p) => p.subcategory === q.section);
  if (q.lowStock) list = list.filter((p) => p.stock <= LOW).sort((a, b) => a.stock - b.stock);
  const start = (q.page - 1) * q.limit;
  const k = kindInfo(shop.kind)!;
  return {
    items: list.slice(start, start + q.limit),
    total: list.length,
    page: q.page,
    limit: q.limit,
    sections: [...new Set([...sectionsOf(shop.kind, all), ...made])],
    kind: { id: k.id, name: k.name, icon: k.icon, licence: k.licence, sections: k.sections },
  };
}

// ---------- Changes ----------

const FIELDS = ["name", "section", "subcategory", "unit", "price", "mrp", "icon", "description", "veg", "rx", "photo", "stock", "available"];

function flag(v: unknown, field: string) {
  if (typeof v !== "boolean") throw new ApiError(400, "bad_field", `${field} must be true or false.`);
  return v;
}

/** The fields that were sent, checked, except `photo`; `full` asks for everything a new item needs. */
function itemFields(shop: LocalShop, body: Record<string, unknown>, full: boolean) {
  const extra = Object.keys(body).filter((k) => !FIELDS.includes(k));
  if (extra.length) throw new ApiError(400, "bad_field", `Unknown fields: ${extra.join(", ")}.`);
  const f: Partial<ShopItem> = {};
  if (body.name !== undefined || full) f.name = str(body.name, "name", { max: 80 });
  const section = body.section ?? body.subcategory;
  if (section !== undefined || full) f.subcategory = str(section, "section", { max: 40 });
  if (body.unit !== undefined || full) f.unit = str(body.unit, "unit", { max: 30 });
  if (body.icon !== undefined || full) f.icon = str(body.icon, "icon", { max: 16, required: false }) || kindInfo(shop.kind)!.icon;
  if (body.description !== undefined || full) f.description = str(body.description, "description", { max: 500, required: false });
  if (body.price !== undefined || full) f.price = int(body.price, "price", 1, 100_000);
  if (body.mrp !== undefined || full) f.mrp = int(body.mrp, "mrp", 1, 100_000, f.price);
  if (body.veg !== undefined) f.veg = flag(body.veg, "veg");
  else if (full && shop.kind === "restaurant") throw new ApiError(400, "missing_field", "Say whether it is veg or non-veg.");
  if (body.rx !== undefined) f.rx = flag(body.rx, "rx");
  else if (full && shop.kind === "medical") throw new ApiError(400, "missing_field", "Say whether it needs a doctor's prescription.");
  return f;
}

/** `stock` is a count; `available` switches an item on without counting it. */
function stockField(body: Record<string, unknown>): number | undefined {
  if (body.stock !== undefined) return int(body.stock, "stock", 0, NOT_COUNTED);
  if (body.available !== undefined) return flag(body.available, "available") ? NOT_COUNTED : 0;
  return undefined;
}

/** Remembers whether an item is sold by count; switching it to sold out changes nothing about that. */
const countingField = (qty: number | undefined): Pick<ShopItem, "uncounted"> => (qty ? { uncounted: !isCounted(qty) } : {});

function checkPrice(p: { price: number; mrp: number }) {
  if (p.price > p.mrp) throw new ApiError(400, "price_over_mrp", "Price can't be more than the MRP.");
}

/**
 * A medical shop's items wait for the admin's approval, so that a prescription medicine marked
 * wrongly by mistake never goes on sale. What the admin adds or changes is approved by that.
 */
const needsApproval = (shop: LocalShop, by: "owner" | "admin") => shop.kind === "medical" && by === "owner";

export async function addShopItem(shop: LocalShop, body: Record<string, unknown>, by: "owner" | "admin" = "owner") {
  const f = itemFields(shop, body, true) as ShopItem;
  checkPrice(f);
  if (body.photo) f.photo = await shopPhoto(shop.id, body.photo);
  const qty = stockField(body) ?? (shop.kind === "restaurant" ? NOT_COUNTED : 0);
  const item = await changeItems(shop.id, (doc) => {
    if (doc.items.length >= MAX_ITEMS) throw new ApiError(409, "too_many", `A shop can list ${MAX_ITEMS} items.`);
    const same = doc.items.find((p) => p.name.toLowerCase() === f.name.toLowerCase() && p.unit.toLowerCase() === f.unit.toLowerCase());
    if (same) throw new ApiError(409, "exists", `${same.name} (${same.unit}) is already on the list.`);
    const id = itemId(shop.id, doc.next++);
    const p: ShopItem = { ...f, ...countingField(qty), id, slug: `shop-${id}`, group: `shop-${id}`, brand: "", category: "local-shop", tags: [], rating: 0, ratingCount: 0, ...(needsApproval(shop, by) && !f.rx ? { pending: true } : {}) };
    doc.items.push(p);
    return p;
  });
  await getStore().setStock(item.id, qty, shop.id);
  await logChange(productChange(null, item, shop.id));
  return ownerItem(item, { [item.id]: qty });
}

/** A new section to list items under. Customers see it once it has an item. */
export async function addShopSection(shop: LocalShop, value: unknown) {
  const name = str(value, "name", { max: 40 });
  await changeItems(shop.id, (doc) => {
    const used = [...sectionsOf(shop.kind, doc.items), ...(doc.sections ?? [])];
    if (used.some((s) => s.toLowerCase() === name.toLowerCase())) throw new ApiError(409, "exists", `You already have the category ${name}.`);
    if (used.length >= 60) throw new ApiError(409, "too_many", "A shop can have 60 categories.");
    doc.sections = [...(doc.sections ?? []), name];
  });
  return name;
}

export async function editShopItem(shop: LocalShop, id: number, body: Record<string, unknown>, by: "owner" | "admin" = "owner") {
  const { approved, ...rest } = body;
  if (approved !== undefined && (by !== "admin" || typeof approved !== "boolean")) throw new ApiError(403, "admin_only", "Only the Pakkinti Basket admin approves items.");
  const f: Partial<ShopItem> = itemFields(shop, rest, false);
  if (approved !== undefined) f.pending = !approved;
  if (rest.photo !== undefined) f.photo = (await shopPhoto(shop.id, rest.photo)) || undefined;
  const qty = stockField(rest);
  Object.assign(f, countingField(qty));
  const find = (items: ShopItem[]) => {
    const i = items.findIndex((p) => p.id === id);
    if (i < 0) throw new ApiError(404, "not_found", "Item not found.");
    return i;
  };
  let before: ShopItem | undefined;
  const item = Object.keys(f).length
    ? await changeItems(shop.id, (doc) => {
        const i = find(doc.items);
        const old = (before = doc.items[i]);
        // Without its own MRP the old one follows the price, as when the item was added.
        const next = { ...old, ...f, ...(f.price !== undefined && f.mrp === undefined && old.mrp === old.price ? { mrp: f.price } : {}) };
        checkPrice(next);
        // Renamed or described differently, it may be another medicine: ask for approval again.
        if (needsApproval(shop, by) && ["name", "description", "rx", "unit", "photo"].some((k) => k in f && f[k as "name"] !== old[k as "name"])) next.pending = !next.rx;
        return (doc.items[i] = next);
      })
    : await shopItems(shop.id).then((items) => items[find(items)]);
  if ("photo" in f) await dropPhoto(shop.id, before?.photo, item.photo);
  if (qty !== undefined) await getStore().setStock(id, qty, shop.id);
  if (before) await logChange(productChange(before, item, shop.id));
  return ownerItem(item, await getStore().stock([id], shop.id));
}

export async function deleteShopItem(shop: LocalShop, id: number) {
  const gone = await changeItems(shop.id, (doc) => {
    const old = doc.items.find((p) => p.id === id);
    const left = doc.items.filter((p) => p.id !== id);
    if (left.length === doc.items.length) throw new ApiError(404, "not_found", "Item not found.");
    doc.items = left;
    return old!;
  });
  await dropPhoto(shop.id, gone.photo, undefined);
  await getStore().setStock(id, 0, shop.id);
  await logChange(productChange(gone, null, shop.id));
}

/** Common products a shop can copy from, so the owner only types the price. Our own list has made-up prices, so it sends none. */
export function searchReadyList(q: { search?: string | null; page: number; limit: number }) {
  const all = readyList();
  const list = q.search?.trim() ? searchIn(all, q.search) : all;
  const start = (q.page - 1) * q.limit;
  return { items: list.slice(start, start + q.limit).map(({ name, unit, icon }) => ({ name, unit, icon })), total: list.length };
}
