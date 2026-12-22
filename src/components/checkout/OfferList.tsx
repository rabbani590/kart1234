"use client";

import { useEffect, useState } from "react";
import { CopyCode } from "@/components/account/CopyCode";
import { apiFetch } from "@/lib/backend";
import type { Coupon } from "@/lib/checkout/coupons";
import { rupee } from "@/lib/format";
import { shortDate } from "@/lib/format-date";
import { useT } from "@/lib/i18n";

/** The coupons that work right now, as the store set them. */
export function OfferList() {
  const t = useT();
  const [coupons, setCoupons] = useState<(Coupon & { used?: boolean })[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void apiFetch<{ coupons: Coupon[] }>("/api/coupons").then((r) => (r.ok ? setCoupons(r.data.coupons) : setError(r.error)));
  }, []);

  if (error) return <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm font-semibold text-red-700">{t(error)}</p>;
  if (!coupons) return <div className="h-32 animate-pulse rounded-2xl bg-kart-offwhite" aria-label={t("Loading")} />;
  if (!coupons.length) return <p className="rounded-2xl bg-kart-offwhite p-8 text-center text-kart-muted">{t("There are no offers right now.")}</p>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {coupons.map((c) => (
        <article key={c.code} className={`flex gap-4 rounded-2xl border border-kart-line bg-white p-4 hover:shadow-kart ${c.used ? "opacity-60" : ""}`}>
          <div className="grid w-20 shrink-0 place-items-center rounded-xl bg-kart-green text-center text-white">
            <span className="text-lg leading-tight font-extrabold">
              {c.kind === "percent" ? `${c.value}%` : c.kind === "flat" ? rupee(c.value) : t("FREE")}
              <span className="block text-[11px] font-bold tracking-wide text-kart-lime">{t(c.kind === "free-delivery" ? "DELIVERY" : "OFF")}</span>
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold">{t(c.title)}</h2>
            <p className="mt-0.5 text-sm text-kart-muted">{t(c.description)}</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              {c.used ? <span className="text-sm font-bold text-kart-muted">{c.code} · {t("Already used")}</span> : <CopyCode code={c.code} />}
              {c.until && <span className="text-xs text-kart-muted">{t("Till {date}", { date: shortDate(c.until) })}</span>}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
