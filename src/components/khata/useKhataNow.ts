"use client";

import { useLang } from "@/lib/i18n";
import { khataSummary, useKhata, useKhataHydrated } from "@/lib/store/khata";
import { useNow, useOrders, useOrdersHydrated } from "@/lib/store/orders";

/** Live khata numbers for the shopper: status, dues and how much is left this month. */
export function useKhataNow() {
  const khataReady = useKhataHydrated();
  const ordersReady = useOrdersHydrated();
  const k = useKhata();
  const orders = useOrders((s) => s.orders);
  const now = useNow();
  const ready = khataReady && ordersReady && now > 0;
  const lang = useLang((s) => s.lang);
  const sum = khataSummary(orders, k.payments, k.limit, now);
  const dueByLabel = new Date(sum.dueBy + 5.5 * 3_600_000).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return { ready, ...k, ...sum, dueByLabel };
}
