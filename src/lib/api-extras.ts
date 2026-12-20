// Mock API for offers, wallet, notifications and help. Same idea as api.ts:
// screens read only from here, so the real backend swaps in behind these functions.
import { bankOffers, coupons } from "@/lib/data/offers";
import { faqSections } from "@/lib/data/help";
import { notifications } from "@/lib/data/notifications";
import { walletSeed } from "@/lib/data/wallet";

export async function getCoupons() {
  return coupons;
}

export async function getBankOffers() {
  return bankOffers;
}

export async function getFaqSections() {
  return faqSections;
}

export async function getNotifications() {
  return notifications;
}

export function getWalletSeed() {
  return walletSeed;
}

/** Sync lookup for client code (e.g. a checkout coupon box). */
export function couponByCode(code: string) {
  return coupons.find((c) => c.code === code.trim().toUpperCase()) ?? null;
}

/** Discount a coupon gives on a subtotal, or 0 if it doesn't apply. Delivery coupons return 0 here. */
export function couponDiscount(code: string, subtotal: number) {
  const c = couponByCode(code);
  if (!c || subtotal < c.minOrder) return 0;
  if (c.kind === "flat") return Math.min(c.value, subtotal);
  if (c.kind === "percent") return Math.min(Math.round((subtotal * c.value) / 100), c.maxDiscount ?? Infinity);
  return 0;
}
