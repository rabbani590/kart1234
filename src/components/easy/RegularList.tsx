"use client";

import { SoonNote } from "@/components/catalog/LiveShop";
import Link from "next/link";
import { useState } from "react";
import { searchProducts, onePerGroup } from "@/lib/api";
import { useCart } from "@/lib/store/cart";
import { useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { useRegularList, useRegularListHydrated } from "@/lib/store/regular-list";
import { useCatalogVersion } from "@/lib/store/catalog-admin";
import { itemsOfOrder, lastOrder, linesOf, starterList, totalOf } from "@/lib/easy";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { BigStepper } from "@/components/easy/Stepper";

// /regular-list: the monthly grocery list, saved once, added to the cart in one tap.
export function RegularList() {
  const t = useT();
  const unit = useUnit();
  useCatalogVersion();
  const ready = useRegularListHydrated();
  const ordersReady = useOrdersHydrated();
  const { items, setQty, replace, merge, markAdded, clear } = useRegularList();
  const cart = useCart((s) => s.items);
  const addMany = useCart((s) => s.addMany);
  const orders = useOrders((s) => s.orders);
  const [q, setQ] = useState("");
  const [added, setAdded] = useState(false);

  if (!ready) return <div className="h-96" />;

  const lines = linesOf(items);
  const total = totalOf(lines);
  const last = ordersReady ? lastOrder(orders) : undefined;
  const cartCount = Object.keys(cart).length;
  const results = q.trim().length > 1 ? onePerGroup(searchProducts(q)).slice(0, 6) : [];

  const addAll = () => {
    addMany(Object.fromEntries(lines.map((l) => [l.p.id, l.qty])));
    markAdded();
    setAdded(true);
  };

  const starter = starterList();
  const starters = (
    <div className="grid gap-2.5 sm:grid-cols-3">
      {Object.keys(starter).length > 0 && <button type="button" onClick={() => replace(starter)} className="rounded-2xl border-2 border-kart-green bg-kart-mint p-4 text-left hover:bg-kart-mint-2">
        <span className="text-3xl" aria-hidden>📋</span>
        <b className="mt-1 block text-lg">{t("Start with the usual monthly groceries")}</b>
        <span className="text-sm text-kart-muted">{t("Rice, dal, oil, sugar, tea, soap and more. Change anything after.")}</span>
      </button>}
      {last && (
        <button type="button" onClick={() => replace(itemsOfOrder(last))} className="rounded-2xl border border-kart-line bg-white p-4 text-left hover:border-kart-green">
          <span className="text-3xl" aria-hidden>🧾</span>
          <b className="mt-1 block text-lg">{t("Copy my last order")}</b>
          <span className="text-sm text-kart-muted">{t("{n} items", { n: last.lines.length })}</span>
        </button>
      )}
      {cartCount > 0 && (
        <button type="button" onClick={() => replace(cart)} className="rounded-2xl border border-kart-line bg-white p-4 text-left hover:border-kart-green">
          <span className="text-3xl" aria-hidden>🛒</span>
          <b className="mt-1 block text-lg">{t("Use what's in my cart")}</b>
          <span className="text-sm text-kart-muted">{t("{n} items", { n: cartCount })}</span>
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto mt-5 mb-40 max-w-3xl md:mb-12">
      <div className="rounded-3xl bg-gradient-to-br from-kart-mint to-lime-50 p-5">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">🗒️ {t("My regular list")}</h1>
        <p className="mt-1 text-[15px] text-kart-muted">
          {t("Save the groceries you buy every month. Next time, add them all to your cart with one tap.")}
        </p>
      </div>

      {!lines.length ? (
        <div className="mt-5">
          <SoonNote />
          {(Object.keys(starter).length > 0 || last || cartCount > 0) && <h2 className="mb-3 text-lg font-bold">{t("How do you want to start?")}</h2>}
          {starters}
        </div>
      ) : (
        <>
          <ul className="mt-5 divide-y divide-kart-line rounded-2xl border border-kart-line bg-white">
            {lines.map(({ p, qty }) => (
              <li key={p.id} className="flex items-center gap-3 p-3">
                <Link href={`/p/${p.slug}`} className="grid size-14 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-4xl">
                  {p.icon}
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] leading-snug font-semibold">{t(p.name)}</p>
                  <p className="text-sm text-kart-muted">
                    {unit(p.unit)} · {rupee(p.price)}
                  </p>
                </div>
                <BigStepper qty={qty} onChange={(n) => setQty(p.id, n)} />
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-kart-muted">{t("Set a number to 0 to take it off the list. Prices are today's prices.")}</p>
        </>
      )}

      <section className="mt-6">
        <h2 className="mb-2 text-lg font-bold">{t("Add something to the list")}</h2>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("Type an item, like rice or toor dal")}
          className="w-full rounded-xl border-[1.5px] border-kart-line px-4 py-3.5 text-base outline-none focus:border-kart-green"
        />
        {results.length > 0 && (
          <ul className="mt-2 divide-y divide-kart-line rounded-2xl border border-kart-line bg-white">
            {results.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-2.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-kart-offwhite text-2xl">{p.icon}</span>
                <span className="min-w-0 flex-1 text-[15px]">
                  {t(p.name)} <span className="text-kart-muted">· {unit(p.unit)} · {rupee(p.price)}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    merge({ [p.id]: (items[p.id] ?? 0) + 1 });
                    setQ("");
                  }}
                  className="rounded-xl bg-kart-green px-4 py-2.5 font-bold text-white hover:bg-kart-green-dark"
                >
                  {items[p.id] ? t("One more") : t("Add")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {lines.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2 text-sm">
          {last && (
            <button type="button" onClick={() => merge(itemsOfOrder(last))} className="rounded-xl border border-kart-line px-3.5 py-2.5 font-semibold hover:bg-kart-mint">
              + {t("Add items from my last order")}
            </button>
          )}
          {cartCount > 0 && (
            <button type="button" onClick={() => merge(cart)} className="rounded-xl border border-kart-line px-3.5 py-2.5 font-semibold hover:bg-kart-mint">
              + {t("Add what's in my cart")}
            </button>
          )}
          <button type="button" onClick={clear} className="rounded-xl px-3.5 py-2.5 font-semibold text-red-600 hover:bg-red-50">
            {t("Empty the list")}
          </button>
        </div>
      )}

      {lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-30 border-t border-kart-line bg-white p-3 md:static md:mt-6 md:rounded-2xl md:border md:p-4">
          {added ? (
            <div className="flex items-center gap-3">
              <p className="flex-1 font-bold text-kart-green-dark">✓ {t("Added {n} items to your cart", { n: lines.length })}</p>
              <Link href="/cart" className="rounded-xl bg-kart-green px-5 py-3.5 text-lg font-bold text-white hover:bg-kart-green-dark">
                {t("View cart")} ›
              </Link>
            </div>
          ) : (
            <button type="button" onClick={addAll} className="flex w-full items-center justify-between rounded-xl bg-kart-green px-5 py-4 text-lg font-extrabold text-white hover:bg-kart-green-dark">
              <span>{t("Add all {n} to cart", { n: lines.length })}</span>
              <span>{rupee(total)}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
