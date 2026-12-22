import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { FestivalBanner, Hero, KitRow, kitsOf, Soon } from "@/components/local";
import { CartBar, ProductRow } from "@/components/product";
import { Chip, Page } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { onePerGroup, productForGroup, useProducts, useShop } from "@/lib/shop";
import type { Product } from "@/lib/types";

const KITS = ["pooja-essentials", "varalakshmi-vratham", "vinayaka-chavithi", "karthika-deepam", "deepavali", "dasara", "maha-shivaratri", "sri-rama-navami"];
const TEMPLE = ["fresh-coconut", "banana-robusta", "betel-leaves-tamalapaku", "jasmine-flowers-malle-poolu", "camphor-karpooram", "agarbatti"];

export default function Pooja() {
  const t = useT();
  const { list, groups } = useProducts();
  const subs = useShop((s) => s.categories.find((c) => c.slug === "pooja")?.subcategories) ?? [];
  const items = list.filter((p) => p.category === "pooja");
  return (
    <View style={{ flex: 1 }}>
      <Page title={t("Pooja items")} pad={0}>
        <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
          <Hero icon="🪔" title={t("Pooja & temple items")} text={t("Fresh flowers every morning, coconuts, betel leaves, diyas and vratham kits. Everything for the pooja room and the temple visit.")} tint={["#FFEDD5", "#FFF1F2"]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {subs.map((s) => <Chip key={s} title={t(s)} on={false} onPress={() => router.push(`/category/pooja?sub=${encodeURIComponent(s)}`)} />)}
            </ScrollView>
          </Hero>
        </View>
        <Soon />
        <FestivalBanner />
        <ProductRow title={t("Temple visit basket")} products={TEMPLE.map((g) => productForGroup(groups, g)).filter((p): p is Product => !!p)} />
        <KitRow title={t("Vratham & festival pooja kits")} sub={t("All the pooja items and the prasadam in one tap")} kits={kitsOf(KITS)} onAll={() => router.push("/festivals")} />
        {subs.map((s) => <ProductRow key={s} title={t(s)} products={onePerGroup(items.filter((p) => p.subcategory === s))} />)}
        <View style={{ height: 80 }} />
      </Page>
      <CartBar />
    </View>
  );
}
