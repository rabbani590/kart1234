"use client";

import { rupee } from "@/lib/format";
import { T } from "@/components/i18n/T";
import { productById } from "@/lib/api";
import { useCatalogVersion } from "@/lib/store/catalog-admin";

// Pass id to follow the store admin's price edits (server pages render the base price).
export function PriceBlock({ id, price: basePrice, mrp: baseMrp, large = false }: { id?: number; price: number; mrp: number; large?: boolean }) {
  const v = useCatalogVersion();
  const live = id && v ? productById(id) : undefined;
  const price = live?.price ?? basePrice;
  const mrp = live?.mrp ?? baseMrp;
  return (
    <div className="leading-tight">
      <b className={`block ${large ? "text-2xl" : "text-[15px]"}`}>{rupee(price)}</b>
      {mrp > price && (
        <s className={`text-kart-muted ${large ? "text-base" : "text-xs"}`}><T>MRP</T> {rupee(mrp)}</s>
      )}
    </div>
  );
}
