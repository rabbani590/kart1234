"use client";

import Link from "next/link";
import { AddToCart } from "@/components/ui/AddToCart";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";
import { useMandiBoard, type MandiRow } from "@/components/mandi/useMandiBoard";

function Change({ r }: { r: MandiRow }) {
  const d = r.today - r.yesterday;
  if (!d) return <span className="text-kart-muted">–</span>;
  return (
    <span className={d > 0 ? "text-red-600" : "text-kart-green-dark"}>
      {d > 0 ? "▲" : "▼"} {rupee(Math.abs(d))}
    </span>
  );
}

// Daily vegetable price board: the wholesale mandi rate next to our price, so
// shoppers can see the markup is fair.
export function MandiBoard() {
  const t = useT();
  const unit = useUnit();
  const lang = useLang((s) => s.lang);
  const { ready, rows, day } = useMandiBoard();
  if (!ready) return <div className="mt-5 h-96 rounded-3xl bg-kart-offwhite" aria-hidden />;
  if (!rows.length) {
    return (
      <p className="rounded-2xl bg-kart-offwhite px-4 py-6 text-center text-kart-muted">
        {t("The store hasn't posted today's market rates yet. Please check again later.")}
      </p>
    );
  }
  const owner = rows.some((r) => r.fromStore);
  const dateLabel = new Date(`${day}T00:00:00Z`).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-kart-offwhite px-4 py-3 text-sm">
        <span className="font-bold">📅 {dateLabel}</span>
        <span className="text-kart-muted">{owner ? t("Rates from today's Vuyyuru market") : t("Sample rates until the store posts today's market rates")}</span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-kart-line bg-white">
        <div className="hidden grid-cols-[minmax(0,1fr)_90px_90px_80px_92px] items-center gap-2 bg-kart-ink px-3 py-2.5 text-sm font-bold text-white sm:grid">
          <span>{t("Vegetable")}</span>
          <span className="text-right">{t("Mandi /kg")}</span>
          <span className="text-right">{t("Our /kg")}</span>
          <span className="text-right">{t("Since yesterday")}</span>
        </div>
        <ul>
          {rows.map((r) => (
            <li key={r.group} className="grid grid-cols-[1fr_1fr_92px] items-center gap-2 border-t border-kart-line px-3 py-2.5 first:border-0 sm:grid-cols-[minmax(0,1fr)_90px_90px_80px_92px]">
              <Link href={`/p/${r.product.slug}`} className="col-span-3 flex min-w-0 items-center gap-2 sm:col-span-1">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl">{r.product.icon}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold sm:truncate">{t(r.product.name)}</span>
                  <span className="block text-xs text-kart-muted">
                    {unit(r.product.unit)} · {rupee(r.product.price)}
                    <span className="ml-1 sm:hidden"><Change r={r} /></span>
                  </span>
                </span>
              </Link>
              <span className="text-sm font-semibold text-kart-muted sm:text-right">
                <span className="block text-[11px] font-medium sm:hidden">{t("Mandi /kg")}</span>
                {rupee(r.today)}
              </span>
              <span className="text-sm font-extrabold sm:text-right">
                <span className="block text-[11px] font-medium text-kart-muted sm:hidden">{t("Our /kg")}</span>
                {rupee(r.kartKg)}
              </span>
              <span className="hidden text-right text-sm font-semibold sm:block"><Change r={r} /></span>
              <span className="justify-self-end"><AddToCart id={r.product.id} /></span>
            </li>
          ))}
        </ul>
      </div>

      <section className="mt-5 grid gap-3 rounded-2xl bg-kart-mint p-4 text-sm sm:grid-cols-3">
        {[
          ["🚜", "Mandi rate", "What we pay at the wholesale market early in the morning."],
          ["🧺", "Our price", "Covers sorting, wastage, packing and 10-minute delivery."],
          ["🤝", "Fair to you", "If you find a lower price in Vuyyuru today, tell us and we'll match it."],
        ].map(([i, h, p]) => (
          <div key={h} className="flex gap-2.5">
            <span className="text-2xl">{i}</span>
            <span>
              <b className="block">{t(h)}</b>
              <span className="text-kart-muted">{t(p)}</span>
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}

/** Small home-page teaser: three items and a link to the board. */
export function MandiTeaser() {
  const t = useT();
  const { ready, rows } = useMandiBoard();
  if (!ready) return <div className="mt-9 h-28 rounded-3xl bg-kart-offwhite" aria-hidden />;
  if (!rows.length) return null;
  const top = rows.slice(0, 4);
  return (
    <Link href="/mandi" className="mt-9 block rounded-3xl border border-kart-line bg-white p-4 hover:shadow-kart sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">📊 {t("Today's mandi prices")}</h2>
        <span className="shrink-0 text-[15px] font-semibold text-kart-green">{t("See all")} ›</span>
      </div>
      <p className="text-sm text-kart-muted">{t("Market rate vs our price, per kg. Updated every morning.")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {top.map((r) => (
          <div key={r.group} className="flex items-center gap-2 rounded-xl bg-kart-offwhite px-2.5 py-2">
            <span className="text-2xl">{r.product.icon}</span>
            <span className="min-w-0 text-xs leading-tight">
              <b className="block truncate text-[13px]">{t(r.product.name)}</b>
              <span className="text-kart-muted">{t("Mandi")} {rupee(r.today)}</span> · <b>{rupee(r.kartKg)}</b>
            </span>
          </div>
        ))}
      </div>
    </Link>
  );
}
