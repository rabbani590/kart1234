// Local shops for customers: which ones deliver to an area, what they sell, and whether an
// order can be placed with one right now.
import { distanceKm } from "@/lib/api";
import { kitBySlug } from "@/lib/data/recipes";
import { recipeForDish } from "@/lib/dish-recipes";
import { hourLabel, istHour, withinHours } from "@/lib/store-rules";
import { forCustomers, kindInfo, LICENCE_NAME, SHOP_KINDS, type DishView, type ShopItem, type ShopView } from "@/lib/shops";
import type { ServiceArea } from "@/lib/types";
import { areaById } from "./catalog";
import { getStore } from "./db";
import { ApiError } from "./http";
import { getSettings } from "./settings";
import { ratingsOf, type Rating } from "./reviews";
import { itemView, sectionsOf, shopItems } from "./shop-items";
import { allStores, isLocalShop, localShops, type LocalShop } from "./stores";

export function shopHours(s: LocalShop, now: number) {
  const from = s.openHour ?? 0;
  const to = s.closeHour ?? 0;
  const inHours = from === to || withinHours(istHour(now), from, to);
  return { open: inHours && !s.closed, inHours, opensAt: hourLabel(from), closesAt: hourLabel(to), allDay: from === to };
}

/** Why customers can't see the shop yet, in words for its owner and the admin. Empty when it is live. */
export function shopProblems(s: LocalShop, items: ShopItem[]) {
  const licence = kindInfo(s.kind)?.licence;
  return [
    !s.active && "The shop is turned off",
    !s.areaIds.length && "Tick the areas it delivers to",
    !!licence && !s.licence && `Add the ${LICENCE_NAME[licence]}`,
    s.kind === "medical" && !s.pharmacist && "Add the pharmacist's name and registration number",
    !!licence && !!s.licence && !s.checked && `Pakkinti Basket has to check the ${LICENCE_NAME[licence]}`,
    !s.address && "Add the shop's address",
    !s.phone && "Add a phone number for customers",
    !items.some(forCustomers) && (items.some((p) => p.pending && !p.rx) ? "Pakkinti Basket has to approve the items" : "Add at least one item"),
  ].filter((x): x is string => !!x);
}

/** Minutes for the ride: the usual time in the shop's own area, more for places further away. */
function rideMinutes(shop: LocalShop, area: ServiceArea | null) {
  const home = areaById(shop.homeAreaId ?? "");
  if (!home || !area) return 10;
  const km = distanceKm(home.lat, home.lng, area.lat, area.lng) * 1.3; // roads are longer than a straight line
  return Math.max(10, Math.round((km * 3) / 5) * 5);
}

const etaOf = (s: LocalShop, area: ServiceArea | null) => (s.prepMinutes ?? kindInfo(s.kind)!.prepMinutes) + rideMinutes(s, area);

function view(s: LocalShop, items: ShopItem[], area: ServiceArea | null, paused: boolean, now: number, stars?: Rating): ShopView & { paused: boolean } {
  const k = kindInfo(s.kind)!;
  const h = shopHours(s, now);
  return {
    id: s.id,
    name: s.name,
    kind: s.kind,
    icon: k.icon,
    logo: s.logo ?? "",
    photo: s.photo ?? "",
    about: s.about ?? "",
    address: s.address,
    phone: s.phone,
    areaName: areaById(s.homeAreaId ?? "")?.name ?? "",
    licence: s.licence ?? "",
    licenceName: k.licence ? LICENCE_NAME[k.licence] : null,
    legalName: s.legalName ?? "",
    gstin: s.gstin ?? "",
    open: h.open,
    inHours: h.inHours,
    opensAt: h.opensAt,
    closesAt: h.closesAt,
    allDay: h.allDay,
    etaMinutes: etaOf(s, area),
    paused,
    rating: stars?.rating ?? 0,
    ratingCount: stars?.ratingCount ?? 0,
    itemCount: items.length,
    sample: items.slice(0, 3).map((p) => p.name),
  };
}

export async function shopList(q: { areaId?: string | null; kind?: string | null; search?: string | null }) {
  const now = Date.now();
  const area = q.areaId ? areaById(q.areaId) : null;
  const [stores, settings, stars] = await Promise.all([allStores(), getSettings(), ratingsOf("store")]);
  const near = localShops(stores).filter((s) => s.active && (!area || s.areaIds.includes(area.id)));
  const live = (await Promise.all(near.map(async (s) => ({ s, items: await shopItems(s.id) })))).flatMap(({ s, items }) => (shopProblems(s, items).length ? [] : [{ s, items: items.filter(forCustomers) }]));
  const text = q.search?.trim().toLowerCase();
  const paused = !!area && !!settings.zones[area.id]?.paused;
  return {
    kinds: SHOP_KINDS.flatMap((k) => {
      const count = live.filter(({ s }) => s.kind === k.id).length;
      return count ? [{ id: k.id, name: k.name, icon: k.icon, count }] : [];
    }),
    shops: live
      .filter(({ s }) => !q.kind || s.kind === q.kind)
      .flatMap(({ s, items }) => {
        const v = view(s, items, area, paused, now, stars(s.id));
        if (!text || s.name.toLowerCase().includes(text)) return [v];
        const hits = items.filter((p) => p.name.toLowerCase().includes(text) || p.subcategory.toLowerCase().includes(text));
        return hits.length ? [{ ...v, sample: hits.slice(0, 3).map((p) => p.name) }] : [];
      })
      .sort((a, b) => Number(b.open) - Number(a.open) || a.etaMinutes - b.etaMinutes || a.name.localeCompare(b.name)),
  };
}

/** A shop customers can see, with its items. */
async function liveShop(id: string) {
  const s = (await allStores()).find((x) => x.id === id);
  if (!isLocalShop(s)) return null;
  const items = await shopItems(s.id);
  return shopProblems(s, items).length ? null : { s, items: items.filter(forCustomers) };
}

export async function shopPage(id: string, areaId?: string | null) {
  const found = await liveShop(id.toUpperCase());
  if (!found) throw new ApiError(404, "not_found", "This shop is not on Pakkinti Basket right now.");
  const { s, items } = found;
  const area = areaId ? areaById(areaId) : null;
  const [settings, stock, stars] = await Promise.all([getSettings(), getStore().stock(undefined, s.id), ratingsOf("store")]);
  return {
    shop: view(s, items, area, !!area && !!settings.zones[area.id]?.paused, Date.now(), stars(s.id)),
    delivers: !area || s.areaIds.includes(area.id),
    sections: sectionsOf(s.kind, items),
    items: items.map((p) => {
      const recipe = s.kind === "restaurant" ? recipeForDish(p.name, p.veg) : undefined;
      return { ...itemView(p, stock), ...(recipe ? { recipe } : {}) };
    }),
  };
}

/** The same dish as a recipe kit, ready-made, from restaurants delivering to the area. Open ones first, then the cheapest. */
export async function dishesForRecipe(slug: string, areaId?: string | null): Promise<{ dishes: DishView[] }> {
  if (!kitBySlug(slug)) throw new ApiError(404, "not_found", "Recipe not found.");
  const area = areaId ? areaById(areaId) : null;
  const [stores, settings, stars] = await Promise.all([allStores(), getSettings(), ratingsOf("store")]);
  if (area && settings.zones[area.id]?.paused) return { dishes: [] };
  const now = Date.now();
  const near = localShops(stores).filter((s) => s.kind === "restaurant" && s.active && (!area || s.areaIds.includes(area.id)));
  const found = await Promise.all(
    near.map(async (s) => {
      const items = await shopItems(s.id);
      const same = items.filter((p) => forCustomers(p) && recipeForDish(p.name, p.veg) === slug);
      if (!same.length || shopProblems(s, items).length) return [];
      const stock = await getStore().stock(same.map((p) => p.id), s.id);
      const shop = view(s, items, area, false, now, stars(s.id));
      return same
        .map((p) => itemView(p, stock))
        .filter((p) => p.inStock)
        .map((p): DishView => ({
          id: p.id,
          name: p.name,
          icon: p.icon,
          ...(p.photo ? { photo: p.photo } : {}),
          ...(p.veg !== undefined ? { veg: p.veg } : {}),
          price: p.price,
          from: (p.sizes?.length ?? 0) > 1,
          shop: { id: s.id, name: s.name, open: shop.open, opensAt: shop.opensAt, etaMinutes: shop.etaMinutes, rating: shop.rating, ratingCount: shop.ratingCount },
        }));
    }),
  );
  return { dishes: found.flat().sort((a, b) => Number(b.shop.open) - Number(a.shop.open) || a.price - b.price).slice(0, 10) };
}

/** The shop an order goes to, or an error saying why it can't be ordered from. */
export async function shopForOrder(id: string) {
  const found = await liveShop(id);
  if (!found) throw new ApiError(409, "shop_unavailable", "This shop is not taking orders on Pakkinti Basket any more.");
  return found.s;
}

/** What an order keeps about its shop: for the customer's receipt, and where the rider collects. */
export function shopOnOrder(s: LocalShop, area: ServiceArea | null) {
  const ride = rideMinutes(s, area);
  const home = areaById(s.homeAreaId ?? "")!;
  return { id: s.id, name: s.name, kind: s.kind, icon: kindInfo(s.kind)!.icon, phone: s.phone, address: s.address, lat: s.lat ?? home.lat, lng: s.lng ?? home.lng, etaMinutes: etaOf(s, area), rideMinutes: ride };
}

/** The shop's own details and what is still missing before customers see it (owner app and admin). */
export async function shopForOwner(s: LocalShop) {
  const type = kindInfo(s.kind)!.licence;
  return {
    id: s.id,
    name: s.name,
    kind: s.kind,
    address: s.address,
    phone: s.phone,
    logo: s.logo ?? "",
    photo: s.photo ?? "",
    about: s.about ?? "",
    licence: s.licence ?? "",
    licenceName: type ? LICENCE_NAME[type] : null,
    openHour: s.openHour ?? 0,
    closeHour: s.closeHour ?? 0,
    prepMinutes: s.prepMinutes ?? 0,
    legalName: s.legalName ?? "",
    gstin: s.gstin ?? "",
    pharmacist: s.pharmacist ?? "",
    checked: !!s.checked,
    lat: s.lat ?? null,
    lng: s.lng ?? null,
    areaIds: s.areaIds,
    problems: shopProblems(s, await shopItems(s.id)),
  };
}
