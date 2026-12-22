"use client";

import Link from "next/link";
import { ShopCard } from "@/components/shops/ShopCard";
import { useShopList } from "@/components/shops/useShopList";
import { useLocation } from "@/lib/store/location";
import { useT } from "@/lib/i18n";

// Home screen: local shops that deliver to the picked area. Hidden where there are none yet.
export function HomeShops() {
  const { data } = useShopList();
  const area = useLocation((s) => s.area);
  const t = useT();
  if (!data?.shops.length) return null;
  return (
    <section className="mt-7">
      <div className="mb-3 flex items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t("Shops near you")}</h2>
          <p className="text-sm text-kart-muted">{t("Order from local shops that deliver to {area}", { area: t(area.name) })}</p>
        </div>
        <Link href="/shops" className="shrink-0 text-[15px] font-semibold text-kart-green">{t("See all")}</Link>
      </div>
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2.5 overflow-x-auto px-4">
        {data.kinds.map((k) => (
          <Link key={k.id} href={`/shops?kind=${k.id}`} className="flex w-[84px] shrink-0 flex-col items-center gap-1 text-center text-xs leading-tight font-semibold">
            <span className="grid size-16 place-items-center rounded-2xl bg-kart-mint text-3xl shadow-kart">{k.icon}</span>
            {t(k.name)}
          </Link>
        ))}
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {data.shops.slice(0, 3).map((s) => (
          <ShopCard key={s.id} shop={s} />
        ))}
      </div>
    </section>
  );
}
