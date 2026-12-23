// Local shops (restaurants, vegetable shops, medical shops...) that sell their own items at
// their own prices through Pakkinti Basket. Shared by the website, the admin page and the server.
//
// Not the same as the branches of Pakkinti Basket, which share one product list: a branch
// serves an area by itself, while a customer picks a local shop.
import { healthyOf } from "@/lib/healthy";
import { NUTRIENTS, type FoodFacts, type Nutrition } from "@/lib/nutrition";
import type { Meal } from "@/lib/repeats";
import type { Product } from "@/lib/types";

export type ShopKind = "restaurant" | "vegetables" | "medical" | "grocery" | "bakery" | "meat" | "dairy" | "other";

export type KindInfo = {
  id: ShopKind;
  name: string;
  icon: string;
  licence: "food" | "drug" | null; // which licence number the shop must show
  prepMinutes: number; // usual time to get an order ready
  sections: string[]; // suggestions; a shop can type its own
};

export const SHOP_KINDS: KindInfo[] = [
  { id: "restaurant", name: "Restaurants", icon: "🍛", licence: "food", prepMinutes: 25, sections: ["Biryani & rice", "Meals", "Tiffins", "Curries", "Starters", "Breads", "Drinks", "Sweets"] },
  { id: "vegetables", name: "Vegetables & fruits", icon: "🥦", licence: "food", prepMinutes: 10, sections: ["Vegetables", "Leafy greens", "Fruits"] },
  { id: "medical", name: "Medical shops", icon: "💊", licence: "drug", prepMinutes: 10, sections: ["Everyday health", "First aid", "Baby care", "Personal care", "Devices", "Prescription medicines"] },
  { id: "grocery", name: "Kirana & grocery", icon: "🛒", licence: "food", prepMinutes: 10, sections: ["Rice & atta", "Dals", "Oils", "Masalas", "Snacks", "Household"] },
  { id: "bakery", name: "Bakery & sweets", icon: "🍰", licence: "food", prepMinutes: 15, sections: ["Cakes", "Breads & puffs", "Biscuits", "Sweets", "Hot snacks"] },
  { id: "meat", name: "Meat & fish", icon: "🍗", licence: "food", prepMinutes: 15, sections: ["Chicken", "Mutton", "Fish", "Prawns", "Eggs"] },
  { id: "dairy", name: "Milk & dairy", icon: "🥛", licence: "food", prepMinutes: 10, sections: ["Milk", "Curd", "Paneer & butter", "Ghee"] },
  { id: "other", name: "Other shops", icon: "🏪", licence: null, prepMinutes: 10, sections: ["Items"] },
];

export const kindInfo = (id: string) => SHOP_KINDS.find((k) => k.id === id) ?? null;

export const LICENCE_NAME = { food: "FSSAI number", drug: "Drug licence number" } as const;

/** One size of an item ("Half", "Full") with its full price, or one add-on with what it costs on top. */
export type ItemOption = {
  id: number;
  name: string;
  price: number;
  veg?: boolean; // add-ons at food shops: an egg on a veg dish is still an egg
  off?: boolean; // sold out for now
  nutrition?: Nutrition | null; // of this size, or what this add-on brings. Typed by the shop, never worked out
};
export const MAX_SIZES = 10;
export const MAX_ADDONS = 16;

/** An item of a local shop. The product fields keep carts, orders and bills working as they are. */
export type ShopItem = Product & {
  veg?: boolean; // food only: true = vegetarian, false = non-vegetarian
  rx?: boolean; // needs a doctor's prescription: hidden from customers and can't be ordered
  pending?: boolean; // a medical shop's item the admin hasn't approved for sale yet: hidden too
  tiffin?: Meal[]; // restaurants: customers may have it every day, for these meals
  photo?: string; // photo id: the picture is at /photos/<id>. Without one the emoji in `icon` is shown.
  uncounted?: boolean; // sold with an on/off switch instead of a count
  sizes?: ItemOption[]; // then `price` is the cheapest size on sale
  addons?: ItemOption[];
  optionSeq?: [size: number, addon: number]; // last option numbers given out, so a removed one isn't reused at once
  // Only on an item as picked for a cart or an order (pickedItem below):
  size?: string;
  extras?: string[];
  optionOff?: boolean; // the size or an add-on is sold out
};

/** What customers may see and order. Prescription medicines are never sold online here. */
export const forCustomers = (p: ShopItem) => !p.rx && !p.pending;

// The id says which shop an item belongs to: shop ST03 has 3,000,001, 3,000,002...
// Everything below a million is Pakkinti Basket's own product list.
const PER_SHOP = 1_000_000;
export const MAX_ITEM_ID = 999_999_999; // the database column is a 32-bit number
export const itemId = (shopId: string, n: number) => shopNumber(shopId) * PER_SHOP + n;
export const shopNumber = (shopId: string) => Number(shopId.slice(2));

// A size and add-ons picked for an item are part of the number that carts and orders keep, so
// "Full + raita" and "Half" are two lines of one cart: item + 1,000,000,000 x (size + 100 x add-ons),
// where each add-on is one bit. The largest is still an exact whole number in JavaScript.
const CHOICE = 1_000_000_000;
export const MAX_LINE_ID = CHOICE * (99 + 100 * (2 ** MAX_ADDONS - 1)) + MAX_ITEM_ID;
/** The item itself, without the size and add-ons picked. Stock is kept by this number. */
export const baseId = (id: number) => id % CHOICE;
export const lineId = (item: number, size: number | null, addons: number[]) =>
  baseId(item) + CHOICE * ((size ?? 0) + 100 * addons.reduce((n, a) => n + 2 ** (a - 1), 0));
export function choiceOf(id: number) {
  const code = Math.floor(id / CHOICE);
  const mask = Math.floor(code / 100);
  return { size: code % 100, addons: Array.from({ length: MAX_ADDONS }, (_, i) => i + 1).filter((a) => Math.floor(mask / 2 ** (a - 1)) % 2) };
}
/** The same item and size without the add-ons: what sales are counted by. */
export const sizeId = (id: number) => lineId(id, choiceOf(id).size, []);

/** The unit without the add-ons, to go with sizeId(). */
export const plainUnit = (l: { unit: string; size?: string; extras?: string[] }) =>
  l.size ?? (l.extras?.length ? l.unit.slice(0, -` + ${l.extras.join(" + ")}`.length) : l.unit);

export const isShopItem = (id: number) => baseId(id) >= PER_SHOP;
/** "ST03" for 3,000,001; null for Pakkinti Basket's own products. */
export const shopIdOf = (id: number) => (isShopItem(id) ? `ST${String(Math.floor(baseId(id) / PER_SHOP)).padStart(2, "0")}` : null);

export const hasOptions = (p: ShopItem) => !!(p.sizes?.length || p.addons?.length);

/** The size someone gets without picking one (apps from before sizes): the cheapest on sale. */
export function usualSize(p: ShopItem): ItemOption | undefined {
  const sizes = p.sizes ?? [];
  const on = sizes.filter((s) => !s.off);
  return [...(on.length ? on : sizes)].sort((a, b) => a.price - b.price)[0];
}

/** Facts with extras on the plate: what the extras may change is not known any more, unless it is a plain no. */
function factsWith(p: ShopItem, size: ItemOption | undefined, addons: ItemOption[]): Pick<ShopItem, "nutrition" | "food" | "veg"> {
  let nutrition: Nutrition | null = (p.sizes?.length ? size?.nutrition : p.nutrition) ?? null;
  const more = addons.filter((a) => healthyOf(a)?.food ?? !healthyOf(a)); // real food, not a way of cooking
  if (addons.length > more.length) nutrition = null; // cooked another way than the numbers are for
  for (const a of more) {
    const n = a.nutrition;
    if (!nutrition || !n || n.per !== nutrition.per) {
      nutrition = null;
      break;
    }
    const sum: Nutrition = { per: n.per };
    for (const { key } of NUTRIENTS) {
      const [x, y] = [nutrition[key], n[key]];
      if (x !== undefined && y !== undefined) sum[key] = Math.round((x + y) * 100) / 100;
    }
    nutrition = sum;
  }
  let food: FoodFacts | null = p.food ?? null;
  let veg = p.veg;
  if (more.length) {
    if (veg) veg = more.some((a) => a.veg === false) ? false : more.every((a) => a.veg) ? true : undefined;
    if (food) food = { ...(food.diet && (food.diet === "nonveg" || more.every((a) => a.veg)) ? { diet: food.diet === "vegan" ? "veg" : food.diet } : {}), ...(food.jain === false ? { jain: false } : {}), ...(food.peanuts && food.peanuts !== "none" ? { peanuts: food.peanuts } : {}) };
  }
  return { nutrition, food, veg };
}

/**
 * An item as the cart and the order show it: the price with the size and add-ons, and both named
 * in `unit` ("Full + Raita"), which every screen and bill already prints. Undefined when the shop
 * no longer offers that size or add-on.
 */
export function pickedItem<P extends ShopItem>(p: P, id: number): P | undefined {
  const { size: sizeNo, addons: nos } = choiceOf(id);
  if (!hasOptions(p)) return sizeNo || nos.length ? undefined : p;
  const size = sizeNo ? p.sizes?.find((s) => s.id === sizeNo) : usualSize(p);
  const addons = nos.map((n) => p.addons?.find((a) => a.id === n));
  if ((sizeNo && !size) || addons.some((a) => !a)) return undefined;
  const extras = addons as ItemOption[];
  const more = extras.reduce((n, a) => n + a.price, 0);
  const facts = factsWith(p, size, extras);
  return {
    ...p,
    ...("nutrition" in p || facts.nutrition ? { nutrition: facts.nutrition } : {}),
    ...(p.food ? { food: facts.food } : {}),
    ...(p.veg !== undefined ? { veg: facts.veg } : {}),
    id,
    price: (size?.price ?? p.price) + more,
    mrp: (size?.price ?? p.mrp) + more,
    unit: [size?.name ?? p.unit, ...extras.map((a) => a.name)].join(" + "),
    ...(size ? { size: size.name } : {}),
    ...(extras.length ? { extras: extras.map((a) => a.name) } : {}),
    ...(size?.off || extras.some((a) => a.off) ? { optionOff: true } : {}),
  };
}

/** The one shop these items come from (null: Pakkinti Basket), or undefined when they are mixed. */
export function shopOfItems(ids: number[]): string | null | undefined {
  const shops = new Set(ids.map(shopIdOf));
  return shops.size > 1 ? undefined : ([...shops][0] ?? null);
}

/**
 * Restaurants don't count plates. "Available" is saved as this many, far more than anyone
 * orders before the switch is pressed again, so stock works the same way for every shop.
 */
export const NOT_COUNTED = 100_000;
export const isCounted = (stock: number) => stock < NOT_COUNTED / 2;

/** Where an item's picture and name lead: a product page, or its shop. */
export function itemHref(p: { id?: number; productId?: number; slug: string }) {
  const shop = shopIdOf(p.id ?? p.productId ?? 0);
  return shop ? `/shops/${shop}` : `/p/${p.slug}`;
}

/** A shop as customers see it (GET /api/shops). */
export type ShopView = {
  id: string;
  name: string;
  kind: ShopKind;
  icon: string;
  logo: string; // photo ids, blank when there is none
  photo: string;
  about: string;
  address: string;
  phone: string;
  areaName: string; // where the shop is
  licence: string;
  licenceName: string | null;
  legalName: string; // the business behind the shop, when it differs from the shop's name
  gstin: string;
  open: boolean;
  inHours: boolean; // false: closed by its hours; true and not open: closed by the owner for now
  paused?: boolean; // deliveries to the picked area are paused
  opensAt: string;
  closesAt: string;
  allDay: boolean;
  etaMinutes: number; // getting the order ready, then the ride
  rating: number; // from customers; 0 until someone rates the shop
  ratingCount: number;
  itemCount: number;
  sample: string[]; // a few item names, for the shop's card
};
export type ShopItemView = ShopItem & { stock: number; inStock: boolean; discount: number; recipe?: string }; // recipe: the kit to cook the same dish at home

/** A restaurant's dish that a recipe kit also makes (GET /api/recipes/:slug/dishes). */
export type DishView = {
  id: number;
  name: string;
  icon: string;
  photo?: string;
  veg?: boolean;
  price: number; // of the cheapest size
  from: boolean; // other sizes cost more
  shop: { id: string; name: string; open: boolean; opensAt: string; etaMinutes: number; rating: number; ratingCount: number };
};
