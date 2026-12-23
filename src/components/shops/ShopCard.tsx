"use client";

import Link from "next/link";
import { Pic } from "@/components/ui/Pic";
import { RatingText } from "@/components/reviews/Stars";
import type { ShopView } from "@/lib/shops";
import { useT } from "@/lib/i18n";

/** "Open · 35 min", "Opens at 9 AM" or "Closed now". */
export function ShopStatus({ shop }: { shop: ShopView }) {
  const t = useT();
  if (!shop.open)
    return <span className="font-bold text-red-700">{shop.allDay || shop.inHours ? t("Closed now") : t("Closed · opens at {time}", { time: shop.opensAt })}</span>;
  if (shop.paused) return <span className="font-bold text-red-700">{t("Delivery paused")}</span>;
  return (
    <span>
      <b className="text-kart-green-dark">{t("Open")}</b> · {t("{n} min", { n: shop.etaMinutes })}
    </span>
  );
}

export function ShopCard({ shop }: { shop: ShopView }) {
  const t = useT();
  return (
    <Link
      href={`/shops/${shop.id}`}
      className={`flex min-w-0 gap-3 rounded-2xl border border-kart-line bg-white p-3 transition-shadow hover:shadow-kart ${shop.open ? "" : "opacity-75"}`}
    >
      <Pic photo={shop.logo || shop.photo} icon={shop.icon} className="size-16 rounded-xl bg-kart-mint text-4xl" />
      <span className="min-w-0 flex-1">
        <b className="block truncate text-base">{shop.name}</b>
        <span className="block text-sm"><ShopStatus shop={shop} /> <RatingText rating={shop.rating} count={shop.ratingCount} className="text-kart-muted" /></span>
        <span className="block truncate text-[13px] text-kart-muted">{shop.sample.map((n) => t(n)).join(", ")}</span>
        {shop.areaName && <span className="block truncate text-[13px] text-kart-muted">📍 {t(shop.areaName)}</span>}
      </span>
    </Link>
  );
}
