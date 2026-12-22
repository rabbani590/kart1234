"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SoonNote } from "@/components/catalog/LiveShop";
import { ProductRow } from "@/components/catalog/ProductRow";
import { RecipeRow } from "@/components/recipes/RecipeCard";
import { useCountdown } from "@/components/festivals/FestivalBanner";
import { festivalCalendar, festivalDateLabel, type FestivalStatus } from "@/lib/data/festivals";
import { kitBySlug, type Kit } from "@/lib/data/recipes";
import { productForGroup } from "@/lib/recipes";
import type { Product } from "@/lib/types";
import { useLang, useT } from "@/lib/i18n";
import { useNow } from "@/lib/store/orders";
import { useCatalogVersion } from "@/lib/store/catalog-admin";

// Every festival still to come this year, with its kits and pooja items.
// ?date=2027-09-01 previews the calendar as on that day.
export function FestivalCalendar() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const params = useSearchParams();
  const router = useRouter();
  const clock = useNow();
  const countdown = useCountdown();
  useCatalogVersion();
  const preview = params.get("date");
  const now = preview && /^\d{4}-\d{2}-\d{2}$/.test(preview) ? Date.parse(`${preview}T06:00:00+05:30`) : clock;
  if (!now) return <div className="mt-5 h-96 rounded-3xl bg-kart-offwhite" aria-hidden />;
  const list = festivalCalendar(now);
  const chosen: FestivalStatus | undefined = list.find((s) => s.festival.id === params.get("f")) ?? list[0];
  const pick = (id: string) => {
    const q = new URLSearchParams(params.toString());
    q.set("f", id);
    router.replace(`/festivals?${q}`, { scroll: false });
  };

  return (
    <div>
      <div role="tablist" aria-label={t("Festivals")} className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-2">
        {list.map((s) => {
          const active = s.festival.id === chosen?.festival.id;
          return (
            <button
              key={s.festival.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => pick(s.festival.id)}
              className={`flex w-28 shrink-0 flex-col items-center rounded-2xl border-[1.5px] px-2 py-2.5 text-center ${
                active ? "border-kart-green bg-kart-mint" : "border-kart-line bg-white"
              }`}
            >
              <span className="text-3xl">{s.festival.icon}</span>
              <span className="mt-1 text-[13px] leading-tight font-bold">{t(s.festival.name)}</span>
              <span className="mt-0.5 text-[11px] text-kart-muted">{festivalDateLabel(s.festival, lang)}</span>
              <span className={`mt-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${s.daysLeft <= 7 ? "bg-kart-green text-white" : "bg-kart-offwhite text-kart-muted"}`}>
                {countdown(s.daysLeft, s.today)}
              </span>
            </button>
          );
        })}
      </div>

      {chosen ? (
        <FestivalDetail status={chosen} />
      ) : (
        <p className="mt-6 rounded-2xl bg-kart-offwhite p-6 text-center text-kart-muted">{t("No more festivals listed this year. Next year's dates come soon.")}</p>
      )}
    </div>
  );
}

function FestivalDetail({ status }: { status: FestivalStatus }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const countdown = useCountdown();
  const f = status.festival;
  const kits = f.kits.map(kitBySlug).filter((k): k is Kit => !!k);
  const products = f.groups.map((g) => productForGroup(g)).filter((p): p is Product => !!p);
  return (
    <section className="mt-4" role="tabpanel">
      <div className={`rounded-3xl bg-gradient-to-br ${f.tint} p-5`}>
        <p className="text-xs font-bold tracking-wide text-kart-green-dark uppercase">
          {countdown(status.daysLeft, status.today)} · {festivalDateLabel(f, lang)}
        </p>
        <h2 className="mt-0.5 text-2xl font-extrabold">
          {f.icon} {t(f.name)}
        </h2>
        <p className="mt-1 text-kart-ink/80">{t(f.wish)}</p>
        <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link href="/pooja" className="font-bold text-kart-green-deep underline">🪔 {t("Pooja & temple items")}</Link>
          <Link href="/meal-planner" className="font-bold text-kart-green-deep underline">🗓️ {t("Plan the festival meals")}</Link>
        </p>
      </div>
      {kits.length > 0 && <RecipeRow title="Ready kits for the festival" subtitle="Everything in one tap. Change the number of people inside." kits={kits} />}
      {products.length > 0 && <ProductRow title="Festival shopping" products={products} />}
      <SoonNote />
    </section>
  );
}
