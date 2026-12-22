import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FilterBar, NoMatch, useFilters } from "@/components/filters";
import { CartBar, ProductCard, ProductRow } from "@/components/product";
import { RecentlyViewed } from "@/components/recently-viewed";
import { Btn, Card, Chip, Empty, goBack, Icon, Loading, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { useLang, useT, translate } from "@/lib/i18n";
import { onePerGroup, useProducts, useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";

const RECENT = "kart-recent-searches";
const IDEAS = ["milk", "onion", "eggs", "kandipappu", "chicken", "rice", "curd", "biscuits"];

export default function Search() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const top = useSafeAreaInsets().top;
  const areaId = useShop((s) => s.areaId) ?? "";
  const { list, byId } = useProducts();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; items: Product[] } | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const text = q.trim();

  useEffect(() => {
    AsyncStorage.getItem(RECENT).then((v) => v && setRecent(JSON.parse(v)), () => {});
  }, []);

  // Results at once from the phone; the server then adds spoken names (ullipaya, arhar...).
  const local = useMemo(() => {
    const s = text.toLowerCase();
    if (!s) return [];
    return onePerGroup(list.filter((p) => [p.name, p.brand, p.subcategory, translate("te", p.name), translate("te", p.subcategory)].some((f) => f.toLowerCase().includes(s))));
  }, [list, text]);

  useEffect(() => {
    if (!text) return;
    let old = false;
    const timer = setTimeout(async () => {
      const r = await api<{ items: Product[] }>(`/api/products?limit=60&areaId=${areaId}&q=${encodeURIComponent(text)}`);
      if (old) return;
      setFound({ q: text, items: r.ok ? r.data.items : [] });
    }, 300);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [text, areaId]);

  const done = found?.q === text;
  const hits = useMemo(() => {
    const extra = done ? found!.items.map((p) => byId.get(p.id) ?? p) : [];
    return onePerGroup([...(extra.length ? extra : local), ...local]).sort((a, b) => Number(b.inStock) - Number(a.inStock));
  }, [done, found, local, byId]);
  const state = useFilters(hits);
  const { shown } = state;

  const remember = () => {
    if (text.length < 2 || !hits.length) return;
    const next = [text, ...recent.filter((x) => x !== text)].slice(0, 8);
    setRecent(next);
    void AsyncStorage.setItem(RECENT, JSON.stringify(next)).catch(() => {});
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      <View style={{ paddingTop: top + 8, paddingHorizontal: 12, paddingBottom: 10, flexDirection: "row", alignItems: "center", gap: 6, borderBottomWidth: 1, borderColor: C.line }}>
        <Pressable onPress={goBack} hitSlop={8} style={{ padding: 6 }} accessibilityRole="button" accessibilityLabel={t("Back")}><Icon name="arrow-back" size={24} /></Pressable>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: C.offwhite, borderRadius: 14, borderWidth: 1.5, borderColor: C.green, paddingHorizontal: 12, height: 48, gap: 8 }}>
          <Icon name="search" size={19} color={C.muted} />
          <TextInput value={q} onChangeText={setQ} autoFocus returnKeyType="search" onSubmitEditing={remember} onBlur={remember} autoCorrect={false}
            placeholder={t("Search in English or Telugu")} placeholderTextColor="#94A69B" accessibilityLabel={t("Search")}
            style={[{ flex: 1, minWidth: 0, fontSize: 16, color: C.ink, height: "100%" }, { outlineStyle: "none" } as object]} />
          {q ? <Pressable onPress={() => setQ("")} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Clear")}><Icon name="close-circle" size={19} color={C.muted} /></Pressable> : null}
        </View>
      </View>
      {!text ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 16, paddingBottom: 110, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 8, paddingHorizontal: 16 }}>
            <Btn small kind="soft" icon="mic-outline" style={{ flex: 1 }} title={t("Order by voice")} onPress={() => router.push("/voice")} />
            <Btn small kind="soft" icon="camera-outline" style={{ flex: 1 }} title={t("Photo of a list")} onPress={() => router.push("/scan-list")} />
          </View>
          {recent.length > 0 && <Suggest title={t("Recent searches")} items={recent} onPick={setQ} />}
          <Suggest title={t("Try searching for")} items={IDEAS} onPick={setQ} />
          <View style={{ marginTop: -10 }}><RecentlyViewed /></View>
          <ProductRow title={t("Bestsellers")} products={onePerGroup(list.filter((p) => p.tags?.includes("bestseller")))} />
        </ScrollView>
      ) : (
        <FlatList
          data={shown}
          numColumns={2}
          keyExtractor={(p) => String(p.id)}
          keyboardShouldPersistTaps="handled"
          columnWrapperStyle={{ gap: 10 }}
          contentContainerStyle={{ gap: 10, padding: 14, paddingBottom: 110 }}
          renderItem={({ item, index }) => (
            <>
              <ProductCard product={item} />
              {index === shown.length - 1 && index % 2 === 0 && <View style={{ flex: 1 }} />}
            </>
          )}
          ListHeaderComponent={
            <View style={{ gap: 10 }}>
            {hits.length > 1 && <View style={{ marginHorizontal: -14, marginTop: -10 }}><FilterBar state={state} pad={14} /></View>}
            <Card onPress={() => router.push(`/shops?q=${encodeURIComponent(text)}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12 }}>
              <Txt size={22}>🏪</Txt>
              <Txt bold style={{ flex: 1 }}>{t("Look for “{q}” in local shops", { q: text })}</Txt>
              <Icon name="chevron-forward" size={18} color={C.muted} />
            </Card>
            </View>
          }
          ListEmptyComponent={hits.length ? <NoMatch state={state} /> : done ? <Empty icon="🔍" title={t("Nothing found for “{q}”", { q: text })} text={t("Check the spelling, or try another name.")} action={t("Ask Pakkinti AI")} onAction={() => router.push(`/assistant?q=${encodeURIComponent(text)}`)} /> : <Loading />}
        />
      )}
      <CartBar />
    </View>
  );
}

function Suggest({ title, items, onPick }: { title: string; items: string[]; onPick: (q: string) => void }) {
  const t = useT();
  return (
    <View style={{ paddingHorizontal: 16, gap: 10 }}>
      <Txt size={16} heavy>{title}</Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {items.map((x) => <Chip key={x} title={t(x)} on={false} onPress={() => onPick(x)} />)}
      </View>
    </View>
  );
}
