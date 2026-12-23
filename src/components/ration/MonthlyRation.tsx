"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BoxCard } from "@/components/boxes/BoxCard";
import { useBoxes } from "@/components/boxes/useBoxes";
import { SoonNote, useProducts } from "@/components/catalog/LiveShop";
import { SaveAsRegular } from "@/components/easy/SaveAsRegular";
import { BigStepper } from "@/components/easy/Stepper";
import { useAddKit } from "@/components/recipes/useAddKit";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { makeRation, RATION_PEOPLE, type RationLine } from "@/lib/ration";
import { availableStock, useCatalogAdmin, useCatalogHydrated } from "@/lib/store/catalog-admin";
import { useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { useRation, useRationHydrated } from "@/lib/store/ration";
import type { Product } from "@/lib/types";

const BUDGETS = [null, 2000, 3000, 5000];
const without = <T,>(o: Record<string, T>, key: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

export function MonthlyRation() {
  const t = useT();
  const unit = useUnit();
  const params = useSearchParams();
  const wish = useRation();
  const ready = useRationHydrated();
  const products = useProducts();
  const loaded = useCatalogHydrated();
  const ordersReady = useOrdersHydrated();
  const stock = useCatalogAdmin((s) => s.stock);
  const orders = useOrders((s) => s.orders);
  const addKit = useAddKit();
  const boxes = useBoxes("ration"); // baskets the store put together itself
  const [added, setAdded] = useState<string | null>(null);
  const [typing, setTyping] = useState<string | null>(null); // the budget box, while it is being typed in

  const asked = Number(params.get("people"));
  useEffect(() => {
    const s = useRation.getState();
    if (ready && Number.isInteger(asked) && asked >= 1 && asked <= 15 && asked !== s.people) s.setPeople(asked);
  }, [ready, asked]);

  if (!ready || !loaded || !ordersReady) return <div className="h-96 rounded-3xl bg-kart-offwhite" aria-hidden />;

  const { people, budget, change } = wish;
  const r = makeRation(products, (p) => availableStock(p.id, stock, orders), wish);
  const over = budget !== null && r.total > budget ? r.total - budget : 0;
  const some = r.lines.length + r.athome.length + r.left.length > 0;
  const items = Object.fromEntries(r.lines.map((l) => [l.product.id, l.qty]));
  const edit: typeof change = (f) => { change(f); setAdded(null); };

  const chip = (on: boolean) => `rounded-xl border-2 px-4 py-2.5 font-bold ${on ? "border-kart-green bg-kart-green text-white" : "border-kart-line bg-white hover:border-kart-green"}`;
  const row = (l: RationLine<Product>, home: boolean) => {
    const key = l.staple.key;
    return (
      <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-kart-line py-3 last:border-0">
        <input
          type="checkbox"
          checked={!home}
          onChange={(e) => edit((w) => ({ home: e.target.checked ? w.home.filter((k) => k !== key) : [...w.home, key], qty: without(w.qty, key), must: w.must.filter((k) => k !== key) }))}
          aria-label={t(l.product.name)}
          className="size-6 shrink-0 accent-kart-green"
        />
        <span className="text-3xl" aria-hidden>{l.product.icon}</span>
        <span className={`min-w-32 flex-1 ${home ? "text-kart-muted" : ""}`}>
          <b className={`block leading-snug ${home ? "line-through" : ""}`}>{t(l.product.name)}</b>
          <span className="block text-sm text-kart-muted">{home ? t("Already at home") : `${unit(l.product.unit)} · ${rupee(l.product.price)}`}</span>
          {!home && l.less && <span className="block text-sm font-semibold text-amber-700">{t("Less than a month's need")}</span>}
          {!home && l.choices.length > 1 && (
            <select
              aria-label={t("Change {name}", { name: t(l.staple.name) })}
              value={l.product.id}
              onChange={(e) => edit((w) => ({ choose: { ...w.choose, [key]: Number(e.target.value) }, qty: without(w.qty, key) }))}
              className="mt-1 max-w-full rounded-lg border border-kart-line bg-white px-2 py-1.5 text-sm font-semibold"
            >
              {l.choices.map((p) => <option key={p.id} value={p.id}>{t(p.name)} · {unit(p.unit)} · {rupee(p.price)}</option>)}
            </select>
          )}
        </span>
        {!home && (
          <span className="ml-auto flex items-center gap-3">
            <BigStepper qty={l.qty} max={l.stock} onChange={(n) => edit((w) => (n > 0 ? { qty: { ...w.qty, [key]: n }, choose: { ...w.choose, [key]: l.product.id } } : { home: [...w.home, key], qty: without(w.qty, key) }))} />
            <b className="w-16 text-right">{rupee(l.product.price * l.qty)}</b>
          </span>
        )}
      </li>
    );
  };

  return (
    <div className="mx-auto max-w-3xl pb-28">
      <section className="grid gap-4 rounded-3xl border border-kart-line bg-white p-4 sm:p-5">
        <div>
          <h2 className="mb-2 font-bold">{t("How many people?")}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {RATION_PEOPLE.map((n) => (
              <button key={n} type="button" aria-pressed={people === n} onClick={() => { wish.setPeople(n); setAdded(null); }} className={chip(people === n)}>{t("{n} people", { n })}</button>
            ))}
            <BigStepper qty={people} max={15} onChange={(n) => { wish.setPeople(n); setAdded(null); }} />
          </div>
        </div>
        <div>
          <h2 className="mb-2 font-bold">{t("Budget for the month")}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {BUDGETS.map((b) => (
              <button key={b ?? 0} type="button" aria-pressed={budget === b} onClick={() => { wish.setBudget(b); setTyping(null); setAdded(null); }} className={chip(budget === b)}>{b ? rupee(b) : t("No limit")}</button>
            ))}
            <label className="flex items-center gap-1 rounded-xl border-2 border-kart-line bg-white px-3 font-bold focus-within:border-kart-green">
              ₹
              <input
                inputMode="numeric"
                aria-label={t("Type your budget")}
                placeholder={t("Other")}
                value={typing ?? (budget && !BUDGETS.includes(budget) ? budget : "")}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setTyping(v);
                  wish.setBudget(Number(v) || null);
                  setAdded(null);
                }}
                className="w-20 py-2.5 outline-none"
              />
            </label>
          </div>
        </div>
      </section>

      {!some ? (
        <SoonNote always />
      ) : (
        <section className="mt-4 rounded-3xl border border-kart-line bg-white p-4 sm:p-5">
          <h2 className="text-xl font-extrabold">🛒 {t("One month for {n} people", { n: people })}</h2>
          <p className="text-sm text-kart-muted">{t("These are usual amounts for a month. Untick what you have at home and change anything you like.")}</p>
          {!r.lines.length && r.left.length > 0 && <p className="mt-3 rounded-2xl bg-amber-50 p-3 font-semibold">{t("This budget is too small for the first items. Try a bigger one.")}</p>}
          <ul className="mt-2">
            {r.lines.map((l) => row(l, false))}
            {r.athome.map((l) => row(l, true))}
          </ul>
          {(wish.home.length > 0 || Object.keys(wish.qty).length > 0 || Object.keys(wish.choose).length > 0 || wish.must.length > 0) && (
            <button type="button" onClick={() => { wish.reset(); setAdded(null); }} className="mt-2 text-sm font-bold text-kart-green-dark">↺ {t("Undo my changes")}</button>
          )}

          {r.left.length > 0 && (
            <div className="mt-4 rounded-2xl bg-amber-50 p-4">
              <h3 className="font-bold">{t("Left out to stay in your budget")}</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {r.left.map((l) => (
                  <li key={l.staple.key}>
                    <button type="button" onClick={() => edit((w) => ({ must: [...w.must, l.staple.key] }))} className="rounded-xl border border-kart-line bg-white px-3 py-2 text-sm font-semibold hover:border-kart-green">
                      {l.product.icon} {t(l.product.name)} · {rupee(l.product.price * l.qty)} <b className="text-kart-green-dark">+ {t("Add")}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {r.missing.length > 0 && (
            <div className="mt-4 rounded-2xl bg-kart-offwhite p-4">
              <h3 className="font-bold">{t("Not in our shop right now")}</h3>
              <p className="mt-1 text-sm text-kart-muted">{r.missing.map((s) => t(s.name)).join(", ")}</p>
            </div>
          )}
        </section>
      )}
      {some && (
        <>
          {added && (
            <div className="mt-3 grid gap-3">
              <p className="rounded-2xl bg-kart-mint p-3 text-center font-semibold text-kart-green-deep" role="status">
                ✅ {added}
              </p>
              <SaveAsRegular items={items} />
            </div>
          )}
          <div className="sticky bottom-20 z-10 mt-3 flex items-center gap-3 rounded-2xl bg-kart-ink p-3 text-white md:bottom-4">
            <span className="min-w-0 flex-1 text-sm">
              <b className="block text-base">{rupee(r.total)}</b>
              {over ? <span className="text-amber-300">{t("{amount} over your budget", { amount: rupee(over) })}</span> : t("{n} items. Delivery is added at checkout.", { n: r.lines.length })}
            </span>
            {added ? (
              <Link href="/cart" className="shrink-0 rounded-xl bg-kart-lime px-4 py-3 font-bold text-kart-green-deep">{t("View cart")} ›</Link>
            ) : (
              <button
                type="button"
                disabled={!r.lines.length}
                onClick={() => {
                  const { added: n, out } = addKit(r.lines.map((l) => ({ id: l.product.id, qty: l.qty })));
                  setAdded(out.length ? t("{n} items added. {m} are out of stock.", { n, m: out.length }) : t("{n} items added to your cart.", { n }));
                }}
                className="shrink-0 rounded-xl bg-kart-lime px-4 py-3 font-bold text-kart-green-deep disabled:opacity-50"
              >
                {t("Add all to cart")}
              </button>
            )}
          </div>
        </>
      )}

      {boxes.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-xl font-extrabold">{t("Baskets chosen by our store")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">{boxes.map((b) => <BoxCard key={b.id} box={b} />)}</div>
        </section>
      )}
    </div>
  );
}
