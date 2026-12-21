"use client";

import Link from "next/link";
import { festivalDateLabel, upcomingFestivals } from "@/lib/data/festivals";
import { kitBySlug } from "@/lib/data/recipes";
import { useLang, useT } from "@/lib/i18n";
import { useNow } from "@/lib/store/orders";

/** "Days to go" for a festival, in the shopper's language. */
export function useCountdown() {
  const t = useT();
  return (daysLeft: number, today: boolean) =>
    today ? t("Today") : daysLeft === 1 ? t("Tomorrow") : t("In {n} days", { n: daysLeft });
}

// Home banner: the next festival shows up by itself a few weeks before it comes.
export function FestivalBanner() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const now = useNow();
  const countdown = useCountdown();
  if (!now) return <div className="mt-7 h-40 rounded-3xl bg-kart-offwhite" aria-hidden />;
  const [next] = upcomingFestivals(now);
  if (!next) return null;
  const f = next.festival;
  const kits = f.kits.map(kitBySlug).filter((k) => !!k);
  return (
    <section className={`mt-7 overflow-hidden rounded-3xl bg-gradient-to-br ${f.tint} p-4 sm:p-5`}>
      <div className="flex items-start gap-3.5">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-4xl shadow-kart">{f.icon}</span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-wide text-kart-green-dark uppercase">
            {countdown(next.daysLeft, next.today)} · {festivalDateLabel(f, lang)}
          </p>
          <h2 className="text-xl font-extrabold tracking-tight">{t("{name} specials", { name: t(f.name) })}</h2>
          <p className="mt-0.5 text-sm text-kart-ink/80">{t(f.wish)}</p>
        </div>
      </div>
      <div className="no-scrollbar -mx-4 mt-3.5 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5">
        {kits.map((k) => (
          <Link
            key={k.slug}
            href={`/recipes/${k.slug}`}
            className="flex shrink-0 items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-bold shadow-kart"
          >
            <span className="text-2xl">{k.icon}</span>
            {t(k.name)}
          </Link>
        ))}
        <Link
          href={`/festivals?f=${f.id}`}
          className="flex shrink-0 items-center gap-1 rounded-2xl bg-kart-green px-4 py-2 text-sm font-bold text-white"
        >
          {t("All festival items")} ›
        </Link>
      </div>
    </section>
  );
}
