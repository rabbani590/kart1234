import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { BoxCard, useBoxes } from "@/components/box-card";
import { Hero } from "@/components/local";
import { card, Picture } from "@/components/picture";
import { CartBar } from "@/components/product";
import { Emoji, Empty, Header, Loading, Txt } from "@/components/ui";
import { useLang, useT } from "@/lib/i18n";
import { useProducts, useShop } from "@/lib/shop";
import { say } from "@/lib/speech";
import { C } from "@/lib/theme";

const PARTS = [
  { id: "boxes", icon: "🍱", name: "Snack boxes", tint: ["#FEF3C7", "#FFF7ED"] },
  { id: "snacks", icon: "🍌", name: "Snacks", tint: ["#ECFCCB", "#F0FDF4"] },
  { id: "stationery", icon: "✏️", name: "Pencils and books", tint: ["#E0F2FE", "#EEF2FF"] },
] as const;

/**
 * A parent and child choose snack boxes and school things together from big pictures.
 * The usual cart, login and checkout follow. Nothing about the child is asked or saved.
 */
export default function Kids() {
  const { show } = useLocalSearchParams<{ show?: string }>();
  const t = useT();
  const lang = useLang((s) => s.lang);
  const size = Math.min(110, useWindowDimensions().width * 0.22);
  const { config, loading, loadedAt, error, load } = useShop();
  const { byId } = useProducts();
  const boxes = useBoxes("kids");
  useEffect(() => void load(), [load]); // the page can be opened before the home screen

  const pick = (ids: number[] | undefined) => (ids ?? []).flatMap((id) => byId.get(id) ?? []);
  const lists = { snacks: pick(config?.boxes?.kidsLists.snacks), stationery: pick(config?.boxes?.kidsLists.stationery) };
  const parts = PARTS.filter((p) => (p.id === "boxes" ? boxes : lists[p.id]).length > 0);
  // With only one part there is nothing to choose, so it opens at once.
  const part = parts.find((p) => p.id === show) ?? (parts.length === 1 ? parts[0] : undefined);
  const pairs = <T,>(list: T[]) => Array.from({ length: Math.ceil(list.length / 2) }, (_, i) => list.slice(i * 2, i * 2 + 2));

  return (
    <View style={{ flex: 1, backgroundColor: C.offwhite }}>
      <Header title={part ? `${part.icon} ${t(part.name)}` : t("Kids corner")} sub={part ? `🔊 ${t("Tap a picture to hear its name and price.")}` : undefined} />
      <ScrollView contentContainerStyle={{ gap: 12, padding: 14, paddingBottom: 110 }}>
        {(!part || parts.length === 1) && <Hero icon="🎒" title={t("Kids corner")} text={t("Choose together with your child. A grown-up places the order.")} tint={["#FCE7F3", "#FFFBEB"]} />}
        {!parts.length && (loading || (!loadedAt && !error) ? <Loading /> : error && !config?.boxes ? (
          <Empty icon="📶" title={t("Can't load Kids corner")} text={t(error)} action={t("Try again")} onAction={() => void load(true)} />
        ) : (
          <Empty icon="🎒" title={t("Kids corner is coming soon")} text={t("We're choosing snacks and school things. Please check again soon.")} action={t("Shop by pictures")} onAction={() => router.push("/pictures")} />
        ))}
        {!part && parts.map((p) => (
          <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={t(p.name)} style={{ ...card, flex: undefined, maxWidth: "100%" }} onPress={() => {
            void say(t(p.name), lang === "te" ? "te-IN" : "en-IN");
            router.push(`/kids?show=${p.id}`);
          }}>
            <LinearGradient colors={p.tint} style={{ width: "100%", borderRadius: 16, paddingVertical: 22, alignItems: "center" }}><Emoji size={84}>{p.icon}</Emoji></LinearGradient>
            <Txt size={20} heavy center>{t(p.name)}</Txt>
          </Pressable>
        ))}
        {part?.id === "boxes" && boxes.map((b) => <BoxCard key={b.id} box={b} />)}
        {part && part.id !== "boxes" && pairs(lists[part.id]).map((pair) => (
          <View key={pair[0].id} style={{ flexDirection: "row", gap: 12 }}>{pair.map((p) => <Picture key={p.id} p={p} size={size} />)}</View>
        ))}
      </ScrollView>
      <CartBar />
    </View>
  );
}
