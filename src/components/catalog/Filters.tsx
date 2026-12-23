"use client";

// Sorting and filters over a list of products: used by category, search and brand pages.
import { useMemo, useState } from "react";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { productById, variantsOf } from "@/lib/api";
import { applyFilters, FILTER_SORTS, filterChoices, filtersOn, NO_FILTERS, type FilterChoices, type Filters, type FilterSort } from "@/lib/filters";
import { useT } from "@/lib/i18n";
import { availableStock, useCatalogAdmin, useCatalogVersion } from "@/lib/store/catalog-admin";
import { useOrders } from "@/lib/store/orders";
import { useNeeds } from "@/lib/store/diet";
import { useRatings } from "@/lib/store/ratings";
import type { Product } from "@/lib/types";

/** Whether any pack size of an item is on the shelf. Everything is, until the stock has loaded. */
function useInStock() {
  const v = useCatalogVersion();
  const stock = useCatalogAdmin((s) => s.stock);
  const orders = useOrders((s) => s.orders);
  return useMemo(
    () => (id: number) => {
      const p = v ? productById(id) : undefined;
      return !p || variantsOf(p).some((x) => availableStock(x.id, stock, orders) > 0);
    },
    [v, stock, orders],
  );
}

/** Remembers the picks and works out what to show. Picks that no longer apply (another section) are ignored. */
export function useFilters(list: Product[]) {
  const rated = useRatings((s) => s.products);
  const products = useMemo(() => list.map((p) => (rated[p.id] ? { ...p, rating: rated[p.id][0], ratingCount: rated[p.id][1] } : p)), [list, rated]);
  const [picked, setFilters] = useState<Filters>(NO_FILTERS);
  const inStock = useInStock();
  const needs = useNeeds();
  const choices = useMemo(() => filterChoices(products, inStock), [products, inStock]);
  const filters = useMemo(() => {
    const brands = picked.brands.filter((b) => choices.brands.some((x) => x.name === b));
    // The needs as they are now, also after the shopper changes them.
    return { ...picked, brands, needs: picked.needs.length ? needs : [] };
  }, [picked, choices, needs]);
  const shown = useMemo(() => applyFilters(products, filters, inStock), [products, filters, inStock]);
  return { filters, setFilters, choices, shown, needs };
}
type FilterState = ReturnType<typeof useFilters>;

const chip = (on: boolean) =>
  `shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold ${on ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line bg-white hover:border-kart-green"}`;

const nothingToPick = (c: FilterChoices) => !c.brands.length && !c.prices.length && !c.offs.length && !c.ratings.length && !c.stock && !c.protein;

export function FilterBar({ state, className = "" }: { state: FilterState; className?: string }) {
  const { filters: f, setFilters: set, choices: c } = state;
  const [open, setOpen] = useState(false);
  const t = useT();
  const on = filtersOn(f);
  if (nothingToPick(c) && !on && !state.needs.length) return null;
  const off = c.offs[0]?.off;
  return (
    <div className={`no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 ${className}`}>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={chip(on > 0)}>
        ⚙️ {t("Filters")}
        {on > 0 && <span className="ml-1.5 rounded-full bg-kart-green px-1.5 text-xs text-white">{on}</span>}
      </button>
      <select aria-label={t("Sort by")} value={f.sort} onChange={(e) => set({ ...f, sort: e.target.value as FilterSort })} className={`${chip(f.sort !== "relevance")} w-32 truncate outline-none`}>
        {FILTER_SORTS.filter((s) => s.id !== "protein" || c.protein || f.sort === "protein").map((s) => (
          <option key={s.id} value={s.id}>
            {s.id === "relevance" ? t("Sort by") : t(s.label)}
          </option>
        ))}
      </select>
      {state.needs.length > 0 && (
        <button type="button" aria-pressed={f.needs.length > 0} onClick={() => set({ ...f, needs: f.needs.length ? [] : state.needs })} className={chip(f.needs.length > 0)}>
          ✓ {t("Fits my food needs")}
        </button>
      )}
      {c.protein && (
        <button type="button" aria-pressed={f.sort === "protein"} onClick={() => set({ ...f, sort: f.sort === "protein" ? "relevance" : "protein" })} className={chip(f.sort === "protein")}>
          💪 {t("Protein per ₹10")}
        </button>
      )}
      {(c.stock || f.inStock) && (
        <button type="button" aria-pressed={f.inStock} onClick={() => set({ ...f, inStock: !f.inStock })} className={chip(f.inStock)}>
          {t("In stock")}
        </button>
      )}
      {off !== undefined && (
        <button type="button" aria-pressed={f.off > 0} onClick={() => set({ ...f, off: f.off ? 0 : off })} className={chip(f.off > 0)}>
          {t("{n}% off or more", { n: f.off || off })}
        </button>
      )}
      {c.prices.slice(0, 2).map((b) => (
        <button key={b.id} type="button" aria-pressed={f.price === b.id} onClick={() => set({ ...f, price: f.price === b.id ? "" : b.id })} className={chip(f.price === b.id)}>
          {t(b.label)}
        </button>
      ))}
      {on > 0 && (
        <button type="button" onClick={() => set({ ...NO_FILTERS, sort: f.sort })} className="shrink-0 px-2 text-sm font-bold text-kart-green">
          {t("Clear all")}
        </button>
      )}
      {open && <FilterSheet state={state} onClose={() => setOpen(false)} />}
    </div>
  );
}

function FilterSheet({ state, onClose }: { state: FilterState; onClose: () => void }) {
  const { filters: f, setFilters: set, choices: c, shown } = state;
  const t = useT();
  const toggleBrand = (b: string) => set({ ...f, brands: f.brands.includes(b) ? f.brands.filter((x) => x !== b) : [...f.brands, b] });
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(6,30,16,0.45)] md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Filters")}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-white md:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-2">
          <h2 className="text-lg font-extrabold">{t("Filters")}</h2>
          <button type="button" autoFocus aria-label={t("Close")} onClick={onClose} className="grid size-9 place-items-center rounded-full bg-kart-offwhite text-xl">
            ×
          </button>
        </div>
        <div className="grid min-h-0 gap-5 overflow-y-auto px-5 py-2">
          {(c.stock || f.inStock) && (
            <label className="flex items-center gap-2.5 font-semibold">
              <input type="checkbox" className="size-5 accent-kart-green" checked={f.inStock} onChange={(e) => set({ ...f, inStock: e.target.checked })} />
              {t("Only items in stock")}
            </label>
          )}
          {(c.prices.length > 0 || f.price) && (
            <Group title={t("Price")}>
              {c.prices.map((b) => (
                <button key={b.id} type="button" aria-pressed={f.price === b.id} onClick={() => set({ ...f, price: f.price === b.id ? "" : b.id })} className={chip(f.price === b.id)}>
                  {t(b.label)} <span className="text-kart-muted">({b.n})</span>
                </button>
              ))}
            </Group>
          )}
          {c.offs.length > 0 && (
            <Group title={t("Discount")}>
              {c.offs.map((x) => (
                <button key={x.off} type="button" aria-pressed={f.off === x.off} onClick={() => set({ ...f, off: f.off === x.off ? 0 : x.off })} className={chip(f.off === x.off)}>
                  {t("{n}% off or more", { n: x.off })} <span className="text-kart-muted">({x.n})</span>
                </button>
              ))}
            </Group>
          )}
          {c.ratings.length > 0 && (
            <Group title={t("Rating")}>
              {c.ratings.map((x) => (
                <button key={x.stars} type="button" aria-pressed={f.rating === x.stars} onClick={() => set({ ...f, rating: f.rating === x.stars ? 0 : x.stars })} className={chip(f.rating === x.stars)}>
                  ★ {t("{n} and above", { n: x.stars })} <span className="text-kart-muted">({x.n})</span>
                </button>
              ))}
            </Group>
          )}
          {c.brands.length > 0 && (
            <Group title={t("Brand")}>
              {c.brands.map((b) => (
                <button key={b.name} type="button" aria-pressed={f.brands.includes(b.name)} onClick={() => toggleBrand(b.name)} className={chip(f.brands.includes(b.name))}>
                  {t(b.name)} <span className="text-kart-muted">({b.n})</span>
                </button>
              ))}
            </Group>
          )}
        </div>
        <div className="flex gap-2 border-t border-kart-line px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
          <button type="button" onClick={() => set({ ...NO_FILTERS, sort: f.sort })} className="h-12 flex-1 rounded-xl border border-kart-line text-sm font-bold hover:bg-kart-offwhite">
            {t("Clear all")}
          </button>
          <button type="button" onClick={onClose} className="h-12 flex-[2] rounded-xl bg-kart-green font-bold text-white hover:bg-kart-green-dark">
            {t("Show {n} items", { n: shown.length })}
          </button>
        </div>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 font-bold">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

/** The products, or a way back when the filters leave nothing. */
export function FilteredGrid({ state, cols }: { state: FilterState; cols?: 4 | 5 | 6 }) {
  const t = useT();
  if (state.shown.length)
    return (
      <>
        {state.filters.needs.length > 0 && <p className="mb-3 text-sm text-kart-muted">{t("Only items whose packet facts are known and fit are shown.")}</p>}
        <ProductGrid products={state.shown} cols={cols} protein={state.filters.sort === "protein"} />
      </>
    );
  return (
    <div className="py-12 text-center">
      <div className="text-5xl">🧺</div>
      <p className="mt-3 font-bold">{t("No items match these filters")}</p>
      <button type="button" onClick={() => state.setFilters(NO_FILTERS)} className="mt-3 rounded-xl bg-kart-green px-5 py-2.5 font-bold text-white hover:bg-kart-green-dark">
        {t("Clear all")}
      </button>
    </div>
  );
}
