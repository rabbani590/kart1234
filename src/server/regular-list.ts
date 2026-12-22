// "My regular list": the groceries someone buys every month.
import { ApiError, int } from "./http";
import { withStock } from "./catalog";
import { productLookup } from "./shop-items";
import { isShopItem } from "@/lib/shops";
import { getStore, type UserRecord } from "./db";
import type { RegularListRecord } from "./store/accounts-types";

const MAX_ITEMS = 200;

async function view(l: RegularListRecord) {
  const find = await productLookup(Object.keys(l.items).map(Number));
  const ids = Object.keys(l.items).map(Number).filter((id) => !isShopItem(id) && find(id));
  const stock = ids.length ? await getStore().stock(ids) : {};
  const lines = ids.map((id) => ({ product: withStock(find(id)!, stock), qty: l.items[id] }));
  return { ...l, lines, total: lines.reduce((n, x) => n + x.product.price * x.qty, 0) };
}

export async function getRegularList(user: UserRecord) {
  return view(await getStore().regularList(user.id));
}

/** Items of discontinued products are kept in `items` but left out of `lines`. */
export async function saveRegularList(user: UserRecord, body: Record<string, unknown>) {
  const old = await getStore().regularList(user.id);
  let items = old.items;
  if (body.items !== undefined) {
    if (!body.items || typeof body.items !== "object" || Array.isArray(body.items)) throw new ApiError(400, "bad_field", 'items must look like {"12": 2}.');
    const pairs = Object.entries(body.items);
    if (pairs.length > MAX_ITEMS) throw new ApiError(400, "too_many_items", `The list can hold up to ${MAX_ITEMS} items.`);
    items = {};
    for (const [id, qty] of pairs) {
      const n = int(qty, `Quantity of item ${id}`, 0, 99);
      if (n) items[int(id, "product id", 1, 1e9)] = n;
    }
  }
  const now = Date.now();
  const next = {
    items,
    updatedAt: body.items === undefined ? old.updatedAt : now,
    lastAddedAt: body.addedToCart === true ? now : old.lastAddedAt,
  };
  await getStore().saveRegularList(user.id, next);
  return view(next);
}
