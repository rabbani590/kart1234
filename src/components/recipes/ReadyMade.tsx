"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { VegMark } from "@/components/shops/VegMark";
import { Pic } from "@/components/ui/Pic";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { DishView } from "@/lib/shops";
import { useLocation } from "@/lib/store/location";

// "Or order it ready-made": the same dish from restaurants that deliver here.
// Nothing shows when no restaurant has it.
export function ReadyMade({ slug }: { slug: string }) {
  const t = useT();
  const areaId = useLocation((s) => s.area.id);
  const [found, setFound] = useState<{ key: string; dishes: DishView[] } | null>(null);
  const key = `${slug}|${areaId}`;
  useEffect(() => {
    let stale = false;
    void apiFetch<{ dishes: DishView[] }>(`/api/recipes/${slug}/dishes?areaId=${encodeURIComponent(areaId)}`).then((r) => {
      if (!stale && r.ok) setFound({ key, dishes: r.data.dishes });
    });
    return () => {
      stale = true;
    };
  }, [slug, areaId, key]);
  const dishes = found?.key === key ? found.dishes : [];
  if (!dishes.length) return null;
  return (
    <section className="mt-4 rounded-2xl border border-kart-line bg-white p-3.5">
      <h2 className="font-bold">🛵 {t("No time to cook? Order it ready-made")}</h2>
      <ul className="mt-1 divide-y divide-kart-line">
        {dishes.slice(0, 4).map((d) => (
          <li key={d.id}>
            <Link href={`/shops/${d.shop.id}`} className="flex items-center gap-3 py-2.5">
              <Pic photo={d.photo} icon={d.icon} className="size-12 rounded-xl bg-kart-offwhite text-2xl" />
              <span className="min-w-0 flex-1">
                <span className="flex items-start gap-1.5 text-sm font-semibold">{d.veg !== undefined && <VegMark veg={d.veg} />}{t(d.name)}</span>
                <span className="block text-[13px] text-kart-muted">
                  {d.shop.name} · {d.shop.open ? t("{n} min", { n: d.shop.etaMinutes }) : t("Closed now")}
                </span>
              </span>
              <span className="text-right text-sm font-extrabold">{d.from ? t("from {price}", { price: rupee(d.price) }) : rupee(d.price)}</span>
              <span className="text-kart-green" aria-hidden>→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
