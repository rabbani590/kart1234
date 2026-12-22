// Local shops (restaurants, vegetable shops, medical shops...) that sell their own items at
// their own prices through Pakkinti Basket. Shared by the website, the admin page and the server.
//
// Not the same as the branches of Pakkinti Basket, which share one product list: a branch
// serves an area by itself, while a customer picks a local shop.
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

/** An item of a local shop. The product fields keep carts, orders and bills working as they are. */
export type ShopItem = Product & {
  veg?: boolean; // food only: true = vegetarian, false = non-vegetarian
  rx?: boolean; // needs a doctor's prescription: hidden from customers and can't be ordered
  pending?: boolean; // a medical shop's item the admin hasn't approved for sale yet: hidden too
  photo?: string; // photo id: the picture is at /photos/<id>. Without one the emoji in `icon` is shown.
  uncounted?: boolean; // sold with an on/off switch instead of a count
};

/** What customers may see and order. Prescription medicines are never sold online here. */
export const forCustomers = (p: ShopItem) => !p.rx && !p.pending;

// The id says which shop an item belongs to: shop ST03 has 3,000,001, 3,000,002...
// Everything below a million is Pakkinti Basket's own product list.
const PER_SHOP = 1_000_000;
export const MAX_ITEM_ID = 2_000_000_000; // the database column is a 32-bit number
export const isShopItem = (id: number) => id >= PER_SHOP;
export const shopNumber = (shopId: string) => Number(shopId.slice(2));
export const itemId = (shopId: string, n: number) => shopNumber(shopId) * PER_SHOP + n;
/** "ST03" for 3,000,001; null for Pakkinti Basket's own products. */
export const shopIdOf = (id: number) => (isShopItem(id) ? `ST${String(Math.floor(id / PER_SHOP)).padStart(2, "0")}` : null);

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
  itemCount: number;
  sample: string[]; // a few item names, for the shop's card
};
export type ShopItemView = ShopItem & { stock: number; inStock: boolean; discount: number };
