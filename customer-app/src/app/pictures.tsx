import { router, useLocalSearchParams } from "expo-router";
import { FlatList, Pressable, useWindowDimensions, View } from "react-native";
import { Hero, Soon } from "@/components/local";
import { card, Picture, picture } from "@/components/picture";
import { CartBar } from "@/components/product";
import { Emoji, Header, Txt } from "@/components/ui";
import { useLang, useT } from "@/lib/i18n";
import { onePerGroup, useProducts, useShop } from "@/lib/shop";
import { say } from "@/lib/speech";
import { C } from "@/lib/theme";

const list = { numColumns: 2, columnWrapperStyle: { gap: 12 }, contentContainerStyle: { gap: 12, padding: 14, paddingBottom: 110 } };

/** Shop by big pictures and few words: tap a picture to hear its name and price. */
export default function Pictures() {
  const { c } = useLocalSearchParams<{ c?: string }>();
  const t = useT();
  const lang = useLang((s) => s.lang);
  const size = Math.min(110, useWindowDimensions().width * 0.22);
  const categories = useShop((s) => s.categories);
  const { list: products } = useProducts();
  const cat = categories.find((x) => x.slug === c);

  return (
    <View style={{ flex: 1, backgroundColor: C.offwhite }}>
      <Header title={cat ? `${cat.icon} ${t(cat.name)}` : t("Shop by pictures")} sub={cat ? `🔊 ${t("Tap a picture to hear its name and price.")}` : undefined} />
      {cat ? (
        <FlatList {...list} key="products" data={onePerGroup(products.filter((p) => p.category === c && p.inStock))} keyExtractor={(p) => String(p.id)} renderItem={({ item }) => <Picture p={item} size={size} />} />
      ) : (
        <FlatList {...list} key="categories" data={categories.filter((x) => x.productCount > 0)} keyExtractor={(x) => x.slug} ListEmptyComponent={<Soon />}
          ListHeaderComponent={<Hero icon="🖼️" title={t("Shop by pictures")} text={`🔊 ${t("Tap a picture to hear its name and price.")}`} tint={["#E0F2FE", "#ECFEFF"]} />}
          renderItem={({ item }) => (
            <Pressable onPress={() => {
              void say(t(item.name), lang === "te" ? "te-IN" : "en-IN");
              router.push(`/pictures?c=${item.slug}`);
            }} accessibilityRole="button" style={card}>
              <View style={picture}><Emoji size={size}>{item.icon}</Emoji></View>
              <Txt size={17} bold center>{t(item.name)}</Txt>
            </Pressable>
          )} />
      )}
      <CartBar />
    </View>
  );
}
