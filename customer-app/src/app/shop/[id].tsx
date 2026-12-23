import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Linking, RefreshControl, ScrollView, SectionList, View } from "react-native";
import { CartBar } from "@/components/product";
import { LunchOnShop } from "@/components/lunch";
import { RatingText, ReviewList } from "@/components/reviews";
import { ClosedNotice, OpenTag, Pic, ShopItemRow } from "@/components/shops";
import { Btn, Card, Chip, Emoji, Empty, Field, Header, Icon, Loading, Notice, Txt } from "@/components/ui";
import { translate, useT } from "@/lib/i18n";
import { useDiet } from "@/lib/diet";
import { useArea } from "@/lib/shop";
import { useShops } from "@/lib/shops";
import { C } from "@/lib/theme";
import { NOT_MEDICAL_DISH } from "@/lib/website";

/** One local shop with its own items and prices. */
export default function ShopScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const area = useArea();
  const areaId = area?.id;
  const page = useShops((s) => s.pages[id]);
  const loadShop = useShops((s) => s.loadShop);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState("");
  const [section, setSection] = useState("");
  const needs = useDiet((x) => x.needs);
  const [vegOnly, setVegOnly] = useState(false);

  const load = useCallback(async () => setError(await loadShop(id, areaId)), [id, areaId, loadShop]);
  useFocusEffect(useCallback(() => void load(), [load]));

  const lists = useMemo(() => {
    const s = q.trim().toLowerCase();
    const items = (page?.items ?? []).filter((p) => (!vegOnly || p.veg) && (!s || [p.name, p.description, translate("te", p.name)].some((x) => x.toLowerCase().includes(s))));
    const names = [...new Set([...(page?.sections ?? []), ...items.map((p) => p.subcategory)])];
    return names
      .filter((name) => !section || name === section)
      .map((name) => ({ title: name, data: items.filter((p) => p.subcategory === name).sort((a, b) => Number(b.inStock) - Number(a.inStock)) }))
      .filter((x) => x.data.length);
  }, [page, q, section, vegOnly]);

  if (!page) {
    return (
      <View style={{ flex: 1, backgroundColor: C.white }}>
        <Header title={t("Shop")} />
        {error ? <Empty icon="🏪" title={t(error)} action={t("See other shops")} onAction={() => router.replace("/shops")} /> : <Loading />}
      </View>
    );
  }
  const { shop: s, delivers } = page;
  const hasVeg = page.items.some((p) => p.veg) && page.items.some((p) => p.veg === false);
  const sections = page.sections.filter((name) => page.items.some((p) => p.subcategory === name));

  return (
    <View style={{ flex: 1, backgroundColor: C.offwhite }}>
      <Header title={s.name} sub={[s.areaName && t(s.areaName), t("About {n} minutes", { n: s.etaMinutes })].filter(Boolean).join(" · ")} />
      <SectionList
        sections={lists}
        keyExtractor={(p) => String(p.id)}
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={refreshing} colors={[C.green]} tintColor={C.green} onRefresh={async () => {
          setRefreshing(true);
          await load();
          setRefreshing(false);
        }} />}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <Card>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                <View style={{ width: 62, height: 62, borderRadius: 16, backgroundColor: C.mint, alignItems: "center", justifyContent: "center" }}><Pic photo={s.logo || s.photo} icon={s.icon} size={62} radius={16} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt size={19} heavy>{s.name}</Txt>
                  <OpenTag shop={s} />
                  <RatingText of={s} />
                  <Txt size={12} color={C.muted}>{s.allDay ? t("Open all day") : t("Open from {from} to {to}", { from: s.opensAt, to: s.closesAt })}</Txt>
                </View>
                {s.phone ? <Btn small kind="soft" icon="call" title={t("Call")} onPress={() => void Linking.openURL(`tel:${s.phone.replace(/[^\d+]/g, "")}`)} /> : null}
              </View>
              {s.about ? <Txt size={14}>{t(s.about)}</Txt> : null}
              {s.address ? <Txt size={13} color={C.muted}>📍 {s.address}</Txt> : null}
              {s.legalName ? <Txt size={12} color={C.muted}>{s.legalName}</Txt> : null}
              {s.gstin ? <Txt size={12} color={C.muted}>GSTIN: {s.gstin}</Txt> : null}
              {s.licence ? <Txt size={12} color={C.muted}>{t(s.licenceName)}: {s.licence}</Txt> : null}
            </Card>
            {error ? <Notice kind="warn">{t(error)}</Notice> : null}
            {!delivers && <><Notice kind="warn">{t("{shop} doesn't deliver to {area}.", { shop: s.name, area: t(area?.name ?? "") })}</Notice><Btn small kind="soft" title={t("Change delivery area")} onPress={() => router.push("/location")} /></>}
            {delivers && s.paused && <Notice kind="warn">{t("Deliveries to {area} are paused right now.", { area: t(area?.name ?? "") })}</Notice>}
            {delivers && !s.open && <ClosedNotice shop={s} />}
            {s.kind === "restaurant" && <LunchOnShop shopId={s.id} canStart={delivers && s.open && !s.paused} />}
            {delivers && page.items.some((p) => p.tiffin?.length) && (
              <Card onPress={() => router.push(`/daily/edit?kind=tiffin&shop=${s.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 12, borderColor: C.green }}>
                <Emoji size={30}>🍱</Emoji>
                <View style={{ flex: 1 }}><Txt size={15} bold>{t("Get this as a daily tiffin")}</Txt><Txt size={12} color={C.muted}>{t("Lunch or dinner every day. Skip or pause any day.")}</Txt></View>
                <Icon name="chevron-forward" size={18} color={C.muted} />
              </Card>
            )}
            {page.items.length > 8 && <Field label={t("Search in this shop")} value={q} onChangeText={setQ} autoCorrect={false} returnKeyType="search" />}
            {(sections.length > 1 || hasVeg) && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
                {hasVeg && <Chip title={`🟢 ${t("Veg only")}`} on={vegOnly} onPress={() => setVegOnly(!vegOnly)} />}
                {sections.length > 1 && ["", ...sections].map((name) => <Chip key={name} title={t(name || "All")} on={section === name} onPress={() => setSection(name)} />)}
              </ScrollView>
            )}
          </View>
        }
        renderSectionHeader={({ section: x }) => (x.title ? <Txt size={17} heavy style={{ marginTop: 8 }} accessibilityRole="header">{t(x.title)}</Txt> : null)}
        renderItem={({ item }) => <ShopItemRow item={item} closed={!delivers} food={s.kind !== "medical" && s.kind !== "other"} />}
        ListFooterComponent={
          <View style={{ gap: 12 }}>
            {page.items.some((p) => p.nutrition || p.sizes?.some((x) => x.nutrition)) && (
              <Txt size={12} color={C.muted}>{t("Calories and protein are typed in by the shop, for the dish as it is usually made. Dishes without them have not been filled in.")} {t(NOT_MEDICAL_DISH)}</Txt>
            )}
            {needs.length > 0 && s.kind !== "medical" && !page.items.some((p) => p.nutrition || p.sizes?.some((x) => x.nutrition)) && <Txt size={12} color={C.muted}>{t(NOT_MEDICAL_DISH)}</Txt>}
            <ReviewList kind="shop" id={s.id} />
          </View>
        }
        ListEmptyComponent={<Empty icon="🧺" title={q.trim() ? t("Nothing found for “{q}”", { q: q.trim() }) : t("Nothing here yet")} />}
      />
      <CartBar />
    </View>
  );
}
