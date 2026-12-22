import { useEffect, useMemo } from "react";
import { useT } from "@/lib/i18n";
import { useRecentlyViewed } from "@/lib/recently-viewed";
import { onePerGroup, useProducts } from "@/lib/shop";
import { ProductRow } from "./product";

/** Products the customer opened before. On a product's own page, `current` is remembered and left out. */
export function RecentlyViewed({ current }: { current?: number }) {
  const t = useT();
  const { ids, add, clear } = useRecentlyViewed();
  const { byId, list } = useProducts();
  useEffect(() => {
    if (current) add(current);
  }, [current, add]);
  const shown = useMemo(() => {
    const own = new Set(list.map((p) => p.id)); // not the items of a local shop
    const here = current ? byId.get(current)?.group : undefined;
    return onePerGroup(ids.flatMap((id) => (own.has(id) ? [byId.get(id)!] : []))).filter((p) => p.group !== here);
  }, [ids, byId, list, current]);
  return <ProductRow title={t("Recently viewed")} products={shown} onAll={clear} allLabel={t("Clear")} />;
}
