// Mock API for offers, notifications and help (server side). Same idea as api.ts:
// screens read only from here, so the real backend swaps in behind these functions.
import { bankOffers } from "@/lib/data/offers";
import { faqSections } from "@/lib/data/help";
import { notifications } from "@/lib/data/notifications";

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
