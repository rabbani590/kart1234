// What the store owner may change, compared with the admin. This file is the one place
// to edit when that split changes.
//
// Owner: orders, stock, prices and product details, new products, opening and closing,
//        hours, pausing areas, the surge switch, khata, refund requests, sales reports,
//        customers and notes about them, giving orders to riders, taking riders' cash.
// Admin only: removing products, categories, replacing the catalogue, fee amounts,
//        adding or blocking riders, offers to every customer.
//
// Owners of the other stores the admin creates (branches) start from the main store's products and
// prices. They set their own stock, prices, products they don't sell, and products only they sell;
// all of it counts only in their own areas (branch-catalog.ts). They also have an open/closed
// switch. Shared names, pictures and descriptions stay the same in every store. Khata (store credit) is
// Pakkinti Basket-wide, so it stays with the admin and the main store's owner.
//
// Local shops (restaurant, vegetables, medical...) sell their own items, so their owners change
// everything about those, and the shop's hours, phone, address, licence number, logo and photo. Its name, type
// and delivery areas are the admin's.
import { ApiError } from "./http";
import { MAIN_STORE } from "./store/types";

export const isMainShop = (storeId: string) => storeId === MAIN_STORE;
export const BRANCH_SHARED_FIELDS = ["price", "mrp", "stock", "hidden"]; // of a product every store shares
export const BRANCH_OWN_FIELDS = ["price", "mrp", "stock", "name", "brand", "unit", "description", "icon", "category", "subcategory"];
export const SHOP_SETTINGS = ["forceClosed"];

export const LOCAL_SHOP_SETTINGS = ["forceClosed", "openHour", "closeHour", "prepMinutes", "phone", "address", "licence", "legalName", "gstin", "pharmacist", "lat", "lng", "about", "logo", "photo"];

/** Khata is for the main shop's owner and the admin. */
export function mainShopOnly(storeId: string, what: string) {
  if (!isMainShop(storeId)) throw new ApiError(403, "admin_only", `Only the Pakkinti Basket admin and the main store look after ${what}, because it is shared by every store.`);
}

export const OWNER_PRODUCT_FIELDS = ["price", "mrp", "stock", "name", "brand", "unit", "description", "icon"];
export const OWNER_SETTINGS = ["forceClosed", "openHour", "closeHour", "surgeOn", "surgeReason", "zones", "storePhone", "whatsapp"];
export const OWNER_ZONE_FIELDS = ["paused"]; // the area's extra fee is the admin's

export function onlyAllowed(body: Record<string, unknown>, allowed: string[]) {
  const extra = Object.keys(body).filter((k) => !allowed.includes(k));
  if (extra.length) throw new ApiError(403, "admin_only", `Only the store admin can change: ${extra.join(", ")}.`, { fields: extra });
  return body;
}

export function ownerSettingsBody(body: Record<string, unknown>) {
  onlyAllowed(body, OWNER_SETTINGS);
  if (body.zones && typeof body.zones === "object") {
    for (const z of Object.values(body.zones)) if (z && typeof z === "object") onlyAllowed(z as Record<string, unknown>, OWNER_ZONE_FIELDS);
  }
  return body;
}
