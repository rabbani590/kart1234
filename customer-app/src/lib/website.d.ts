// Types of website.js, the code shared with the website (made by scripts/sync-from-website.mjs).
import type { Lang } from "./i18n";
import type { ItemOption, Nutrition, Product } from "./types";

export function setProducts(list: Product[]): void;

// Pakkinti AI
export type Pick = { id: number; qty: number; note?: string };
export type Action = "add-all" | "checkout" | "view-cart" | "clear-cart";
export type About = { name: string; people: number; budget: number | null };
export type Reply = { text: string; picks?: Pick[]; skipped?: string[]; actions?: Action[]; chips?: string[]; run?: Action; about?: About };
export type Context = { cart: Record<number, number>; pastOrders: { productId: number; qty: number }[][]; about?: About };
export function ask(input: string, ctx: Context, lang?: Lang): Reply;
export function welcome(lang?: Lang): Reply;
export function picksTotal(picks: Pick[]): number;
export function boughtTogether(p: Product, limit?: number): Product[];

// Spoken and written lists
export type ListLine = { read: string; pick?: Pick; guess?: boolean };
export function readSpoken(text: string): ListLine[];
export function readList(text: string): ListLine[];
export function readListLine(raw: string): ListLine;

// Festivals
export type Festival = { id: string; name: string; icon: string; start: string; end?: string; kits: string[]; groups: string[]; wish: string; tint: string; lead?: number };
export type FestivalStatus = { festival: Festival; daysLeft: number; today: boolean };
export function upcomingFestivals(now: number): FestivalStatus[];
export function festivalCalendar(now: number): FestivalStatus[];
export function festivalDateLabel(f: Festival, lang?: Lang): string;

// Mandi (wholesale market) rates
export const MANDI_GROUPS: string[];
export function perKg(p: Product): number | null;
export function istDate(now: number, offsetDays?: number): string;

// Farmers
export type Farm = { brand: string; farmer: string; village: string; km: number; icon: string; grows: string; since: number; picked: string };
export const FARMS: Farm[];
export function farmByBrand(brand: string): Farm | undefined;

// Delivery times to pick instead of "now" (India time)
export type OrderSlot = { date: string; window: string }; // "2026-12-23", "5 – 7 PM"
export function slotDate(now: number, daysLater?: number): string;
export function openWindows(date: string, now: number): string[];
export function orderSlotLabel(s: OrderSlot, now: number, t?: (en: string) => string): string;

// Sizes and add-ons of local shops. A choice ("Full + Raita") has its own number, made from the item's.
export function baseId(id: number): number;
export function lineId(item: number, size: number | null, addons: number[]): number;
export function hasOptions(p: Product): boolean;
/** The size someone gets without picking one: the cheapest on sale. */
export function usualSize(p: Product): ItemOption | undefined;
/** The item with a choice's price and name; undefined when the shop no longer offers that choice. */
export function pickedItem(p: Product, id: number): (Product & { optionOff?: boolean }) | undefined;
export function shopIdOf(id: number): string | null;

// "Make it healthy" (add-ons with fixed names), calories and protein of a dish
export type HealthyChoice = { id: string; name: string; icon: string; food?: boolean };
export const HEALTHY: HealthyChoice[];
export function healthyOf(o: { name: string }): HealthyChoice | undefined;
export function splitAddons<O extends { name: string }>(addons: O[] | undefined): { healthy: O[]; extras: O[] };
/** "450 kcal · 28 g protein", or "" when neither is known. */
export function nutritionLine(n: Nutrition | null | undefined, t?: (en: string, vars?: Record<string, string | number>) => string): string;
export const NOT_MEDICAL_DISH: string;

// Filters over a list of products
export type FilterSort = "relevance" | "price-asc" | "price-desc" | "discount";
export type Filters = { sort: FilterSort; brands: string[]; price: string; off: number; rating: number; inStock: boolean };
export type FilterChoices = {
  brands: { name: string; n: number }[];
  prices: { id: string; label: string; n: number }[];
  offs: { off: number; n: number }[];
  ratings: { stars: number; n: number }[];
  stock: boolean;
};
export const NO_FILTERS: Filters;
export const FILTER_SORTS: { id: FilterSort; label: string }[];
/** The choices that split this list; one that would keep everything or nothing is left out. */
export function filterChoices(list: Product[], inStock: (id: number) => boolean): FilterChoices;
export function filtersOn(f: Filters): number;
export function applyFilters<P extends Product>(list: P[], f: Filters, inStock: (id: number) => boolean): P[];

// Complaints, answered by the admin
export type ComplaintStatus = "open" | "answered" | "closed";
export type ComplaintMessage = { id: string; at: number; from: "customer" | "store"; text: string; photos: string[] };
export type Complaint = { id: string; topic: string; orderId: string | null; status: ComplaintStatus; createdAt: number; updatedAt: number; unread: boolean; messages: ComplaintMessage[] };
export const COMPLAINT_TOPICS: { id: string; label: string; icon: string }[];
export const COMPLAINT_STATUS_LABEL: Record<ComplaintStatus, string>;
export const COMPLAINT_TEXT_MAX: number;
export const COMPLAINT_PHOTOS: number;
export function topicOf(id: string): { id: string; label: string; icon: string };
export function canWrite(c: Pick<Complaint, "status" | "updatedAt">, now: number): boolean;

// Daily deliveries and tiffins
export type DayState = "planned" | "ordered" | "delivered" | "skipped" | "missed" | "cancelled" | "paused" | "off";
export type DayView = { date: string; state: DayState; orderId?: string; total?: number; why?: string; can?: "skip" | "undo" };
export const DAY_STATES: Record<DayState, { icon: string; label: string }>;
export const WEEKDAYS: string[];
export const EVERY_DAY: number[];
export function addDays(date: string, n: number): string;
export function weekday(date: string): number;
/** "Every day", "Every day except Sun" or "Mon, Wed, Fri". */
export function weekdaysText(days: number[], t: (en: string, vars?: Record<string, string | number>) => string): string;
/** "Tomorrow" or "Fri, 25 Dec". */
export function dayText(date: string, now: number, t: (en: string) => string): string;

// The monthly ration: a month's groceries within a budget, from the products in stock
export type Staple = { key: string; name: string; icon: string };
export type RationWish = { people: number; budget: number | null; home?: string[]; must?: string[]; choose?: Record<string, number>; qty?: Record<string, number> };
export type RationLine = { staple: Staple; product: Product; qty: number; stock: number; less: boolean; choices: Product[] };
export const RATION_PEOPLE: number[];
export function makeRation(products: Product[], stockOf: (p: Product) => number, wish: RationWish): { lines: RationLine[]; athome: RationLine[]; left: RationLine[]; missing: Staple[]; total: number };
