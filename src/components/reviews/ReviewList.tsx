"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { shortDate } from "@/lib/format-date";
import { useT } from "@/lib/i18n";
import { Stars } from "./Stars";

type Review = { id: string; name: string | null; stars: number; text: string; at: number };
type Page = { rating: number; ratingCount: number; stars: Record<string, number>; reviews: Review[]; total: number };

const PAGE = 5;

/** What customers who bought it said. Shows nothing until there is a real rating. */
export function ReviewList({ kind, id }: { kind: "product" | "shop"; id: string | number }) {
  const t = useT();
  const [page, setPage] = useState<Page | null>(null);
  const [busy, setBusy] = useState(false);
  const url = `/api/${kind}s/${id}/reviews?limit=${PAGE}`;

  useEffect(() => {
    let stale = false;
    void apiFetch<Page>(url).then((r) => !stale && setPage(r.ok ? r.data : null));
    return () => {
      stale = true;
    };
  }, [url]);

  if (!page?.ratingCount) return null;
  const more = async () => {
    setBusy(true);
    const r = await apiFetch<Page>(`${url}&offset=${page.reviews.length}`);
    setBusy(false);
    if (r.ok) setPage({ ...page, reviews: [...page.reviews, ...r.data.reviews.filter((x) => !page.reviews.some((y) => y.id === x.id))] });
  };

  return (
    <section className="mt-8" aria-label={t("Ratings and reviews")}>
      <h2 className="mb-3 text-lg font-bold">{t("Ratings and reviews")}</h2>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-2xl border border-kart-line bg-white p-4">
        <div>
          <b className="block text-4xl font-extrabold">{page.rating.toFixed(1)}</b>
          <Stars n={Math.round(page.rating)} />
          <p className="mt-1 text-sm text-kart-muted">{t(page.ratingCount === 1 ? "{n} rating" : "{n} ratings", { n: page.ratingCount })}</p>
        </div>
        <ul className="min-w-48 flex-1 text-sm">
          {[5, 4, 3, 2, 1].map((n) => (
            <li key={n} className="flex items-center gap-2 py-0.5">
              <span className="w-6 text-right font-semibold tabular-nums">{n}★</span>
              <span className="h-2 max-w-72 flex-1 overflow-hidden rounded-full bg-kart-offwhite">
                <span className="block h-full rounded-full bg-kart-warn" style={{ width: `${(100 * page.stars[n]) / page.ratingCount}%` }} />
              </span>
              <span className="w-8 text-kart-muted tabular-nums">{page.stars[n]}</span>
            </li>
          ))}
        </ul>
      </div>
      <ul className="mt-2 divide-y divide-kart-line">
        {page.reviews.map((r) => (
          <li key={r.id} className="py-3">
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <Stars n={r.stars} />
              <b>{r.name ?? t("Customer")}</b>
              <span className="text-kart-muted">{shortDate(new Date(r.at).toISOString())}</span>
            </p>
            <p className="mt-1 break-words whitespace-pre-line">{r.text}</p>
          </li>
        ))}
      </ul>
      {page.reviews.length < page.total && (
        <button type="button" disabled={busy} onClick={() => void more()} className="mt-1 rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint disabled:opacity-50">
          {t("Show more reviews")}
        </button>
      )}
    </section>
  );
}
