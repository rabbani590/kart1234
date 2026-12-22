import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Grid, Hero } from "@/components/local";
import { CartBar } from "@/components/product";
import { Empty, Page } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { onePerGroup, useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";

export default function Brand() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const t = useT();
  const items = onePerGroup(useProducts().list.filter((p) => p.brand === name));
  return (
    <View style={{ flex: 1 }}>
      <Page title={t(name)}>
        {items.length ? <Hero icon={items[0].icon} over={t("Brand store")} title={t(name)} text={t("{n} products", { n: items.length })} tint={[C.mint2, C.mint]} /> : <Empty icon="🧺" title={t("Nothing here yet")} />}
        <Grid products={items} />
        <View style={{ height: 70 }} />
      </Page>
      <CartBar />
    </View>
  );
}
