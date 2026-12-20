// Mock API layer. Every screen gets data from here, so swapping in the real
// backend later means changing only this file (see the frontend plan's API contracts).
import { categories } from "@/lib/data/categories";
import { products } from "@/lib/data/products";
import { serviceAreas, SERVICE_RADIUS_KM, VUYYURU_CENTER } from "@/lib/data/serviceability";
import type { Product, Serviceability, SortKey } from "@/lib/types";

export const discountOf = (p: Product) =>
  p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;

export function sortProducts(list: Product[], sort: SortKey): Product[] {
  const copy = [...list];
  if (sort === "price-asc") copy.sort((a, b) => a.price - b.price);
  if (sort === "price-desc") copy.sort((a, b) => b.price - a.price);
  if (sort === "discount") copy.sort((a, b) => discountOf(b) - discountOf(a));
  return copy;
}

export async function getCategories() {
  return categories;
}

export async function getCategory(slug: string) {
  return categories.find((c) => c.slug === slug) ?? null;
}

export async function getProducts(category?: string) {
  return category ? products.filter((p) => p.category === category) : products;
}

export async function getProduct(slug: string) {
  return products.find((p) => p.slug === slug) ?? null;
}

export async function getBestsellers() {
  return products.filter((p) => p.tags?.includes("bestseller"));
}

export async function getSimilar(p: Product, limit = 6) {
  return products.filter((x) => x.category === p.category && x.id !== p.id).slice(0, limit);
}

// Sync helpers for client components (search, cart) that already hold the catalogue.
export function searchProducts(q: string): Product[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return products.filter((p) =>
    [p.name, p.brand, p.subcategory].some((f) => f.toLowerCase().includes(s)),
  );
}

export function productById(id: number) {
  return products.find((p) => p.id === id);
}

// --- Serviceability (mock: Vuyyuru launch zone) ---

export function searchServiceAreas(q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return serviceAreas;
  return serviceAreas.filter((a) =>
    [a.name, a.city, a.pincode].some((f) => f.toLowerCase().includes(s)),
  );
}

export async function checkPincode(pincode: string): Promise<Serviceability> {
  const area = serviceAreas.find((a) => a.pincode === pincode.trim());
  return area ? { serviceable: true, area } : { serviceable: false, pincode: pincode.trim() };
}

export async function checkCoordinates(lat: number, lng: number): Promise<Serviceability> {
  const r = Math.PI / 180;
  const dLat = (lat - VUYYURU_CENTER.lat) * r;
  const dLng = (lng - VUYYURU_CENTER.lng) * r;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat * r) * Math.cos(VUYYURU_CENTER.lat * r) * Math.sin(dLng / 2) ** 2;
  const km = 6371 * 2 * Math.asin(Math.sqrt(a));
  return km <= SERVICE_RADIUS_KM
    ? { serviceable: true, area: serviceAreas[0] }
    : { serviceable: false };
}

// Mock "notify me when you deliver here". Stored locally until the backend exists.
export async function requestNotify(contact: string, pincode?: string) {
  const key = "kart-notify-requests";
  const list = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown[];
  list.push({ contact, pincode, at: new Date().toISOString() });
  localStorage.setItem(key, JSON.stringify(list));
  return { ok: true as const };
}
