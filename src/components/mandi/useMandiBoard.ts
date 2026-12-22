"use client";

import { useEffect } from "react";
import { istDate, MANDI_GROUPS, perKg, sampleMandiRate } from "@/lib/data/mandi";
import { productForGroup } from "@/lib/recipes";
import { SAMPLE_DATA } from "@/lib/sample-data";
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

/**
 * Today's board: the rates the owner typed. Vegetables without one get a sample rate on test
 * copies; on the live site shoppers don't see them. `all` keeps them for the admin, who types
 * the rates: there `fromStore` false means "not typed yet".
 */
export function useMandiBoard({ all = SAMPLE_DATA } = {}) {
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
    if (owner === undefined && !all) continue;
    const today = owner ?? sampleMandiRate(group, kartKg, day);
    rows.push({
      group,
      product,
      kartKg,
      today,
      yesterday: days[prev]?.[group] ?? (SAMPLE_DATA ? sampleMandiRate(group, kartKg, prev) : today),
      fromStore: owner !== undefined,
    });
  }
  return { ready: true as const, rows, day };
}
