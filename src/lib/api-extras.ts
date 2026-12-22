// Mock API for offers, notifications and help (server side). Same idea as api.ts:
// screens read only from here, so the real backend swaps in behind these functions.
// Client-safe helpers (coupon maths, wallet seed) live in api-extras-client.ts.
import { cacheLife } from "next/cache";
import { isLive } from "@/lib/api-extras-client";
import { bankOffers, coupons } from "@/lib/data/offers";
import { faqSections } from "@/lib/data/help";
import { notifications } from "@/lib/data/notifications";

/** Coupons that haven't expired yet. Cached for an hour so the page stays prerendered. */
export async function getCoupons() {
  "use cache";
  cacheLife("hours");
  return coupons.filter((c) => isLive(c));
}

export async function getBankOffers() {
  return bankOffers;
}

export async function getFaqSections() {
  return faqSections;
}

/** Samples on a test copy; on the live site the page asks the server for the customer's own. */
export async function getNotifications() {
  return notifications;
}
