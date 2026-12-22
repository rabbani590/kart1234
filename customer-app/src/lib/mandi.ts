// Today's wholesale vegetable rates next to our prices. Where the store hasn't typed a rate yet, a sample one shows.
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { create } from "zustand";
import { api } from "./api";
import { productForGroup, useProducts } from "./shop";
import type { Product } from "./types";
import { istDate, MANDI_GROUPS, perKg, sampleMandiRate } from "./website";

type Days = Record<string, Record<string, number>>;
export type MandiRow = { group: string; product: Product; kartKg: number; today: number; yesterday: number; fromStore: boolean };

const useRates = create<{ days: Days | null; at: number }>()(() => ({ days: null, at: 0 }));

export function useMandi() {
  const days = useRates((s) => s.days);
  const { groups } = useProducts();
  useFocusEffect(useCallback(() => {
    if (Date.now() - useRates.getState().at < 60_000) return;
    useRates.setState({ at: Date.now() });
    void api<{ days: Days }>("/api/mandi").then((r) => useRates.setState(r.ok ? { days: r.data.days } : { at: 0, days: useRates.getState().days ?? {} }));
  }, []));
  const day = istDate(Date.now());
  const before = istDate(Date.now(), -1);
  const rows = useMemo(() => {
    if (!days) return [];
    return MANDI_GROUPS.flatMap((group): MandiRow[] => {
      const product = productForGroup(groups, group);
      const kartKg = product ? perKg(product) : null;
      if (!product || !kartKg) return [];
      const typed = days[day]?.[group];
      return [{
        group, product, kartKg,
        today: typed ?? sampleMandiRate(group, kartKg, day),
        yesterday: days[before]?.[group] ?? sampleMandiRate(group, kartKg, before),
        fromStore: typed !== undefined,
      }];
    });
  }, [days, groups, day, before]);
  return { rows, day };
}
