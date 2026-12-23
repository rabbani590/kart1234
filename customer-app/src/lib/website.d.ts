// Types of website.js, the code shared with the website (made by scripts/sync-from-website.mjs).
import type { Lang } from "./i18n";
import type { FoodFacts, ItemOption, Kit, Nutrition, OrderTogether, Product } from "./types";

export type { FoodFacts, Nutrition };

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

// Ordering with neighbours: one trip, one delivery charge, split between the homes
export const DELIVERY_FEE: number;
export const FREE_DELIVERY_ABOVE: number;
export const MAX_HOMES: number;
export const MIN_ITEMS: number;
export const OPEN_MINUTES: number[];
export function sharedDelivery(homes: number): number;
/** "6:30 PM", India time. */
export function clockIST(at: number): string;
type InTogether = { together?: OrderTogether };
/** Neighbours can still join, so the store doesn't pack it yet. */
export function waitsForNeighbours(o: InTogether & { cancelledAt?: number }, now: number): boolean;
/** It closed with more homes than this one. */
export function sharesDelivery(o: InTogether): boolean;

// Sizes and add-ons of local shops. A choice ("Full + Raita") has its own number, made from the item's.
export function baseId(id: number): number;
export function lineId(item: number, size: number | null, addons: number[]): number;
export function hasOptions(p: Product): boolean;
/** The size someone gets without picking one: the cheapest on sale. */
export function usualSize(p: Product): ItemOption | undefined;
/** The item with a choice's price and name; undefined when the shop no longer offers that choice. */
export function pickedItem(p: Product, id: number): (Product & { optionOff?: boolean }) | undefined;
export function shopIdOf(id: number): string | null;

// Facts from the packet and food needs. A missing fact is "unknown", never safe.
export type NutrientKey = "kcal" | "protein" | "carbs" | "sugar" | "addedSugar" | "fibre" | "fat" | "sodium";
export type Per = Nutrition["per"];
export type FoodItem = { unit: string; nutrition?: Nutrition | null; food?: FoodFacts | null; veg?: boolean };
export type Need = "low-sugar" | "low-salt" | "veg" | "jain" | "no-peanuts";
export type Fit = "yes" | "no" | "unknown";
export const NEEDS: { id: Need; label: string; icon: string }[];
export const NUTRIENTS: { key: NutrientKey; label: string; unit: string; max: number }[];
export const PER_LABEL: Record<Per, string>;
export const LOW_SUGAR_G: Record<"100g" | "100ml", number>;
export const LOW_SODIUM_MG: number;
export const NOT_MEDICAL: string;
export function per100(item: FoodItem, key: NutrientKey): { value: number; of: "100g" | "100ml" } | null;
export function inPack(item: FoodItem, key: NutrientKey): number | null;
export function proteinPer10(item: FoodItem & { price: number }): number | null;
export function fits(need: Need, item: FoodItem): Fit;
export function fitsAll(needs: readonly Need[], item: FoodItem): { fit: Fit; no: Need[]; unknown: Need[] };
export function hasFacts(item: FoodItem): boolean;
export function isFood(p: Pick<Product, "category" | "subcategory">): boolean;

// Healthier swaps
export type Swap = { from: Product; to: Product; note: string; facts: { key: NutrientKey; from: number; to: number; of: "100g" | "100ml" }[] };
export function swapsFor(p: Product, needs?: readonly Need[], list?: Product[]): Swap[];

// Weekly diet basket and family plates
export type GroceryItem = { product: Product; qty: number; optional: boolean; meals: number };
export type Goal = "everyday" | "protein" | "light";
export type Grain = "rice" | "millet"; // the website calls it Staple
export type PlanMeal = "Breakfast" | "Lunch" | "Dinner";
export type WeekInput = { goal: Goal; budget: number; people: number; needs: readonly Need[]; staple: Grain; turn?: number };
export type Week = { days: Record<PlanMeal, Kit>[]; items: GroceryItem[]; total: number; within: boolean };
export type PlateKind = "parent" | "child" | "gym" | "adult";
export type Plate = { id: string; kind: PlateKind; name: string; needs: Need[]; dishes: string[] };
export const GOALS: { id: Goal; label: string; icon: string; hint: string }[];
export const PLAN_MEALS: PlanMeal[];
export const PLATE_KINDS: { id: PlateKind; label: string; icon: string; goal: Goal; needs: Need[] }[];
export const MAX_PLATES: number;
export const MAX_DISHES: number;
export function plateKind(id: PlateKind): (typeof PLATE_KINDS)[number];
export function newPlate(kind: PlateKind, id: string): Plate;
export function groceryList(dishes: { kit: Kit; people: number }[], list?: Product[]): GroceryItem[];
export function kitFit(kit: Kit, needs: readonly Need[], list?: Product[]): { fit: Fit; no: Product[]; unknown: Product[] };
export function makeWeek(input: WeekInput, list?: Product[]): Week | null;
export function plateChoices(plate: Plate, list?: Product[]): Kit[];
export function suggestDishes(plate: Plate, turn?: number, list?: Product[]): string[];
export function platesList(plates: Plate[], list?: Product[]): GroceryItem[];
// "Make it healthy" (add-ons with fixed names), calories and protein of a dish
export type HealthyChoice = { id: string; name: string; icon: string; food?: boolean };
export const HEALTHY: HealthyChoice[];
export function healthyOf(o: { name: string }): HealthyChoice | undefined;
export function splitAddons<O extends { name: string }>(addons: O[] | undefined): { healthy: O[]; extras: O[] };
/** "450 kcal · 28 g protein", or "" when neither is known. */
export function nutritionLine(n: Nutrition | null | undefined, t?: (en: string, vars?: Record<string, string | number>) => string): string;
export const NOT_MEDICAL_DISH: string;

// Filters over a list of products
export type FilterSort = "protein" | "relevance" | "price-asc" | "price-desc" | "discount";
export type Filters = { sort: FilterSort; brands: string[]; price: string; off: number; rating: number; inStock: boolean; needs: Need[] };
export type FilterChoices = {
  brands: { name: string; n: number }[];
  prices: { id: string; label: string; n: number }[];
  offs: { off: number; n: number }[];
  ratings: { stars: number; n: number }[];
  stock: boolean;
  protein: boolean; // some item's protein is known, so sorting by it says something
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
