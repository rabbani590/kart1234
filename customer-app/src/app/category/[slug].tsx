import { useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";
import { CartBar, ProductCard } from "@/components/product";
import { Chip, Emoji, Empty, Header, Txt } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { onePerGroup, useProducts, useShop } from "@/lib/shop";
import { C } from "@/lib/theme";

const SORTS = [
  { id: "relevance", label: "Popular" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "discount", label: "Biggest discount" },
] as const;

export default function CategoryScreen() {
  const { slug, sub: first } = useLocalSearchParams<{ slug: string; sub?: string }>();
  const t = useT();
  const cat = useShop((s) => s.categories.find((c) => c.slug === slug));
  const { list } = useProducts();
  const [sub, setSub] = useState(first ?? "");
  const [sort, setSort] = useState<(typeof SORTS)[number]["id"]>("relevance");

  const all = useMemo(() => list.filter((p) => p.category === slug), [list, slug]);
  const subs = (cat?.subcategories ?? []).flatMap((name) => {
    const icon = all.find((p) => p.subcategory === name)?.icon;
    return icon ? [{ name, icon }] : [];
  });
  const shown = useMemo(() => {
    const items = onePerGroup(sub ? all.filter((p) => p.subcategory === sub) : all);
    if (sort === "price-asc") items.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") items.sort((a, b) => b.price - a.price);
    if (sort === "discount") items.sort((a, b) => b.discount - a.discount);
    return items.sort((a, b) => Number(b.inStock) - Number(a.inStock)); // sold out last
  }, [all, sub, sort]);

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <Header title={t(cat?.name ?? "Category")} sub={t("{n} items", { n: shown.length })} />
      <View style={{ flex: 1, flexDirection: "row" }}>
        <ScrollView style={{ flexGrow: 0, width: 84, backgroundColor: C.offwhite }} contentContainerStyle={{ paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
          {[{ name: "", icon: cat?.icon ?? "🛒" }, ...subs].map((x) => {
            const on = sub === x.name;
            return (
              <Pressable key={x.name} onPress={() => setSub(x.name)} accessibilityRole="button" accessibilityState={{ selected: on }}
                style={{ alignItems: "center", gap: 4, paddingVertical: 10, paddingHorizontal: 4, borderRightWidth: 3, borderColor: on ? C.green : "transparent", backgroundColor: on ? C.white : undefined }}>
                <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: on ? C.mint2 : C.white, alignItems: "center", justifyContent: "center" }}><Emoji size={26}>{x.icon}</Emoji></View>
                <Txt size={11} bold={on} center color={on ? C.greenDark : C.ink}>{t(x.name || "All")}</Txt>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flex: 1 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, padding: 10 }}>
            {SORTS.map((o) => <Chip key={o.id} title={t(o.label)} on={sort === o.id} onPress={() => setSort(o.id)} />)}
          </ScrollView>
          <FlatList
            data={shown}
            key={sub}
            numColumns={2}
            keyExtractor={(p) => String(p.id)}
            columnWrapperStyle={{ gap: 8 }}
            contentContainerStyle={{ gap: 8, padding: 10, paddingTop: 2, paddingBottom: 110 }}
            renderItem={({ item, index }) => (
              <>
                <ProductCard product={item} />
                {index === shown.length - 1 && index % 2 === 0 && <View style={{ flex: 1 }} />}
              </>
            )}
            ListEmptyComponent={<Empty icon="🧺" title={t("Nothing here yet")} />}
          />
        </View>
      </View>
      <CartBar />
    </View>
  );
}
