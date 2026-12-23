// Sorting and filters over a list of products: category, search and brand pages. The rules are the website's.
import { useMemo, useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useDiet } from "@/lib/diet";
import { useT } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { applyFilters, FILTER_SORTS, filterChoices, filtersOn, NO_FILTERS, type Filters } from "@/lib/website";
import { Btn, Chip, Empty, Sheet, Txt } from "./ui";

/** Remembers the picks and works out what to show. `list` has one card per item, sold out only when every size is. */
export function useFilters(list: Product[]) {
  const [picked, setFilters] = useState<Filters>(NO_FILTERS);
  const inStock = useMemo(() => {
    const left = new Set(list.filter((p) => p.inStock).map((p) => p.id));
    return (id: number) => left.has(id);
  }, [list]);
  const choices = useMemo(() => filterChoices(list, inStock), [list, inStock]);
  // Brands picked in another section don't count here.
  // The needs count as they are now, also after the customer changes them.
  const needs = useDiet((s) => s.needs);
  const filters = useMemo(() => ({ ...picked, brands: picked.brands.filter((b) => choices.brands.some((x) => x.name === b)), needs: picked.needs.length ? needs : [] }), [picked, choices, needs]);
  const shown = useMemo(() => applyFilters(list, filters, inStock).sort((a, b) => Number(b.inStock) - Number(a.inStock)), [list, filters, inStock]);
  return { filters, setFilters, choices, shown };
}
type State = ReturnType<typeof useFilters>;

export function FilterBar({ state, pad = 10 }: { state: State; pad?: number }) {
  const t = useT();
  const { filters: f, setFilters: set, choices: c } = state;
  const needs = useDiet((s) => s.needs);
  const [open, setOpen] = useState<"filters" | "sort" | null>(null);
  const on = filtersOn(f);
  const off = c.offs[0]?.off;
  const any = c.brands.length || c.prices.length || c.offs.length || c.ratings.length || c.stock || c.protein || needs.length;
  if (!any && !on) return null;
  const sort = FILTER_SORTS.find((s) => s.id === f.sort)!;
  // Sorting by protein needs an item whose protein is known; the food needs filter needs food needs.
  const sorts = FILTER_SORTS.filter((s) => s.id !== "protein" || c.protein);
  const fit = f.needs.length > 0;
  const setFit = () => set({ ...f, needs: fit ? [] : needs });
  const clear = () => set({ ...NO_FILTERS, sort: f.sort });
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, padding: pad }}>
        <Chip title={`⚙️ ${t("Filters")}${on ? ` (${on})` : ""}`} on={on > 0} onPress={() => setOpen("filters")} />
        <Chip title={`↕ ${t(f.sort === "relevance" ? "Sort by" : sort.label)}`} on={f.sort !== "relevance"} onPress={() => setOpen("sort")} />
        {(c.stock || f.inStock) && <Chip title={t("In stock")} on={f.inStock} onPress={() => set({ ...f, inStock: !f.inStock })} />}
        {(needs.length > 0 || fit) && <Chip title={`🥗 ${t("Fits my food needs")}`} on={fit} onPress={setFit} />}
        {off !== undefined && <Chip title={t("{n}% off or more", { n: f.off || off })} on={f.off > 0} onPress={() => set({ ...f, off: f.off ? 0 : off })} />}
        {c.prices.slice(0, 2).map((b) => <Chip key={b.id} title={t(b.label)} on={f.price === b.id} onPress={() => set({ ...f, price: f.price === b.id ? "" : b.id })} />)}
        {on > 0 && <Chip title={`✕ ${t("Clear all")}`} on={false} onPress={clear} />}
      </ScrollView>
      <Sheet open={open === "sort"} title={t("Sort by")} onClose={() => setOpen(null)}>
        {sorts.map((s) => <Btn key={s.id} kind={s.id === f.sort ? "soft" : "plain"} title={t(s.label)} onPress={() => { set({ ...f, sort: s.id }); setOpen(null); }} />)}
      </Sheet>
      <Sheet open={open === "filters"} title={t("Filters")} onClose={() => setOpen(null)}
        footer={
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Btn kind="plain" style={{ flex: 1 }} title={t("Clear all")} onPress={clear} />
            <Btn style={{ flex: 1.6 }} title={t("Show {n} items", { n: state.shown.length })} onPress={() => setOpen(null)} />
          </View>
        }>
        {(c.stock || f.inStock) && <Group title={t("Stock")}><Chip title={t("Only items in stock")} on={f.inStock} onPress={() => set({ ...f, inStock: !f.inStock })} /></Group>}
        {c.prices.length > 0 && (
          <Group title={t("Price")}>{c.prices.map((b) => <Chip key={b.id} title={`${t(b.label)} (${b.n})`} on={f.price === b.id} onPress={() => set({ ...f, price: f.price === b.id ? "" : b.id })} />)}</Group>
        )}
        {c.offs.length > 0 && (
          <Group title={t("Discount")}>{c.offs.map((x) => <Chip key={x.off} title={`${t("{n}% off or more", { n: x.off })} (${x.n})`} on={f.off === x.off} onPress={() => set({ ...f, off: f.off === x.off ? 0 : x.off })} />)}</Group>
        )}
        {c.ratings.length > 0 && (
          <Group title={t("Rating")}>{c.ratings.map((x) => <Chip key={x.stars} title={`★ ${t("{n} and above", { n: x.stars })} (${x.n})`} on={f.rating === x.stars} onPress={() => set({ ...f, rating: f.rating === x.stars ? 0 : x.stars })} />)}</Group>
        )}
        {c.brands.length > 0 && (
          <Group title={t("Brand")}>{c.brands.map((b) => <Chip key={b.name} title={`${t(b.name)} (${b.n})`} on={f.brands.includes(b.name)} onPress={() => set({ ...f, brands: f.brands.includes(b.name) ? f.brands.filter((x) => x !== b.name) : [...f.brands, b.name] })} />)}</Group>
        )}
      </Sheet>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8, marginBottom: 6 }}>
      <Txt bold>{title}</Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>
    </View>
  );
}

/** Shown instead of the products when the filters leave none. */
export function NoMatch({ state }: { state: State }) {
  const t = useT();
  return <Empty icon="🧺" title={t("No items match these filters")} action={t("Clear all")} onAction={() => state.setFilters(NO_FILTERS)} />;
}
