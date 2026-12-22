"use client";

import { useEffect } from "react";
import { istDate, MANDI_GROUPS, perKg, sampleMandiRate } from "@/lib/data/mandi";
import { productForGroup } from "@/lib/recipes";
import { useCatalogVersion } from "@/lib/store/catalog-admin";
import { useMandi, useMandiHydrated } from "@/lib/store/mandi";
import { useNow } from "@/lib/store/orders";
import { pullMandi } from "@/lib/store-sync";
import type { Product } from "@/lib/types";

export type MandiRow = {
  group: string;
  product: Product;
  kartKg: number; // our price per kg
  today: number; // mandi rate per kg
  yesterday: number;
  fromStore: boolean; // typed by the store owner (else a sample)
};

/** Today's board: the owner's rates where typed, sample rates elsewhere. */
export function useMandiBoard() {
  const ready = useMandiHydrated();
  const days = useMandi((s) => s.days);
  const now = useNow();
  useCatalogVersion();
  useEffect(() => {
    if (ready) void pullMandi();
  }, [ready]);
  if (!ready || !now) return { ready: false as const, rows: [] as MandiRow[], day: "" };
  const day = istDate(now);
  const prev = istDate(now, -1);
  const rows: MandiRow[] = [];
  for (const group of MANDI_GROUPS) {
    const product = productForGroup(group);
    const kartKg = product ? perKg(product) : null;
    if (!product || !kartKg) continue;
    const owner = days[day]?.[group];
    rows.push({
      group,
      product,
      kartKg,
      today: owner ?? sampleMandiRate(group, kartKg, day),
      yesterday: days[prev]?.[group] ?? sampleMandiRate(group, kartKg, prev),
      fromStore: owner !== undefined,
    });
  }
  return { ready: true as const, rows, day };
}
