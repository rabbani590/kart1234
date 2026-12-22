"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { couponDiscount, couponError, type Coupon } from "@/lib/checkout/coupons";
import type { CartTotals } from "@/lib/store/cart";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";

export function CouponBox({
  applied,
  onApply,
  totals,
}: {
  applied: Coupon | null;
  onApply: (c: Coupon | null) => void;
  totals: CartTotals;
}) {
  const t = useT();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  // The store's coupons, and which ones this customer has used (each works once).
  const [coupons, setCoupons] = useState<(Coupon & { used?: boolean })[]>([]);
  const used = coupons.filter((c) => c.used).map((c) => c.code);
  useEffect(() => {
    void apiFetch<{ coupons: (Coupon & { used?: boolean })[] }>("/api/coupons").then((r) => {
      if (r.ok) setCoupons(r.data.coupons);
    });
  }, []);

  function apply(raw: string) {
    const c = coupons.find((x) => x.code === raw.trim().toUpperCase());
    if (!c) return setError(t("This coupon code isn't valid"));
    if (used.includes(c.code)) return setError(t("You have already used {code}. Each coupon works once per customer.", { code: c.code }));
    const err = couponError(c, totals);
    if (err) return setError(t(err));
    setError(null);
    setCode("");
    setShowAll(false);
    onApply(c);
  }

  // A coupon that stopped qualifying (cart changed) is dropped visibly, not silently.
  const appliedErr = applied ? couponError(applied, totals) : null;

  if (!coupons.length) return null; // the store has no offers
  return (
    <div className="rounded-2xl bg-white p-3.5">
      <h3 className="mb-2 flex items-center gap-2 text-base font-bold">🏷️ {t("Coupons and offers")}</h3>
      {applied ? (
        <div
          className={`flex items-center justify-between rounded-xl border-[1.5px] border-dashed px-3 py-2.5 ${
            appliedErr ? "border-kart-warn bg-amber-50" : "border-kart-green bg-kart-mint"
          }`}
        >
          <div className="text-sm">
            <b>{applied.code}</b>{" "}
            {appliedErr ? (
              <span className="text-amber-700">· {t(appliedErr)}</span>
            ) : (
              <span className="text-kart-green-dark">
                · {t("You save {amount}", { amount: rupee(couponDiscount(applied, totals)) })}
              </span>
            )}
          </div>
          <button type="button" onClick={() => onApply(null)} className="text-sm font-bold text-kart-muted hover:text-kart-ink">
            {t("Remove")}
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            apply(code);
          }}
          className="flex gap-2"
        >
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setError(null);
            }}
            placeholder={t("Enter coupon code")}
            aria-label={t("Coupon code")}
            className="min-w-0 flex-1 rounded-xl border-[1.5px] border-kart-line px-3 py-2 text-sm uppercase outline-none focus:border-kart-green"
          />
          <button
            type="submit"
            disabled={!code.trim()}
            className="rounded-xl px-4 text-sm font-extrabold text-kart-green hover:bg-kart-mint disabled:text-kart-muted/60 disabled:hover:bg-transparent"
          >
            {t("APPLY")}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-1.5 text-[13px] font-semibold text-red-600">
          {error}
        </p>
      )}
      {!applied && (
        <button
          type="button"
          onClick={() => setShowAll((s) => !s)}
          className="mt-2 text-[13px] font-bold text-kart-green hover:underline"
        >
          {showAll ? t("Hide offers") : t("View all {n} offers", { n: coupons.length })}
        </button>
      )}
      {showAll && !applied && (
        <ul className="mt-2 flex flex-col gap-2">
          {coupons.map((c) => {
            const err = used.includes(c.code) ? "Already used" : couponError(c, totals);
            return (
              <li key={c.code} className="flex items-center justify-between gap-2 rounded-xl bg-kart-offwhite px-3 py-2.5">
                <div className="min-w-0 text-sm">
                  <b className="block">{t(c.title)}</b>
                  <span className="text-[13px] text-kart-muted">
                    {c.code} · {t(err ?? c.description)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!!err}
                  onClick={() => apply(c.code)}
                  className="shrink-0 rounded-lg border-[1.5px] border-kart-green px-3 py-1 text-xs font-extrabold text-kart-green hover:bg-kart-green hover:text-white disabled:border-kart-line disabled:text-kart-muted/60 disabled:hover:bg-transparent"
                >
                  {t("APPLY")}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
