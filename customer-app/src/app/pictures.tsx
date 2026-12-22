import { router, useLocalSearchParams } from "expo-router";
import { FlatList, Pressable, useWindowDimensions, View } from "react-native";
import { Hero, Soon } from "@/components/local";
import { CartBar } from "@/components/product";
import { Emoji, Header, Icon, Txt } from "@/components/ui";
import { MAX_QTY, useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";
import { onePerGroup, useProducts, useShop } from "@/lib/shop";
import { say } from "@/lib/speech";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";

const card = { flex: 1, maxWidth: "48.5%", backgroundColor: C.white, borderRadius: 24, borderWidth: 2, borderColor: C.line, padding: 10, gap: 4, alignItems: "center" } as const;
const picture = { width: "100%", aspectRatio: 1, borderRadius: 16, backgroundColor: C.offwhite, alignItems: "center", justifyContent: "center" } as const;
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

function Picture({ p, size }: { p: Product; size: number }) {
  const t = useT();
  const unit = useUnit();
  const lang = useLang((s) => s.lang);
  const qty = useCart((s) => s.items[p.id] ?? 0);
  const setQty = useCart((s) => s.setQty);
  const big = { height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" } as const;
  const spoken = lang === "te" ? `${t(p.name)}, ${unit(p.unit)}, ${p.price} రూపాయలు` : `${p.name}, ${p.unit}, ${p.price} rupees`;
  return (
    <View style={[card, qty > 0 && { borderColor: C.green }]}>
      <Pressable onPress={() => void say(spoken, lang === "te" ? "te-IN" : "en-IN")} accessibilityRole="button" accessibilityLabel={`${spoken}. ${t("Tap to hear")}`} style={picture}>
        <Emoji size={size}>{p.icon}</Emoji>
        <View style={{ position: "absolute", top: 7, right: 7, backgroundColor: C.white, borderRadius: 99, padding: 6 }}><Icon name="volume-high" size={19} color={C.greenDark} /></View>
      </Pressable>
      <Txt size={15} bold center numberOfLines={2}>{t(p.name)}</Txt>
      <Txt size={24} heavy>{rupee(p.price)}</Txt>
      <Txt size={13} color={C.muted}>{unit(p.unit)}</Txt>
      {qty ? (
        <View style={[big, { width: "100%", flexDirection: "row", backgroundColor: C.green }]}>
          <Pressable onPress={() => setQty(p.id, qty - 1)} style={[big, { flex: 1 }]} accessibilityRole="button" accessibilityLabel={t("One less")}><Icon name="remove" size={28} color={C.white} /></Pressable>
          <Txt size={24} heavy color={C.white}>{qty}</Txt>
          <Pressable onPress={() => setQty(p.id, qty + 1)} disabled={qty >= Math.min(MAX_QTY, p.stock)} style={[big, { flex: 1 }]} accessibilityRole="button" accessibilityLabel={t("One more")}><Icon name="add" size={28} color={C.white} /></Pressable>
        </View>
      ) : (
        <Pressable onPress={() => setQty(p.id, 1)} accessibilityRole="button" accessibilityLabel={`${t("Add to cart")}: ${t(p.name)}`} style={({ pressed }) => [big, { width: "100%", borderWidth: 2, borderColor: C.green, backgroundColor: pressed ? C.mint : C.white }]}>
          <Icon name="add" size={32} color={C.green} />
        </Pressable>
      )}
    </View>
  );
}
