import { router } from "expo-router";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CartBar } from "@/components/product";
import { Btn, Emoji, Empty, Icon, Loading, Txt } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";

export default function Categories() {
  const t = useT();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const { categories, error, load, loadedAt } = useShop();
  const filled = categories.filter((c) => c.productCount > 0);
  const w = (width - 32 - 24) / 3;
  return (
    <View style={{ flex: 1, backgroundColor: C.offwhite }}>
      <View style={{ paddingTop: top + 12, padding: 16, flexDirection: "row", alignItems: "center", backgroundColor: C.white }}>
        <Txt size={24} heavy style={{ flex: 1 }} accessibilityRole="header">{t("All categories")}</Txt>
        <Pressable onPress={() => router.push("/search")} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Search")}><Icon name="search" size={24} /></Pressable>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 12, backgroundColor: C.white }}>
        <Btn small kind="soft" title={`🍛 ${t("Recipes")}: ${t("What are you cooking today?")}`} onPress={() => router.push("/recipes")} />
      </View>
      <ScrollView contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 12, padding: 16, paddingBottom: 110 }}>
        {!filled.length && <View style={{ flex: 1 }}>{error ? <Empty icon="📶" title={t("Can't load the shop")} text={t(error)} action={t("Try again")} onAction={() => void load(true)} /> : loadedAt ? <Empty icon="🧺" title={t("Our own shelves are being filled")} text={t("Pakkinti Basket's groceries will show here soon.")} action={t("Shops near you")} onAction={() => router.push("/shops")} /> : <Loading />}</View>}
        {filled.map((c) => (
          <Pressable key={c.slug} onPress={() => router.push(`/category/${c.slug}`)} accessibilityRole="button"
            style={({ pressed }) => ({ width: w, backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 10, gap: 6, alignItems: "center", opacity: pressed ? 0.7 : 1 })}>
            <View style={{ width: "100%", height: 74, borderRadius: 14, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" }}><Emoji size={42}>{c.icon}</Emoji></View>
            <Txt size={13} bold center numberOfLines={3} style={{ minHeight: 34 }}>{t(c.name)}</Txt>
            <Txt size={11} color={C.muted}>{t("{n} items", { n: c.productCount })}</Txt>
          </Pressable>
        ))}
      </ScrollView>
      <CartBar aboveTabs />
    </View>
  );
}
