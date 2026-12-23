// Store admin's catalogue changes on the server: edit, add and remove products, set
// stock, add categories. Every change is saved in the "catalog" document (see catalog.ts).
import { products as baseProducts } from "@/lib/data/products";
import type { Category, Product } from "@/lib/types";
import { catalog, changeCatalog, saveCatalog, storeCatalog, withStock, type CatalogDoc, type ProductEdit } from "./catalog";
import { logChange, productChange } from "./changes";
import { getStore } from "./db";
import { parseFood, parseNutrition } from "./food-facts";
import { ApiError, int, str } from "./http";

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** Validates the product fields given; `full` requires every field (new products). */
export async function parseFields(body: Record<string, unknown>, full: boolean): Promise<ProductEdit> {
  const { categories } = await catalog();
  const f: ProductEdit = {};
  const textField = (k: "name" | "brand" | "unit" | "icon" | "description" | "subcategory" | "category", max: number) => {
    if (body[k] !== undefined || full) f[k] = str(body[k], k, { max, required: full && k !== "description" && k !== "icon" }) as never;
  };
  textField("name", 80);
  textField("brand", 60);
  textField("unit", 30);
  textField("icon", 16);
  textField("description", 500);
  textField("category", 60);
  textField("subcategory", 60);
  if (full && !f.icon) f.icon = "🛒";
  if (body.price !== undefined || full) f.price = int(body.price, "price", 1, 100000);
  if (body.mrp !== undefined || full) f.mrp = int(body.mrp ?? body.price, "mrp", 1, 100000);
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || body.tags.some((t) => typeof t !== "string")) throw new ApiError(400, "bad_field", "tags must be a list of words.");
    f.tags = (body.tags as string[]).slice(0, 10);
  }
  if (body.nutrition !== undefined) f.nutrition = parseNutrition(body.nutrition);
  if (body.food !== undefined) f.food = parseFood(body.food);
  if (f.category !== undefined) {
    const c = categories.find((x) => x.slug === f.category);
    if (!c) throw new ApiError(400, "bad_field", "category must be an existing category slug (see GET /api/categories).");
    if (f.subcategory && !c.subcategories.includes(f.subcategory)) {
      throw new ApiError(400, "bad_field", `subcategory must be one of: ${c.subcategories.join(", ")}.`);
    }
  }
  return f;
}

export function checkPrice(p: { price: number; mrp: number }) {
  if (p.price > p.mrp) throw new ApiError(400, "price_over_mrp", "Price can't be more than the MRP.");
}

/** storeId: show that store's prices and stock (the main store's when left out). */
export async function adminProducts(q: { search?: string | null; category?: string | null; lowStock?: boolean; page: number; limit: number; storeId?: string }) {
  const [{ products }, stock] = await Promise.all([storeCatalog(q.storeId), getStore().stock(undefined, q.storeId)]);
  const s = q.search?.trim().toLowerCase();
  let list = products.map((p) => withStock(p, stock));
  if (s) list = list.filter((p) => p.name.toLowerCase().includes(s) || p.brand.toLowerCase().includes(s) || String(p.id) === s);
  if (q.category) list = list.filter((p) => p.category === q.category);
  if (q.lowStock) list = list.filter((p) => p.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock);
  const start = (q.page - 1) * q.limit;
  return { items: list.slice(start, start + q.limit), total: list.length, page: q.page, limit: q.limit };
}

export const LOW_STOCK = 5;

export async function addProduct(body: Record<string, unknown>) {
  const fields = (await parseFields(body, true)) as FullFields;
  checkPrice(fields);
  const qty = int(body.stock, "stock", 0, 100000, 0);
  let product!: Product;
  await changeCatalog((doc) => {
    product = newProduct(doc, fields, body);
    return { ...doc, added: [...doc.added, product] };
  });
  await getStore().setStock(product.id, qty);
  await logChange(productChange(null, product));
  return withStock(product, { [product.id]: qty });
}

export type FullFields = Required<Omit<ProductEdit, "tags" | "nutrition" | "food">> & Pick<ProductEdit, "tags" | "nutrition" | "food">;
export function newProduct(doc: CatalogDoc, fields: FullFields, body: Record<string, unknown>): Product {
  const taken = new Set([...baseProducts.map((p) => p.id), ...doc.added.map((p) => p.id), ...doc.deleted]);
  // The web admin panel picks the id itself (it shows the product before the server answers); keep it if free.
  const wanted = Number(body.id);
  const id = Number.isInteger(wanted) && wanted > 1000 && !taken.has(wanted) ? wanted : Math.max(1000, ...taken) + 1;
  return productRecord(id, fields, body);
}

export function productRecord(id: number, fields: FullFields, body: Record<string, unknown>): Product {
  return {
    id,
    slug: `${slugify(fields.name)}-${slugify(fields.unit)}-${id}`,
    group: typeof body.group === "string" && body.group ? slugify(body.group) : `${slugify(fields.name)}-${id}`,
    rating: 4.5,
    ratingCount: 0,
    tags: fields.tags ?? [],
    ...fields,
  };
}

export const withEdit = (doc: CatalogDoc, id: number, fields: ProductEdit): CatalogDoc =>
  doc.added.some((p) => p.id === id)
    ? { ...doc, added: doc.added.map((p) => (p.id === id ? { ...p, ...fields } : p)) }
    : { ...doc, edits: { ...doc.edits, [id]: { ...doc.edits[id], ...fields } } };

/** storeId: whose stock a `stock` field sets (the main shop's when left out). */
export async function editProduct(id: number, body: Record<string, unknown>, storeId?: string) {
  const { byId } = await catalog();
  const current = byId.get(id);
  if (!current) throw new ApiError(404, "not_found", "Product not found.");
  const fields = await parseFields(body, false);
  checkPrice({ price: fields.price ?? current.price, mrp: fields.mrp ?? current.mrp });
  if (Object.keys(fields).length) {
    await changeCatalog((doc) => withEdit(doc, id, fields));
    await logChange(productChange(current, { ...current, ...fields }));
  }
  if (body.stock !== undefined) await getStore().setStock(id, int(body.stock, "stock", 0, 100000), storeId);
  const stock = await getStore().stock([id], storeId);
  return withStock({ ...current, ...fields }, stock);
}

export async function deleteProduct(id: number) {
  const { byId } = await catalog();
  const gone = byId.get(id);
  if (!gone) throw new ApiError(404, "not_found", "Product not found.");
  await changeCatalog((doc) => ({
    ...doc,
    added: doc.added.filter((p) => p.id !== id),
    deleted: doc.added.some((p) => p.id === id) ? doc.deleted : [...new Set([...doc.deleted, id])],
  }));
  await logChange(productChange(gone, null));
}

export async function setProductStock(id: number, qty: unknown, storeId?: string) {
  const { byId } = await storeCatalog(storeId, true);
  if (!byId.get(id)) throw new ApiError(404, "not_found", "Product not found.");
  const n = int(qty, "qty", 0, 100000);
  await getStore().setStock(id, n, storeId);
  return { productId: id, stock: n };
}

export async function addCategory(body: Record<string, unknown>) {
  const name = str(body.name, "name", { max: 40 });
  const icon = str(body.icon, "icon", { max: 16, required: false }) || "🛒";
  const { categories } = await catalog();
  if (categories.some((c) => c.name.trim().toLowerCase() === name.toLowerCase())) throw new ApiError(409, "exists", "A category with this name already exists.");
  let slug = slugify(name) || `category-${categories.length + 1}`;
  while (categories.some((c) => c.slug === slug)) slug += "-2";
  const subs = Array.isArray(body.subcategories) ? (body.subcategories as unknown[]).filter((x): x is string => typeof x === "string").slice(0, 30) : [];
  const category: Category = { slug, name, icon, subcategories: subs };
  await changeCatalog((doc) => ({ ...doc, extraCategories: [...doc.extraCategories, category] }));
  return category;
}

export async function addSubcategory(slug: string, body: Record<string, unknown>) {
  const name = str(body.name, "name", { max: 40 });
  const { categories } = await catalog();
  const c = categories.find((x) => x.slug === slug);
  if (!c) throw new ApiError(404, "not_found", "Category not found.");
  if (c.subcategories.some((x) => x.toLowerCase() === name.toLowerCase())) throw new ApiError(409, "exists", "This sub-category already exists.");
  await changeCatalog((doc) => ({ ...doc, extraSubcategories: { ...doc.extraSubcategories, [slug]: [...(doc.extraSubcategories[slug] ?? []), name] } }));
  return { ...c, subcategories: [...c.subcategories, name] };
}

/** The web admin panel sends its whole catalogue state; checked for shape only. */
export async function replaceCatalog(body: Record<string, unknown>) {
  const isObj = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);
  if (!isObj(body.edits) || !Array.isArray(body.added) || !Array.isArray(body.deleted) || !Array.isArray(body.extraCategories) || !isObj(body.extraSubcategories)) {
    throw new ApiError(400, "bad_catalog", "Send edits, added, deleted, extraCategories and extraSubcategories.");
  }
  if (JSON.stringify(body).length > 1_000_000) throw new ApiError(413, "too_big", "Catalogue is too big.");
  const added = (body.added as Product[]).filter((p) => p && Number.isInteger(p.id) && typeof p.name === "string" && Number.isFinite(p.price));
  const texts = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === "string");
  const badCategory = (body.extraCategories as Category[]).some((c) => !isObj(c) || ![c.slug, c.name, c.icon].every((x) => typeof x === "string") || !texts(c.subcategories));
  if (badCategory || !Object.values(body.extraSubcategories as object).every(texts) || !Object.values(body.edits as object).every(isObj)) {
    throw new ApiError(400, "bad_catalog", "A category needs slug, name, icon and subcategories; extraSubcategories are lists of names; edits are objects.");
  }
  const doc: CatalogDoc = {
    edits: body.edits as CatalogDoc["edits"],
    added,
    deleted: (body.deleted as unknown[]).filter((x): x is number => Number.isInteger(x)),
    extraCategories: body.extraCategories as Category[],
    extraSubcategories: body.extraSubcategories as CatalogDoc["extraSubcategories"],
  };
  const before = (await catalog()).byId;
  await saveCatalog(doc);
  const after = (await catalog()).byId;
  await logChange([...new Set([...before.keys(), ...after.keys()])].map((id) => productChange(before.get(id) ?? null, after.get(id) ?? null)));
  // New products from the panel start with the stock it sent, if any.
  const stock = (isObj(body.stock) ? body.stock : {}) as Record<string, unknown>;
  for (const [id, qty] of Object.entries(stock)) if (Number.isInteger(Number(id)) && Number.isInteger(qty) && (qty as number) >= 0) await getStore().setStock(Number(id), qty as number);
  return doc;
}
