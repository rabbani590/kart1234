// Types of website.js, the code shared with the website (made by scripts/sync-from-website.mjs).
import type { Lang } from "./i18n";
import type { Product } from "./types";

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
