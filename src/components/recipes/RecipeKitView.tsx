"use client";

import Link from "next/link";
import { DeliveryMinutes } from "@/components/location/DeliveryMinutes";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { COLLECTIONS, KITS, type Kit } from "@/lib/data/recipes";
import { itemsMrp, itemsTotal, kitGaps, kitItems, pairedProducts } from "@/lib/recipes";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useShopStock } from "@/lib/store/catalog-admin";
import { useCart } from "@/lib/store/cart";
import { SoonNote, useProducts } from "@/components/catalog/LiveShop";
import { ProductCard } from "@/components/catalog/ProductCard";
import { RecipeRow, VegMark, kitBg } from "@/components/recipes/RecipeCard";
import { ReadyMade } from "@/components/recipes/ReadyMade";
import { useAddKit } from "@/components/recipes/useAddKit";
import { RecipeVideo } from "@/components/recipes/RecipeVideo";
import type { Product } from "@/lib/types";

// One recipe kit: pick how many people, untick what you already have, add the rest in one tap.
export function RecipeKitView({ slug }: { slug: string }) {
  const all = useProducts();
  const kit = KITS.find((k) => k.slug === slug) as Kit;
  const t = useT();
  const router = useRouter();
  const addKit = useAddKit();
  const [people, setPeople] = useState(kit.serves);
  const base = useMemo(() => kitItems(kit, people, all), [kit, people, all]);
  const { missing } = kitGaps(kit, all);
  // User changes on top of the scaled list: ticked state and quantity tweaks.
  const [unticked, setUnticked] = useState<Record<number, boolean>>({});
  const isOff = (i: { id: number; optional: boolean }) => unticked[i.id] ?? i.optional; // optional ones start unticked
  const [extra, setExtra] = useState<Record<number, number>>({});
  const [added, setAdded] = useState<string | null>(null);
  const inCart = useCart((s) => Object.values(s.items).reduce((a, b) => a + b, 0));

  const items = base.map((i) => ({ ...i, qty: Math.max(1, i.qty + (extra[i.id] ?? 0)) }));
  const chosen = items.filter((i) => !isOff(i));
  const total = itemsTotal(chosen);
  const saved = itemsMrp(chosen) - total;
  const col = COLLECTIONS.find((c) => c.id === kit.collection);
  const more = KITS.filter((k) => k.collection === kit.collection && k.slug !== kit.slug);
  const pairs = pairedProducts(kit, all);

  const onPeople = (n: number) => {
    setPeople(Math.min(20, Math.max(1, n)));
    setExtra({});
  };
  const onAdd = (go: boolean) => {
    const r = addKit(chosen);
    setAdded(
      r.out.length
        ? t("{n} added, {m} out of stock", { n: r.added, m: r.out.length })
        : t("Added {n} items to your cart", { n: r.added }),
    );
    if (go) router.push("/cart");
  };

  return (
    <div className="pb-28 md:pb-8">
      <nav aria-label="Breadcrumb" className="mt-4 text-sm text-kart-muted">
        <Link href="/" className="hover:text-kart-green">{t("Home")}</Link>
        {" / "}
        <Link href="/recipes" className="hover:text-kart-green">{t("Recipes")}</Link>
        {" / "}
        <Link href={`/recipes?c=${kit.collection}`} className="hover:text-kart-green">{t(col?.name ?? "")}</Link>
      </nav>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-8">
        <div>
          <div className={`relative grid aspect-[16/9] place-items-center rounded-3xl bg-gradient-to-br ${kitBg(kit)} text-[80px] md:aspect-square md:text-[150px]`}>
            <span aria-hidden>{kit.icon}</span>
            <VegMark veg={kit.veg} className="absolute top-4 left-4 scale-125" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">{t(kit.name)}</h1>
          <p className="mt-1 text-kart-muted">{t(kit.desc)}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm font-semibold">
            {kit.minutes > 0 && <span className="rounded-lg bg-kart-offwhite px-2.5 py-1">⏱ {t("{n} min", { n: kit.minutes })}</span>}
            <span className="rounded-lg bg-kart-offwhite px-2.5 py-1">{kit.veg ? "🟢 " + t("Veg") : "🔴 " + t("Non-veg")}</span>
            {chosen.length > 0 && <DeliveryMinutes />}
          </div>

          <div className="mt-5">
            <RecipeVideo slug={kit.slug} dish={kit.name} />
          </div>

          {kit.steps.length > 0 && (
            <section className="mt-6 hidden md:block">
              <Steps kit={kit} />
            </section>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-kart-line bg-white p-3.5">
            <div>
              <p className="font-bold">{t(kit.collection === "packs" || kit.collection === "drinks" ? "How many people?" : "Cooking for")}</p>
              <p className="text-xs text-kart-muted">{t("Quantities change with the number of people")}</p>
            </div>
            <div className="flex h-10 items-center overflow-hidden rounded-lg bg-kart-green font-extrabold text-white">
              <button type="button" aria-label={t("Fewer people")} onClick={() => onPeople(people - 1)} className="h-full w-10 hover:bg-kart-green-dark">−</button>
              <span className="min-w-16 text-center text-sm" aria-live="polite">{t("{n} people", { n: people })}</span>
              <button type="button" aria-label={t("More people")} onClick={() => onPeople(people + 1)} className="h-full w-10 hover:bg-kart-green-dark">+</button>
            </div>
          </div>

          <ReadyMade slug={kit.slug} />
          <SoonNote />
          {items.length > 0 && <>
          <div className="mt-4 flex items-baseline justify-between">
            <h2 className="text-lg font-bold">{t("Ingredients")} <span className="text-sm text-kart-muted">({chosen.length}/{items.length})</span></h2>
            <button
              type="button"
              className="text-sm font-semibold text-kart-green"
              onClick={() =>
                setUnticked(Object.fromEntries(items.map((i) => [i.id, chosen.length === items.length])))
              }
            >
              {t(chosen.length === items.length ? "Untick all" : "Select all")}
            </button>
          </div>
          <p className="text-xs text-kart-muted">{t("Untick what you already have at home.")}</p>

          <ul className="mt-2 divide-y divide-kart-line rounded-2xl border border-kart-line bg-white">
            {items.map((i) => (
              <IngredientRow
                key={i.id}
                p={i.product}
                qty={i.qty}
                optional={i.optional}
                on={!isOff(i)}
                toggle={() => setUnticked((u) => ({ ...u, [i.id]: !isOff(i) }))}
                change={(d) => setExtra((e) => ({ ...e, [i.id]: (e[i.id] ?? 0) + d }))}
              />
            ))}
          </ul>
          </>}

          {missing.length > 0 && (
            <p className="mt-3 rounded-2xl bg-kart-offwhite p-3.5 text-sm text-kart-muted">
              <b className="text-kart-ink">{t("Not in our shop yet:")}</b> {missing.map((m) => t(m)).join(", ")}
            </p>
          )}

          {items.length > 0 && <div className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-30 border-t border-kart-line bg-white p-3 md:static md:mt-4 md:rounded-2xl md:border md:p-4">
            {added && (
              <p aria-live="polite" className="mb-2 text-sm font-semibold text-kart-green-dark">
                ✓ {added}{" "}
                <Link href="/cart" className="underline">{t("View cart")}</Link>
              </p>
            )}
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-lg leading-tight font-extrabold">{rupee(total)}</p>
                <p className="text-xs text-kart-muted">
                  {t("{n} items", { n: chosen.length })}
                  {saved > 0 && <span className="font-semibold text-kart-green-dark"> · {t("You save {amount}", { amount: rupee(saved) })}</span>}
                </p>
              </div>
              <button
                type="button"
                disabled={!chosen.length}
                onClick={() => onAdd(false)}
                className="h-11 rounded-xl bg-kart-green px-4 font-extrabold text-white hover:bg-kart-green-dark disabled:opacity-40"
              >
                {t("Add all to cart")}
              </button>
              {inCart > 0 && (
                <Link
                  href="/cart"
                  aria-label={t("View cart")}
                  className="relative grid size-11 shrink-0 place-items-center rounded-xl border-[1.5px] border-kart-green text-lg sm:hidden"
                >
                  🛒
                  <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-kart-green-deep px-1 text-[11px] font-bold text-white">{inCart}</span>
                </Link>
              )}
              <button
                type="button"
                disabled={!chosen.length}
                onClick={() => onAdd(true)}
                className="hidden h-11 rounded-xl border-[1.5px] border-kart-green px-4 font-bold text-kart-green disabled:opacity-40 sm:block"
              >
                {t("Add & view cart")}
              </button>
            </div>
          </div>}

          {kit.tip && (
            <p className="mt-4 rounded-2xl bg-kart-mint p-3.5 text-sm">
              <b>💡 {t("Tip:")}</b> {t(kit.tip)}
            </p>
          )}
          <section className="mt-6 md:hidden">
            <Steps kit={kit} />
          </section>
          <Link
            href={`/assistant?q=${encodeURIComponent(`${kit.name} for ${people}`)}`}
            className="mt-5 flex items-center gap-2 rounded-2xl border border-kart-line p-3.5 text-sm font-semibold hover:border-kart-green"
          >
            ✨ {t("Ask Pakkinti AI to fit this in a budget")} <span className="ml-auto text-kart-green">→</span>
          </Link>
        </div>
      </div>

      {pairs.length > 0 && <PairRow products={pairs} />}
      {more.length > 0 && <RecipeRow title="More recipes like this" kits={more} href={`/recipes?c=${kit.collection}`} />}
    </div>
  );
}

function Steps({ kit }: { kit: Kit }) {
  const t = useT();
  return (
    <>
      <h2 className="mb-2 text-lg font-bold">{t("How to make it")}</h2>
      <ol className="flex flex-col gap-2.5">
        {kit.steps.map((s, n) => (
          <li key={n} className="flex gap-3 text-[15px]">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-kart-mint text-sm font-extrabold text-kart-green-dark">{n + 1}</span>
            <span className="pt-0.5">{t(s)}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

function IngredientRow({
  p,
  qty,
  optional,
  on,
  toggle,
  change,
}: {
  p: Product;
  qty: number;
  optional: boolean;
  on: boolean;
  toggle: () => void;
  change: (d: number) => void;
}) {
  const t = useT();
  const unit = useUnit();
  const left = useShopStock(p.id);
  const out = left === 0;
  return (
    <li className={`flex items-center gap-3 p-2.5 ${on && !out ? "" : "opacity-55"}`}>
      <input
        type="checkbox"
        checked={on && !out}
        disabled={out}
        onChange={toggle}
        aria-label={t(p.name)}
        className="size-5 shrink-0 accent-kart-green"
      />
      <Link href={`/p/${p.slug}`} className="grid size-11 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl">
        {p.icon}
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {t(p.name)}
          {optional && <span className="ml-1.5 rounded bg-kart-offwhite px-1.5 py-0.5 text-[10px] font-bold text-kart-muted uppercase">{t("optional")}</span>}
        </p>
        <p className="text-xs text-kart-muted">
          {unit(p.unit)} · {rupee(p.price)}
          {out && <span className="font-bold text-red-700"> · {t("Out of stock")}</span>}
        </p>
      </div>
      <div className="flex h-8 items-center rounded-lg border border-kart-line text-sm font-bold">
        <button type="button" aria-label={t("One less")} disabled={qty <= 1} onClick={() => change(-1)} className="h-full w-7 disabled:opacity-30">−</button>
        <span className="min-w-5 text-center">{qty}</span>
        <button type="button" aria-label={t("One more")} onClick={() => change(1)} className="h-full w-7">+</button>
      </div>
      <span className="w-14 text-right text-sm font-bold">{rupee(p.price * qty)}</span>
    </li>
  );
}

function PairRow({ products }: { products: Product[] }) {
  const t = useT();
  return (
    <section className="mt-9">
      <h2 className="mb-3.5 text-xl font-bold tracking-tight">{t("Goes well with")}</h2>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
        {products.map((p) => (
          <div key={p.id} className="w-40 shrink-0 snap-start sm:w-44">
            <ProductCard p={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
