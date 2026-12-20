// Client-safe part of the offers/wallet mock API (usable from "use client" code, e.g. checkout).
import { coupons } from "@/lib/data/offers";
import { walletSeed } from "@/lib/data/wallet";
import type { Coupon } from "@/lib/types-extras";

export function getWalletSeed() {
  return walletSeed;
}

/** True until the end of the coupon's expiry day, India time. */
export const isLive = (c: Coupon, now = new Date()) => new Date(`${c.expires}T23:59:59+05:30`) >= now;

export function couponByCode(code: string) {
  return coupons.find((c) => c.code === code.trim().toUpperCase()) ?? null;
}

/**
 * Discount a coupon gives, or 0 if it doesn't apply (unknown, expired, below the
 * minimum order, or no item from its category). Delivery coupons return 0 here.
 * `eligibleSubtotal` maps category slug to cart value; pass it for category coupons.
 * Per-user limits (first order, twice a month) need the backend and aren't checked here.
 */
export function couponDiscount(code: string, subtotal: number, eligibleSubtotal?: Record<string, number>) {
  const c = couponByCode(code);
  if (!c || !isLive(c) || subtotal < c.minOrder) return 0;
  let base = subtotal;
  if (c.category) {
    base = eligibleSubtotal?.[c.category] ?? 0;
    if (base <= 0) return 0;
  }
  if (c.kind === "flat") return Math.min(c.value, base);
  if (c.kind === "percent") return Math.min(Math.round((base * c.value) / 100), c.maxDiscount ?? Infinity);
  return 0;
}
