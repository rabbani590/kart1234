"use client";

import { useLocation } from "@/lib/store/location";
import { useT } from "@/lib/i18n";

/** The usual delivery time to the shopper's area: "⚡ 10 min delivery". */
export function DeliveryMinutes({ className = "" }: { className?: string }) {
  const t = useT();
  const n = useLocation((s) => s.area.etaMinutes);
  return <span className={`rounded-lg bg-kart-mint px-2.5 py-1 font-bold text-kart-green-dark ${className}`}>⚡ {t("{n} min delivery", { n })}</span>;
}
