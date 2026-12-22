import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CartBar, ProductRow, SectionTitle } from "@/components/product";
import { KitCard } from "@/components/recipes";
import { Btn, Emoji, Empty, Icon, Loading, Notice, Txt } from "@/components/ui";
import { useLang, useT } from "@/lib/i18n";
import { KITS } from "@/lib/recipes";
import { useSession } from "@/lib/session";
import { onePerGroup, useArea, useProducts, useShop } from "@/lib/shop";
import { C } from "@/lib/theme";

const BANNERS = [
  { title: "₹100 off your first order", text: "Use code WELCOME100 on orders above ₹499", icon: "🎁", colors: ["#0E9F4F", "#0A7A3C"], to: "/categories" },
  { title: "₹50 off in Vuyyuru", text: "Use code VUYYURU50 on orders above ₹249", icon: "🛵", colors: ["#F08A24", "#C95F0A"], to: "/categories" },
  { title: "Cook in one tap", text: "Every ingredient for biryani, pappu and more", icon: "🍛", colors: ["#7A3E9D", "#552470"], to: "/recipes" },
] as const;

const FEATURED = ["andhra-chicken-curry", "chicken-biryani", "gongura-mutton", "tomato-pappu", "gutti-vankaya", "sambar", "egg-curry", "pulihora"];
const COOL = ["Soft Drinks", "Milk Drinks & Lassi", "Juices", "Ice Creams"];

export default function Home() {
  const t = useT();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const { categories, config, loading, error, load } = useShop();
  const { list } = useProducts();
  const area = useArea();
  const picked = useShop((s) => s.areaId);
  const unread = useSession((s) => s.unread);
  const { lang, setLang } = useLang();
  const [refreshing, setRefreshing] = useState(false);

  const rows = useMemo(() => {
    const pick = (f: (p: (typeof list)[number]) => boolean) => onePerGroup(list.filter(f));
    return {
      best: pick((p) => !!p.tags?.includes("bestseller")),
      deals: pick((p) => p.discount >= 20),
      farm: pick((p) => !!p.tags?.includes("farm")),
      veg: pick((p) => p.category === "fruits-vegetables"),
      dairy: pick((p) => p.category === "dairy-breakfast"),
      cool: pick((p) => p.category === "drinks" && COOL.includes(p.subcategory)),
    };
  }, [list]);

  const tile = (width - 32 - 30) / 4;

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient colors={[C.green, C.greenDark]} style={{ paddingTop: top + 8, paddingHorizontal: 16, paddingBottom: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable onPress={() => router.push("/location")} accessibilityRole="button" accessibilityLabel={t("Change delivery area")} style={{ flex: 1 }}>
            <Txt size={20} heavy color={C.white}>⚡ {t("{n} minutes", { n: area?.etaMinutes ?? 10 })}</Txt>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
              <Txt size={13} color={C.white} numberOfLines={1} style={{ flexShrink: 1 }}>
                {picked && area ? `${t(area.name)}, ${area.pincode}` : t("Choose your village or area")}
              </Txt>
              <Icon name="chevron-down" size={15} color={C.white} />
            </View>
          </Pressable>
          <Pressable onPress={() => setLang(lang === "en" ? "te" : "en")} accessibilityRole="button"
            accessibilityLabel={lang === "en" ? "తెలుగులో చూడండి" : "Show in English"} style={h.round}>
            <Txt size={15} heavy color={C.greenDark}>{lang === "en" ? "తె" : "EN"}</Txt>
          </Pressable>
          <Pressable onPress={() => router.push("/notifications")} accessibilityRole="button" accessibilityLabel={t("Notifications")} style={h.round}>
            <Icon name="notifications-outline" size={20} color={C.greenDark} />
            {unread > 0 && <View style={h.dot} />}
          </Pressable>
        </View>
        <Pressable onPress={() => router.push("/search")} accessibilityRole="search" style={h.search}>
          <Icon name="search" size={20} color={C.muted} />
          <Txt size={15} color={C.muted} numberOfLines={1} style={{ flex: 1 }}>{t("Search milk, onions, కందిపప్పు…")}</Txt>
        </Pressable>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} colors={[C.green]} tintColor={C.green} onRefresh={async () => {
          setRefreshing(true);
          await load(true);
          setRefreshing(false);
        }} />}
      >
        {!list.length && (loading || !error) && <Loading />}
        {!list.length && !loading && error && (
          <Empty icon="📶" title={t("Can't load the shop")} text={t(error)} action={t("Try again")} onAction={() => void load(true)} />
        )}
        {list.length > 0 && (
          <>
            <View style={{ paddingHorizontal: 16, gap: 8, marginTop: 12 }}>
              {error && <Notice kind="warn">{t("You're offline. Prices and stock may have changed.")}</Notice>}
              {config && !config.store.open && <Notice kind="warn">{t("The store is closed now. We open at {time}.", { time: config.store.opensAt })}</Notice>}
              {picked && area?.paused && <Notice kind="warn">{t("Deliveries to {area} are paused right now.", { area: t(area.name) })}</Notice>}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={width - 44}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingTop: 4 }}>
              {BANNERS.map((b) => (
                <Pressable key={b.title} onPress={() => router.push(b.to)} accessibilityRole="button">
                  <LinearGradient colors={b.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[h.banner, { width: width - 56 }]}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Txt size={20} heavy color={C.white}>{t(b.title)}</Txt>
                      <Txt size={13} color={C.white}>{t(b.text)}</Txt>
                      <View style={h.bannerBtn}><Txt size={13} bold>{t("Shop now")}</Txt></View>
                    </View>
                    <Emoji size={58}>{b.icon}</Emoji>
                  </LinearGradient>
                </Pressable>
              ))}
            </ScrollView>

            <View style={{ marginTop: 22 }}>
              <SectionTitle title={t("Shop by category")} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 16 }}>
                {categories.filter((c) => c.productCount > 0).map((c) => (
                  <Pressable key={c.slug} onPress={() => router.push(`/category/${c.slug}`)} accessibilityRole="button" style={{ width: tile, gap: 5 }}>
                    <View style={h.tile}><Emoji size={34}>{c.icon}</Emoji></View>
                    <Txt size={11.5} bold center numberOfLines={2}>{t(c.name)}</Txt>
                  </Pressable>
                ))}
              </View>
            </View>

            <ProductRow title={t("Bestsellers")} products={rows.best} />

            <View style={{ marginTop: 24 }}>
              <SectionTitle title={`🍛 ${t("What are you cooking today?")}`} sub={t("Ready recipe kits: every ingredient in one tap")} onAll={() => router.push("/recipes")} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
                {FEATURED.map((slug) => KITS.find((k) => k.slug === slug)).map((k) => k && <KitCard key={k.slug} kit={k} width={150} />)}
              </ScrollView>
            </View>

            <ProductRow title={t("Farm fresh from Vuyyuru farmers")} products={rows.farm} />
            <ProductRow title={t("Deals of the day")} products={rows.deals} />
            <ProductRow title={t("Fruits & Vegetables")} products={rows.veg} onAll={() => router.push("/category/fruits-vegetables")} />
            <ProductRow title={t("Dairy & Breakfast")} products={rows.dairy} onAll={() => router.push("/category/dairy-breakfast")} />
            <ProductRow title={t("Cool drinks & refreshers")} products={rows.cool} onAll={() => router.push("/category/drinks")} />

            <View style={{ padding: 16, paddingTop: 28 }}>
              <Btn kind="soft" icon="call-outline" title={t("Need help? Call the store")} onPress={() => router.push("/help")} />
            </View>
          </>
        )}
      </ScrollView>
      <CartBar aboveTabs />
    </View>
  );
}

const h = StyleSheet.create({
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.white, alignItems: "center", justifyContent: "center" },
  dot: { position: "absolute", top: 8, right: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: "#E53935", borderWidth: 1.5, borderColor: C.white },
  search: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.white, borderRadius: 14, paddingHorizontal: 14, height: 48, marginTop: 12 },
  banner: { borderRadius: 20, padding: 18, flexDirection: "row", alignItems: "center", minHeight: 148 },
  bannerBtn: { alignSelf: "flex-start", backgroundColor: C.white, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, marginTop: 8 },
  tile: { aspectRatio: 1, borderRadius: 16, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" },
});
