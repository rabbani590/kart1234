"use client";

import { ShopCard } from "@/components/shops/ShopCard";
import { useShopList } from "@/components/shops/useShopList";
import { useT } from "@/lib/i18n";

// Search page: local shops that sell what was typed.
export function ShopMatches({ q }: { q: string }) {
  const { data } = useShopList({ q });
  const t = useT();
  if (!data?.shops.length) return null;
  return (
    <div className="mb-6">
      <h2 className="mb-2.5 font-bold">{t("Local shops that have it")}</h2>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {data.shops.slice(0, 6).map((s) => (
          <ShopCard key={s.id} shop={s} />
        ))}
      </div>
    </div>
  );
}
