import { View } from "react-native";
import { FarmerCard, Grid, Hero } from "@/components/local";
import { CartBar } from "@/components/product";
import { Empty, Page, Txt } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { onePerGroup, useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import { FARMS } from "@/lib/website";

export default function FarmFresh() {
  const t = useT();
  const { list } = useProducts();
  const rest = onePerGroup(list.filter((p) => p.tags?.includes("farm") && !FARMS.some((f) => f.brand === p.brand)));
  const good = [t("Picked this morning"), t("No cold storage"), t("Fair price to the farmer"), ...(FARMS.length ? [t("Know who grew it")] : [])];
  return (
    <View style={{ flex: 1 }}>
      <Page title={t("Farm fresh")}>
        <Hero icon="🌱" title={t("Local farm-fresh")} tint={["#DCFCE7", "#FFFBEB"]}
          text={t("Straight from farmers around Vuyyuru to your door. Picked or milked the same morning, and the farmer gets a fair price.")}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            {good.map((x) => <View key={x} style={{ backgroundColor: C.white, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 5 }}><Txt size={12} bold>✓ {x}</Txt></View>)}
          </View>
        </Hero>
        {FARMS.map((farm) => {
          const items = onePerGroup(list.filter((p) => p.brand === farm.brand));
          return items.length ? (
            <View key={farm.brand} style={{ gap: 10, marginTop: 8 }}>
              <FarmerCard farm={farm} />
              <Grid products={items} />
            </View>
          ) : null;
        })}
        {rest.length > 0 ? <Grid products={rest} /> : <Empty icon="🧺" title={t("Products are coming soon")} />}
        <View style={{ height: 70 }} />
      </Page>
      <CartBar />
    </View>
  );
}
