import { useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";
import { FilterBar, NoMatch, useFilters } from "@/components/filters";
import { Grid, Hero } from "@/components/local";
import { CartBar } from "@/components/product";
import { Empty, Page } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { onePerGroup, useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";

export default function Brand() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const t = useT();
  const { list } = useProducts();
  const items = useMemo(() => onePerGroup(list.filter((p) => p.brand === name)), [list, name]);
  const state = useFilters(items);
  return (
    <View style={{ flex: 1 }}>
      <Page title={t(name)}>
        {items.length ? <Hero icon={items[0].icon} over={t("Brand store")} title={t(name)} text={t("{n} products", { n: items.length })} tint={[C.mint2, C.mint]} /> : <Empty icon="🧺" title={t("Nothing here yet")} />}
        {items.length > 1 && <View style={{ marginHorizontal: -16 }}><FilterBar state={state} pad={16} /></View>}
        {items.length > 0 && !state.shown.length ? <NoMatch state={state} /> : <Grid products={state.shown} />}
        <View style={{ height: 70 }} />
      </Page>
      <CartBar />
    </View>
  );
}
