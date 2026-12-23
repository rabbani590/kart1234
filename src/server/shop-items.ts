// What local shops sell. Each shop's items are one document ("shop_items:ST03"), apart from
// Pakkinti Basket's own catalogue, and their stock is in the same table as the branches' stock.
// The owner changes them from the store app and the admin from the Stores page.
import { discountOf, readyList, searchIn } from "@/lib/api";
import { baseId, isCounted, isShopItem, itemId, kindInfo, MAX_ADDONS, MAX_SIZES, NOT_COUNTED, pickedItem, shopIdOf, usualSize, type ItemOption, type ShopItem, type ShopItemView } from "@/lib/shops";
import { MEALS, type Meal } from "@/lib/repeats";
import type { Product } from "@/lib/types";
import { branchesDoc, storeCatalog } from "./catalog";
import { logChange, productChange } from "./changes";
import { getStore } from "./db";
import { parseFood, parseNutrition } from "./food-facts";
import { ApiError, int, str } from "./http";
import { dropPhoto, shopPhoto } from "./photos";
import { ratingsOf } from "./reviews";
import { storeById, isLocalShop, type LocalShop } from "./stores";

export type ItemsDoc = { next: number; items: ShopItem[]; sections?: string[] }; // next: numbers are never used twice, so old orders keep their meaning. sections: made before they have an item

const KEY = (shopId: string) => `shop_items:${shopId}`;
const MAX_ITEMS = 1000;
export const LOW = 5;

const g = globalThis as unknown as { __kartShopItems?: Map<string, { at: number; items: ShopItem[]; sections: string[] }> };
const cache = (g.__kartShopItems ??= new Map());
const CACHE_MS = 5000; // other server copies pick up a shop's changes within 5 s

/** With the average customers gave. */
async function rated(items: ShopItem[]) {
  const of = await ratingsOf("product");
  return items.map((p) => ({ ...p, ...of(p.id) }));
}

export async function shopItems(shopId: string): Promise<ShopItem[]> {
  const c = cache.get(shopId);
  if (c && Date.now() - c.at < CACHE_MS) return c.items;
  const doc = await getStore().getDoc<ItemsDoc>(KEY(shopId));
  const items = await rated(doc?.items ?? []);
  cache.set(shopId, { at: Date.now(), items, sections: doc?.sections ?? [] });
  return items;
}
/** Sections the owner made that may have no item yet. */
async function madeSections(shopId: string) {
  await shopItems(shopId);
  return cache.get(shopId)!.sections;
}

export async function changeItems<R>(shopId: string, change: (doc: ItemsDoc) => R) {
  const { items, sections, result } = await getStore().updateDoc<ItemsDoc, { items: ShopItem[]; sections: string[]; result: R }>(KEY(shopId), (cur) => {
    const doc: ItemsDoc = { next: cur?.next ?? 1, items: [...(cur?.items ?? [])], ...(cur?.sections ? { sections: [...cur.sections] } : {}) };
    const result = change(doc);
    return { value: doc, result: { items: doc.items, sections: doc.sections ?? [], result } };
  });
  cache.set(shopId, { at: Date.now(), items: await rated(items), sections });
  return result;
}

/**
 * Finds products by id, whoever sells them. An id with a size and add-ons gives the item as picked.
 * storeId: at that store's prices, and only what it sells; without it, a branch's own products are
 * found too but prices are the shared ones.
 */
export async function productLookup(ids: number[], storeId?: string): Promise<(id: number) => ShopItem | undefined> {
  const shops = [...new Set(ids.flatMap((id) => shopIdOf(id) ?? []))];
  const [{ byId }, branches, ...lists] = await Promise.all([storeCatalog(storeId), storeId ? null : branchesDoc(), ...shops.map(shopItems)]);
  const found = new Map<number, ShopItem>(lists.flat().map((p) => [p.id, p]));
  const own = new Map<number, ShopItem>(Object.values(branches?.stores ?? {}).flatMap((b) => b.added.map((p) => [p.id, p] as const)));
  return (id) => {
    if (!isShopItem(id)) return byId.get(id) ?? own.get(id);
    const p = found.get(baseId(id));
    return p && pickedItem(p, id);
  };
}

/** The products one store sells: a local shop's own items, or the shared catalogue as that store has it. */
export async function productsOf(storeId?: string, showHidden = false): Promise<Product[]> {
  if (storeId && isLocalShop(await storeById(storeId))) return shopItems(storeId);
  return (await storeCatalog(storeId, showHidden)).products;
}

export function itemView(p: ShopItem, stock: Record<number, number>): ShopItemView {
  const n = stock[p.id] ?? 0;
  const allOff = !!p.sizes?.length && p.sizes.every((x) => x.off);
  return { ...p, stock: n, inStock: n > 0 && !allOff, discount: discountOf(p) };
}
/** The same for the shop's own people, who also switch items on and off. */
const ownerItem = (p: ShopItem, stock: Record<number, number>) => {
  const v = itemView(p, stock);
  // A sold out item has no stock to tell by, so it keeps how it was sold before.
  return { ...v, section: p.subcategory, available: v.stock > 0, counted: v.stock ? isCounted(v.stock) : !p.uncounted };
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

const FIELDS = ["name", "section", "subcategory", "unit", "price", "mrp", "icon", "description", "veg", "rx", "photo", "stock", "available", "sizes", "addons", "nutrition", "food", "tiffin"];

function flag(v: unknown, field: string) {
  if (typeof v !== "boolean") throw new ApiError(400, "bad_field", `${field} must be true or false.`);
  return v;
}

/** What the shop knows about the food; null: not known. Only food has it. */
function nutritionOf(shop: LocalShop, v: unknown, field: string) {
  const n = parseNutrition(v, field);
  if (n) foodOnly(shop, field);
  return n;
}
function foodOnly(shop: LocalShop, field: string) {
  if (kindInfo(shop.kind)!.licence !== "food") throw new ApiError(400, "bad_field", `${field}: only food has calories and food facts.`);
}

type OptionInput = Omit<ItemOption, "id"> & { id?: number };
type Fields = Partial<Omit<ShopItem, "sizes" | "addons">> & { sizes?: OptionInput[]; addons?: OptionInput[] };

/** A list of sizes or add-ons: [{ id?, name, price, off?, veg? }]. It replaces the old list; empty removes them. */
function optionList(shop: LocalShop, v: unknown, field: "sizes" | "addons"): OptionInput[] {
  const max = field === "sizes" ? MAX_SIZES : MAX_ADDONS;
  const what = field === "sizes" ? "size" : "add-on";
  if (!Array.isArray(v)) throw new ApiError(400, "bad_field", `${field} must be a list.`);
  if (v.length > max) throw new ApiError(400, "too_many", `An item can have ${max} ${what}s.`);
  if (v.length && shop.kind === "medical") throw new ApiError(400, "bad_field", "Medical items have no sizes or add-ons. Add each pack as its own item.");
  const list = v.map((raw) => {
    const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const o: OptionInput = { name: str(x.name, `${what} name`, { max: 30 }), price: int(x.price, `Price of ${what}`, field === "sizes" ? 1 : 0, 100_000) };
    if (x.id !== undefined && x.id !== null) o.id = int(x.id, `${what} id`, 1, field === "sizes" ? 99 : MAX_ADDONS);
    if (x.off !== undefined && flag(x.off, "off")) o.off = true;
    if (x.veg !== undefined && field === "addons") o.veg = flag(x.veg, "veg");
    if (x.nutrition !== undefined) o.nutrition = nutritionOf(shop, x.nutrition, `Facts of ${o.name}`);
    return o;
  });
  if (new Set(list.map((o) => o.name.toLowerCase())).size < list.length) throw new ApiError(400, "bad_field", `Two ${what}s have the same name.`);
  return list;
}

/** Gives each option its number: the one it had (by id, else by name), or one not used lately.
 *  Food facts that weren't sent stay as they were (sheets and older apps don't know them); null removes them. */
function numbered(list: OptionInput[], old: ItemOption[], last: number, max: number): { list: ItemOption[]; last: number } {
  const taken = new Set<number>();
  const kept = list.map((o) => {
    const same = old.find((x) => x.id === o.id && !taken.has(x.id)) ?? old.find((x) => x.name.toLowerCase() === o.name.toLowerCase() && !taken.has(x.id));
    if (same) taken.add(same.id);
    return same;
  });
  const next = () => {
    do last = (last % max) + 1;
    while (taken.has(last));
    taken.add(last);
    return last;
  };
  return {
    list: list.map(({ nutrition: sent, ...o }, i) => {
      const nutrition = sent === undefined ? kept[i]?.nutrition : sent;
      return { ...o, id: kept[i]?.id ?? next(), ...(nutrition ? { nutrition } : {}) };
    }),
    last,
  };
}

/** The item with new fields on top. Its price follows its sizes. */
function merged(old: ShopItem, f: Fields): ShopItem {
  const { sizes, addons, ...rest } = f;
  const next: ShopItem = { ...old, ...rest };
  if (sizes || addons) {
    const [s, a] = old.optionSeq ?? [0, 0];
    const newSizes = numbered(sizes ?? old.sizes ?? [], old.sizes ?? [], s, 99);
    const newAddons = numbered(addons ?? old.addons ?? [], old.addons ?? [], a, MAX_ADDONS);
    next.sizes = newSizes.list;
    next.addons = newAddons.list;
    next.optionSeq = [newSizes.last, newAddons.last];
  }
  const size = usualSize(next);
  if (size) {
    if (f.price !== undefined && !sizes && f.price !== old.price) throw new ApiError(400, "has_sizes", `${old.name} has sizes. Change the price of each size.`);
    next.price = next.mrp = size.price;
    next.nutrition = size.nutrition ?? null; // like the price, of the size someone gets without picking
  } else {
    if (old.sizes?.length && f.nutrition === undefined) next.nutrition = null; // it was a size's
    if (f.price !== undefined && f.mrp === undefined && old.mrp === old.price) next.mrp = f.price; // without its own MRP it follows the price
  }
  if (next.food?.jain && next.veg === false && !f.food) next.food = { ...next.food, jain: false }; // changed to non-veg
  if (next.food?.jain && next.veg === false) throw new ApiError(400, "bad_field", "Non-veg food can't be marked Jain.");
  return next;
}

/** The fields that were sent, checked, except `photo` (see shopPhoto); `full` asks for everything a new item needs. */
function itemFields(shop: LocalShop, body: Record<string, unknown>, full: boolean) {
  const extra = Object.keys(body).filter((k) => !FIELDS.includes(k));
  if (extra.length) throw new ApiError(400, "bad_field", `Unknown fields: ${extra.join(", ")}.`);
  const f: Fields = {};
  if (body.sizes !== undefined) f.sizes = optionList(shop, body.sizes, "sizes");
  if (body.addons !== undefined) f.addons = optionList(shop, body.addons, "addons");
  if (body.name !== undefined || full) f.name = str(body.name, "name", { max: 80 });
  const section = body.section ?? body.subcategory;
  if (section !== undefined || full) f.subcategory = str(section, "section", { max: 40 });
  if (body.unit !== undefined || full) f.unit = str(body.unit, "unit", { max: 30 });
  if (body.icon !== undefined || full) f.icon = str(body.icon, "icon", { max: 16, required: false }) || kindInfo(shop.kind)!.icon;
  if (body.description !== undefined || full) f.description = str(body.description, "description", { max: 500, required: false });
  const sized = !!f.sizes?.length; // then the prices are on the sizes
  if (!sized && (body.price !== undefined || full)) f.price = int(body.price, "price", 1, 100_000);
  if (!sized && (body.mrp !== undefined || full)) f.mrp = int(body.mrp, "mrp", 1, 100_000, f.price);
  if (body.veg !== undefined) f.veg = flag(body.veg, "veg");
  else if (full && shop.kind === "restaurant") throw new ApiError(400, "missing_field", "Say whether it is veg or non-veg.");
  if (body.nutrition !== undefined) f.nutrition = nutritionOf(shop, body.nutrition, "nutrition");
  if (body.food !== undefined) {
    f.food = parseFood(body.food);
    if (f.food) foodOnly(shop, "food");
  }
  if (body.tiffin !== undefined) {
    if (shop.kind !== "restaurant") throw new ApiError(400, "bad_field", "Only restaurants have a daily tiffin.");
    const meals = body.tiffin;
    if (!Array.isArray(meals) || meals.some((m) => !MEALS.includes(m as Meal))) throw new ApiError(400, "bad_field", "tiffin must be a list with lunch, dinner, both or nothing.");
    f.tiffin = MEALS.filter((m) => meals.includes(m));
  }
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

export type By = "owner" | "admin";
/** A change to one item, checked and ready to be put in the shop's list. `qty`: stock to set after.
 *  `photo`: the id of a photo already checked with shopPhoto. */
export function newItem(shop: LocalShop, body: Record<string, unknown>, by: By, photo = "") {
  const f = itemFields(shop, body, true);
  if (photo) f.photo = photo;
  const qty = stockField(body) ?? (shop.kind === "restaurant" ? NOT_COUNTED : 0);
  return (doc: ItemsDoc) => {
    if (doc.items.length >= MAX_ITEMS) throw new ApiError(409, "too_many", `A shop can list ${MAX_ITEMS} items.`);
    const same = doc.items.find((p) => p.name.toLowerCase() === f.name!.toLowerCase() && p.unit.toLowerCase() === f.unit!.toLowerCase());
    if (same) throw new ApiError(409, "exists", `${same.name} (${same.unit}) is already on the list.`);
    const id = itemId(shop.id, doc.next);
    const blank = { id, slug: `shop-${id}`, group: `shop-${id}`, brand: "", category: "local-shop", tags: [], rating: 0, ratingCount: 0, price: 0, mrp: 0 } as unknown as ShopItem;
    const p = merged(blank, { ...f, ...countingField(qty), ...(needsApproval(shop, by) && !f.rx ? { pending: true } : {}) });
    checkPrice(p);
    doc.next++;
    doc.items.push(p);
    return { item: p, before: null, qty };
  };
}

export function itemChange(shop: LocalShop, id: number, body: Record<string, unknown>, by: By, photo?: string) {
  const { approved, ...rest } = body;
  if (approved !== undefined && (by !== "admin" || typeof approved !== "boolean")) throw new ApiError(403, "admin_only", "Only the Pakkinti Basket admin approves items.");
  const f = itemFields(shop, rest, false);
  if (approved !== undefined) f.pending = !approved;
  if (photo !== undefined) f.photo = photo || undefined;
  const qty = stockField(rest);
  Object.assign(f, countingField(qty));
  return (doc: ItemsDoc) => {
    const i = doc.items.findIndex((p) => p.id === id);
    if (i < 0) throw new ApiError(404, "not_found", "Item not found.");
    const old = doc.items[i];
    const next = merged(old, f);
    checkPrice(next);
    // Renamed or described differently, it may be another medicine: ask for approval again.
    if (needsApproval(shop, by) && ["name", "description", "rx", "unit", "photo"].some((k) => k in f && f[k as "name"] !== old[k as "name"])) next.pending = !next.rx;
    doc.items[i] = next;
    return { item: next, before: old, qty };
  };
}

export async function addShopItem(shop: LocalShop, body: Record<string, unknown>, by: By = "owner") {
  const { item, qty } = await changeItems(shop.id, newItem(shop, body, by, body.photo ? await shopPhoto(shop.id, body.photo) : ""));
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

export async function editShopItem(shop: LocalShop, id: number, body: Record<string, unknown>, by: By = "owner") {
  const photo = body.photo === undefined ? undefined : await shopPhoto(shop.id, body.photo);
  const { item, before, qty } = await changeItems(shop.id, itemChange(shop, id, body, by, photo));
  if (photo !== undefined) await dropPhoto(shop.id, before.photo, item.photo);
  if (qty !== undefined) await getStore().setStock(id, qty, shop.id);
  await logChange(productChange(before, item, shop.id));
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
