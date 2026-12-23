import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FestivalBanner, KitRow, kitsOf, MandiTeaser, Tiles, type Tile } from "@/components/local";
import { CartBar, ProductRow, SectionTitle } from "@/components/product";
import { AskKartAI, QuickCards } from "@/components/quick";
import { RationCard } from "@/components/ration-card";
import { RunningLowCard } from "@/components/running-low";
import { RecentlyViewed } from "@/components/recently-viewed";
import { ShopsNear } from "@/components/shops";
import { Btn, Emoji, Empty, Icon, Loading, Notice, Txt } from "@/components/ui";
import { useLang, useT } from "@/lib/i18n";
import { useOrders } from "@/lib/orders";
import { COLLECTIONS, KITS } from "@/lib/recipes";
import { useSession } from "@/lib/session";
import { onePerGroup, useArea, useProducts, useShop } from "@/lib/shop";
import { shopOf } from "@/lib/shops";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";

const BANNERS = [
  { title: "Order by voice", text: "Say what you need in Telugu or English.", icon: "🎙️", colors: ["#0E9F4F", "#0A7A3C"], to: "/voice" },
  { title: "Shop by pictures", text: "Tap a picture to hear its name and price.", icon: "🖼️", colors: ["#F08A24", "#C95F0A"], to: "/pictures" },
  { title: "Cook in one tap", text: "Every ingredient for biryani, pappu and more", icon: "🍛", colors: ["#7A3E9D", "#552470"], to: "/recipes" },
] as const;

const EASY: Tile[] = [
  { to: "/regular", icon: "🗒️", label: "My regular list", tint: ["#FEF3C7", "#FEFCE8"] },
  { to: "/pictures", icon: "🖼️", label: "Shop by pictures", tint: ["#E0F2FE", "#ECFEFF"] },
  { to: "/for-parents", icon: "👵", label: "Send to parents", tint: ["#FFE4E6", "#FFF7ED"] },
  { to: "/easy", icon: "🌟", label: "Easy shopping help", tint: [C.mint, "#F7FEE7"] },
];
const LOCAL: Tile[] = [
  { to: "/together", icon: "👥", label: "Order with neighbours", tint: ["#CCFBF1", C.mint] },
  { to: "/voice", icon: "🎙️", label: "Order by voice", tint: ["#D1FAE5", "#F7FEE7"] },
  { to: "/festivals", icon: "🎉", label: "Festivals", tint: ["#FEF3C7", "#FFF7ED"] },
  { to: "/farm-fresh", icon: "🌱", label: "Farm fresh", tint: ["#DCFCE7", "#F7FEE7"] },
  { to: "/pooja", icon: "🪔", label: "Pooja items", tint: ["#FFEDD5", "#FFF1F2"] },
  { to: "/mandi", icon: "📊", label: "Mandi prices", tint: ["#ECFCCB", C.mint] },
  { to: "/meal-planner", icon: "🗓️", label: "Meal planner", tint: ["#E0F2FE", "#ECFEFF"] },
  { to: "/gym", icon: "💪", label: "Gym food", tint: ["#FEE2E2", "#FFF7ED"] },
  { to: "/diet", icon: "🥗", label: "Food needs", tint: ["#D1FAE5", "#F0FDFA"] },
  { to: "/kids", icon: "🎒", label: "Kids corner", tint: ["#FCE7F3", "#FFFBEB"] },
  { to: "/khata", icon: "📒", label: "Khata", tint: ["#FEF9C3", "#FFFBEB"] },
  { to: "/family", icon: "👨‍👩‍👧", label: "Family account", tint: ["#E0E7FF", "#F0F9FF"] },
];
const PACKS = KITS.filter((k) => k.collection === "packs" || k.slug === "cool-drinks-party" || k.slug === "summer-coolers");
const FEATURED = ["andhra-chicken-curry", "chicken-biryani", "gongura-mutton", "tomato-pappu", "gutti-vankaya", "sambar", "egg-curry", "pulihora"];
const COOL = ["Soft Drinks", "Milk Drinks & Lassi", "Juices", "Ice Creams"];

export default function Home() {
  const t = useT();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const { categories, config, loading, loadedAt, error, load } = useShop();
  const { list, byId } = useProducts();
  const area = useArea();
  const picked = useShop((s) => s.areaId);
  const unread = useSession((s) => s.unread);
  const { lang, setLang } = useLang();
  const orders = useOrders((s) => s.orders);
  const [refreshing, setRefreshing] = useState(false);
  const featured = config?.promotions?.featured;

  const rows = useMemo(() => {
    const pick = (f: (p: (typeof list)[number]) => boolean) => onePerGroup(list.filter(f));
    return {
      best: pick((p) => !!p.tags?.includes("bestseller")),
      deals: pick((p) => p.discount >= 20),
      farm: pick((p) => !!p.tags?.includes("farm")),
      veg: pick((p) => p.category === "fruits-vegetables"),
      dairy: pick((p) => p.category === "dairy-breakfast"),
      cool: pick((p) => p.category === "drinks" && COOL.includes(p.subcategory)),
      snacks: pick((p) => p.category === "snacks"),
    };
  }, [list]);
  const bought = useMemo(() => {
    const ids = new Set((orders ?? []).filter((o) => o.status !== "cancelled").flatMap((o) => o.lines.map((l) => l.productId)));
    return [...ids].flatMap((id) => (shopOf(id) ? [] : (byId.get(id) ?? [])));
  }, [orders, byId]);
  const brands = useMemo(() => {
    const all = new Map<string, Product[]>();
    for (const p of list) all.set(p.brand, [...(all.get(p.brand) ?? []), p]);
    return [...all].sort((a, b) => b[1].length - a[1].length).slice(0, 12).map(([name, [first]]) => ({ name, icon: first.icon }));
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
                {picked && area ? `${t(area.name)}, ${area.pincode}` : t("Choose your village")}
              </Txt>
              <Icon name="chevron-down" size={15} color={C.white} />
            </View>
          </Pressable>
          <Pressable onPress={() => setLang(lang === "en" ? "te" : "en")} accessibilityRole="button"
            accessibilityLabel={lang === "en" ? "తెలుగులో చూడండి" : "Show in English"} style={h.round}>
            <Txt size={15} heavy color={C.greenDark}>{lang === "en" ? "తె" : "EN"}</Txt>
          </Pressable>
          <Pressable onPress={() => router.push("/help")} accessibilityRole="button" accessibilityLabel={t("Call the store")} style={h.round}>
            <Icon name="call" size={18} color={C.greenDark} />
          </Pressable>
          <Pressable onPress={() => router.push("/notifications")} accessibilityRole="button" accessibilityLabel={t("Notifications")} style={h.round}>
            <Icon name="notifications-outline" size={20} color={C.greenDark} />
            {unread > 0 && <View style={h.dot} />}
          </Pressable>
        </View>
        <View style={h.search}>
          <Pressable onPress={() => router.push("/search")} accessibilityRole="search" style={{ flex: 1, height: "100%", flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Icon name="search" size={20} color={C.muted} />
            <Txt size={15} color={C.muted} numberOfLines={1} style={{ flex: 1 }}>{t("Search milk, onions, కందిపప్పు…")}</Txt>
          </Pressable>
          <Pressable onPress={() => router.push("/voice")} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Order by voice")}><Icon name="mic" size={22} color={C.green} /></Pressable>
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} colors={[C.green]} tintColor={C.green} onRefresh={async () => {
          setRefreshing(true);
          await load(true);
          setRefreshing(false);
        }} />}
      >
        {!list.length && (loading || (!error && !loadedAt)) && <Loading />}
        {!list.length && !loading && error && (
          <Empty icon="📶" title={t("Can't load the shop")} text={t(error)} action={t("Try again")} onAction={() => void load(true)} />
        )}
        {!list.length && !loading && !error && !!loadedAt && (
          <>
            <ShopsNear />
            <Empty icon="🧺" title={t("Products are coming soon")} text={t("We're filling our shelves. Please check again soon.")} action={t("Call the store")} onAction={() => router.push("/help")} />
          </>
        )}
        {list.length > 0 && (
          <>
            <View style={{ paddingHorizontal: 16, gap: 8, marginTop: 12 }}>
              {error && <Notice kind="warn">{t("You're offline. Prices and stock may have changed.")}</Notice>}
              {config && !config.store.open && <Notice kind="warn">{t("The store is closed now. We open at {time}.", { time: config.store.opensAt })}</Notice>}
              {picked && area?.paused && <Notice kind="warn">{t("Deliveries to {area} are paused right now.", { area: t(area.name) })}</Notice>}
            </View>

            <RunningLowCard />
            <QuickCards />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={width - 44}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingTop: 12 }}>
              {BANNERS.map((b) => (
                <Pressable key={b.title} onPress={() => router.push(b.to)} accessibilityRole="button">
                  <LinearGradient colors={b.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[h.banner, { width: width - 56 }]}>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Txt size={20} heavy color={C.white}>{t(b.title)}</Txt>
                      <Txt size={13} color={C.white}>{t(b.text)}</Txt>
                      <View style={h.bannerBtn}><Txt size={13} bold>{t("Open")}</Txt></View>
                    </View>
                    <Emoji size={58}>{b.icon}</Emoji>
                  </LinearGradient>
                </Pressable>
              ))}
            </ScrollView>

            <ShopsNear />
            <Pressable onPress={() => router.push("/daily")} accessibilityRole="button" style={{ marginHorizontal: 16, marginTop: 20 }}>
              <LinearGradient colors={["#E0F2FE", C.mint]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 20, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Emoji size={36}>🥛</Emoji>
                <View style={{ flex: 1 }}>
                  <Txt size={16} heavy>{t("Milk and eggs every morning, tiffin every day")}</Txt>
                  <Txt size={13}>{t("Choose once. Skip any day. Pay at the door.")}</Txt>
                </View>
                <Icon name="chevron-forward" size={20} />
              </LinearGradient>
            </Pressable>
            {featured && <ProductRow title={(lang === "te" && featured.titleTe) || t(featured.title)} products={featured.productIds.flatMap((id) => byId.get(id) ?? [])} />}
            <Tiles title={t("Shopping made easy")} tiles={EASY} />
            <RationCard />
            <FestivalBanner />
            <Tiles title={t("Only at your local Pakkinti Basket")} tiles={LOCAL} />
            <AskKartAI />

            <View style={{ marginTop: 24 }}>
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

            <View style={{ marginTop: 24 }}>
              <SectionTitle title={`🍛 ${t("What are you cooking today?")}`} sub={t("Ready recipe kits: every ingredient in one tap")} onAll={() => router.push("/recipes")} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
                {COLLECTIONS.map((x) => (
                  <Pressable key={x.id} onPress={() => router.push(`/recipes?c=${x.id}`)} accessibilityRole="button" style={{ width: 78, gap: 5 }}>
                    <View style={[h.tile, { backgroundColor: "#FFF4E3" }]}><Emoji size={34}>{x.icon}</Emoji></View>
                    <Txt size={11.5} bold center numberOfLines={2}>{t(x.name)}</Txt>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
            <KitRow title={t("Popular curry kits")} sub={t("Andhra favourites for 4, scale to any number")} kits={kitsOf(FEATURED)} onAll={() => router.push("/recipes?c=curries")} />

            <RecentlyViewed />
            <ProductRow title={t("Order again")} products={bought} onAll={() => router.push("/again")} />
            <ProductRow title={t("Farm fresh from Vuyyuru farmers")} products={rows.farm} onAll={() => router.push("/farm-fresh")} />
            <MandiTeaser />
            <ProductRow title={t("Deals of the day")} products={rows.deals} />
            <ProductRow title={t("Bestsellers")} products={rows.best} />
            <ProductRow title={t("Cool drinks & refreshers")} products={rows.cool} onAll={() => router.push("/category/drinks")} />
            <KitRow title={t("Party & festival packs")} sub={t("House party, sudden guests, Sankranti, pooja and more")} kits={PACKS} onAll={() => router.push("/recipes?c=packs")} />

            <View style={{ marginTop: 24 }}>
              <SectionTitle title={t("Shop by brand")} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
                {brands.map((b) => (
                  <Pressable key={b.name} onPress={() => router.push(`/brand/${encodeURIComponent(b.name)}`)} accessibilityRole="button" style={{ width: 78, gap: 5 }}>
                    <View style={h.brand}><Emoji size={34}>{b.icon}</Emoji></View>
                    <Txt size={11.5} bold center numberOfLines={2}>{t(b.name)}</Txt>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            <ProductRow title={t("Fruits & Vegetables")} products={rows.veg} onAll={() => router.push("/category/fruits-vegetables")} />
            <ProductRow title={t("Dairy & Breakfast")} products={rows.dairy} onAll={() => router.push("/category/dairy-breakfast")} />
            <ProductRow title={t("Snacks & Munchies")} products={rows.snacks} onAll={() => router.push("/category/snacks")} />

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
  brand: { aspectRatio: 1, borderRadius: 39, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: "center", justifyContent: "center" },
  tile: { aspectRatio: 1, borderRadius: 16, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" },
});
