"use client";

import { useEffect } from "react";
import { ProductRow } from "@/components/catalog/ProductRow";
import { onePerGroup, productById } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { useCatalogVersion } from "@/lib/store/catalog-admin";
import { useRecentlyViewed, useViewedHydrated } from "@/lib/store/recently-viewed";

/** A row of products the shopper opened before. On a product page, `current` is remembered and left out of the row. */
export function RecentlyViewed({ current }: { current?: number }) {
  const ready = useViewedHydrated();
  const ids = useRecentlyViewed((s) => s.ids);
  const add = useRecentlyViewed((s) => s.add);
  const clear = useRecentlyViewed((s) => s.clear);
  const v = useCatalogVersion();
  const t = useT();
  useEffect(() => {
    if (ready && current) add(current);
  }, [ready, current, add]);
  if (!ready || !v) return null;
  const here = current ? productById(current)?.group : undefined;
  const list = onePerGroup(ids.flatMap((id) => productById(id) ?? [])).filter((p) => p.group !== here);
  return (
    <ProductRow
      title="Recently viewed"
      products={list.slice(0, 12)}
      extra={
        <button type="button" onClick={clear} className="text-sm font-semibold text-kart-muted hover:text-kart-ink">
          {t("Clear")}
        </button>
      }
    />
  );
}
