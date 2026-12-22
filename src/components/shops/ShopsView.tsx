"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ShopCard } from "@/components/shops/ShopCard";
import { useShopList } from "@/components/shops/useShopList";
import { useLocation } from "@/lib/store/location";
import { useT } from "@/lib/i18n";

// Pick a town, see the shops that deliver there, open one.
export function ShopsView() {
  return <ShopsList kind={useSearchParams().get("kind") ?? ""} />;
}

/** Also what the page shows before the address is read, so it is never blank. */
export function ShopsList({ kind = "" }: { kind?: string }) {
  const t = useT();
  const router = useRouter();
  const area = useLocation((s) => s.area);
  const pickArea = useLocation((s) => s.setOpen);
  const [q, setQ] = useState("");
  const { data, error, loading, retry } = useShopList({ kind, q: q.trim() });
  const setKind = (id: string) => router.replace(id ? `/shops?kind=${id}` : "/shops", { scroll: false });

  return (
    <div className="mt-5">
      <h1 className="text-2xl font-extrabold tracking-tight">{t("Local shops")}</h1>
      <button
        type="button"
        onClick={() => pickArea(true)}
        aria-haspopup="dialog"
        className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-kart-mint px-4 py-3 text-left hover:bg-kart-mint-2 sm:w-auto sm:min-w-80"
      >
        <span className="text-2xl" aria-hidden>📍</span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block text-[13px] text-kart-muted">{t("Shops that deliver to")}</span>
          <b className="block text-base sm:text-lg">{area.name === area.city ? t(area.name) : `${t(area.name)}, ${t(area.city)}`}</b>
        </span>
        <span className="shrink-0 font-bold text-kart-green">{t("Change")}</span>
      </button>

      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("Search a shop or an item")}
        aria-label={t("Search a shop or an item")}
        className="mt-3 h-12 w-full rounded-xl border-[1.5px] border-kart-line px-4 outline-none focus:border-kart-green"
      />

      {data && data.kinds.length > 0 && (
        <div role="group" aria-label={t("Type of shop")} className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          {[{ id: "", name: "All shops", icon: "🏪" }, ...data.kinds].map((k) => (
            <button
              key={k.id}
              type="button"
              aria-pressed={kind === k.id}
              onClick={() => setKind(k.id)}
              className={`shrink-0 rounded-full border-[1.5px] px-3.5 py-2 text-sm font-bold ${
                kind === k.id ? "border-kart-green bg-kart-green text-white" : "border-kart-line hover:border-kart-green"
              }`}
            >
              {k.icon} {t(k.name)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4" aria-busy={loading}>
        {error ? (
          <div role="alert" className="rounded-2xl bg-red-50 p-5 text-center">
            <p className="font-semibold text-red-700">{t(error)}</p>
            <button type="button" onClick={retry} className="mt-3 rounded-xl bg-kart-green px-5 py-2.5 font-bold text-white">{t("Try again")}</button>
          </div>
        ) : !data ? (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-kart-offwhite" />)}
          </div>
        ) : data.shops.length ? (
          <div className={`grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60" : ""}`}>
            {data.shops.map((s) => <ShopCard key={s.id} shop={s} />)}
          </div>
        ) : (
          <div className="rounded-3xl bg-kart-offwhite px-5 py-12 text-center">
            <div className="text-6xl" aria-hidden>🏪</div>
            <b className="mt-2 block text-lg">
              {q.trim() ? t("No shop here has “{q}”", { q: q.trim() }) : t("No local shops deliver to {area} yet", { area: t(area.name) })}
            </b>
            <p className="mt-1 text-kart-muted">{q.trim() ? t("Try another word, or see all shops.") : t("Pick another town, or shop from Pakkinti Basket meanwhile.")}</p>
            {(q || kind) && (
              <button
                type="button"
                onClick={() => {
                  setQ("");
                  if (kind) setKind("");
                }}
                className="mt-4 rounded-xl bg-kart-green px-5 py-2.5 font-bold text-white"
              >
                {t("See all shops")}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
