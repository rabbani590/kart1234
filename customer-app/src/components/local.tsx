// Pieces for the "only at your local Pakkinti Basket" features: festivals, farmers, mandi rates, recipe kits.
import { LinearGradient } from "expo-linear-gradient";
import { router, type Href } from "expo-router";
import { type ReactNode } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { rupee } from "@/lib/format";
import { useLang, useT } from "@/lib/i18n";
import { useMandi } from "@/lib/mandi";
import { kitBySlug } from "@/lib/recipes";
import { useShop } from "@/lib/shop";
import { C, shadow } from "@/lib/theme";
import type { Kit, Product } from "@/lib/types";
import { farmByBrand, festivalDateLabel, upcomingFestivals, type Farm, type Festival, type FestivalStatus } from "@/lib/website";
import { ProductCard, SectionTitle } from "./product";
import { KitCard } from "./recipes";
import { Emoji, Empty, Icon, Txt } from "./ui";

export type Tint = readonly [string, string];

// The website names festival colours in Tailwind classes ("from-amber-100 to-sky-50").
const TAILWIND: Record<string, string> = {
  "amber-100": "#FEF3C7", "emerald-100": "#D1FAE5", "lime-100": "#ECFCCB", "orange-100": "#FFEDD5", "pink-100": "#FCE7F3", "red-100": "#FEE2E2", "sky-100": "#E0F2FE", "yellow-100": "#FEF9C3",
  "amber-50": "#FFFBEB", "emerald-50": "#ECFDF5", "fuchsia-50": "#FDF4FF", "indigo-50": "#EEF2FF", "lime-50": "#F7FEE7", "orange-50": "#FFF7ED", "red-50": "#FEF2F2", "rose-50": "#FFF1F2", "sky-50": "#F0F9FF", "teal-50": "#F0FDFA", "yellow-50": "#FEFCE8",
};
function festivalTint(f: Festival): Tint {
  const [, from, to] = /from-(\S+) to-(\S+)/.exec(f.tint) ?? [];
  return [TAILWIND[from] ?? "#FEF3C7", TAILWIND[to] ?? C.mint];
}

/** The coloured block that opens a page or section. */
export function Hero({ icon, title, text, tint, over, children }: { icon?: string; title: string; text?: string; tint: Tint; over?: string; children?: ReactNode }) {
  return (
    <LinearGradient colors={tint} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 16, gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
        {icon && <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}><Emoji size={32}>{icon}</Emoji></View>}
        <View style={{ flex: 1, gap: 2 }}>
          {over ? <Txt size={12} bold color={C.greenDark}>{over}</Txt> : null}
          <Txt size={20} heavy accessibilityRole="header">{title}</Txt>
          {text ? <Txt size={13} color="#3E5146" style={{ lineHeight: 19 }}>{text}</Txt> : null}
        </View>
      </View>
      {children}
    </LinearGradient>
  );
}

export type Tile = { to: Href; icon: string; label: string; tint: Tint };

/** Big pictures with a short word, four in a row. */
export function Tiles({ title, tiles }: { title: string; tiles: Tile[] }) {
  const t = useT();
  const w = (useWindowDimensions().width - 32 - 30) / 4;
  return (
    <View style={{ marginTop: 24 }}>
      <SectionTitle title={title} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 16 }}>
        {tiles.map((x) => (
          <Pressable key={x.label} onPress={() => router.push(x.to)} accessibilityRole="button" style={({ pressed }) => ({ width: w, gap: 5, opacity: pressed ? 0.7 : 1 })}>
            <LinearGradient colors={x.tint} style={{ aspectRatio: 1, borderRadius: 16, alignItems: "center", justifyContent: "center" }}><Emoji size={34}>{x.icon}</Emoji></LinearGradient>
            <Txt size={11.5} bold center numberOfLines={2}>{t(x.label)}</Txt>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Shown where products go while the store has none at all. */
export function Soon() {
  const t = useT();
  const none = useShop((s) => s.loadedAt > 0 && !s.products.length);
  return none ? <Empty icon="🧺" title={t("Products are coming soon")} text={t("We're filling our shelves. Please check again soon.")} /> : null;
}

/** Product cards two in a row, for pages that already scroll. */
export function Grid({ products, protein }: { products: Product[]; protein?: boolean }) {
  const pairs = Array.from({ length: Math.ceil(products.length / 2) }, (_, i) => products.slice(i * 2, i * 2 + 2));
  return (
    <View style={{ gap: 10 }}>
      {pairs.map((pair) => (
        <View key={pair[0].id} style={{ flexDirection: "row", gap: 10 }}>
          {pair.map((p) => <ProductCard key={p.id} product={p} protein={protein} />)}
          {pair.length === 1 && <View style={{ flex: 1 }} />}
        </View>
      ))}
    </View>
  );
}

export const kitsOf = (slugs: string[]) => slugs.map(kitBySlug).filter((k): k is Kit => !!k);

export function KitRow({ title, sub, kits, onAll }: { title: string; sub?: string; kits: Kit[]; onAll?: () => void }) {
  if (!kits.length) return null;
  return (
    <View style={{ marginTop: 24 }}>
      <SectionTitle title={title} sub={sub} onAll={onAll} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
        {kits.map((k) => <KitCard key={k.slug} kit={k} width={150} />)}
      </ScrollView>
    </View>
  );
}

/** "In 3 days · 14 January" */
export function useFestivalWhen() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const left = (s: FestivalStatus) => (s.today ? t("Today") : s.daysLeft === 1 ? t("Tomorrow") : t("In {n} days", { n: s.daysLeft }));
  return { left, when: (s: FestivalStatus) => `${left(s)} · ${festivalDateLabel(s.festival, lang)}` };
}

export function FestivalHero({ status, title, children }: { status: FestivalStatus; title: string; children?: ReactNode }) {
  const t = useT();
  const { when } = useFestivalWhen();
  const f = status.festival;
  return <Hero icon={f.icon} over={when(status)} title={title} text={t(f.wish)} tint={festivalTint(f)}>{children}</Hero>;
}

/** The next festival shows up by itself a few weeks before it comes. */
export function FestivalBanner() {
  const t = useT();
  const [next] = upcomingFestivals(Date.now());
  if (!next) return null;
  return (
    <View style={{ marginTop: 24, marginHorizontal: 16 }}>
      <FestivalHero status={next} title={t("{name} specials", { name: t(next.festival.name) })}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {kitsOf(next.festival.kits).map((k) => (
            <Pressable key={k.slug} onPress={() => router.push(`/recipe/${k.slug}`)} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.white, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 8 }}>
              <Emoji size={22}>{k.icon}</Emoji><Txt size={13} bold>{t(k.name)}</Txt>
            </Pressable>
          ))}
          <Pressable onPress={() => router.push(`/festivals?f=${next.festival.id}`)} accessibilityRole="button" style={{ justifyContent: "center", backgroundColor: C.green, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 }}>
            <Txt size={13} bold color={C.white}>{t("All festival items")} ›</Txt>
          </Pressable>
        </ScrollView>
      </FestivalHero>
    </View>
  );
}

/** Who grew it. `link`: offers the page with all farmers. */
export function FarmerCard({ farm: f, link }: { farm: Farm; link?: boolean }) {
  const t = useT();
  return (
    <View style={{ flexDirection: "row", gap: 12, borderRadius: 16, borderWidth: 1, borderColor: "#BBF7D0", backgroundColor: "#F3FDF0", padding: 13 }}>
      <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}><Emoji size={30}>{f.icon}</Emoji></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt size={12} bold color={C.greenDark}>🌱 {t("Local farm-fresh")}</Txt>
        <Txt size={16} heavy>{t(f.farmer)} · {t(f.village)}</Txt>
        <Txt size={13} color={C.muted}>{t(f.grows)}</Txt>
        <Txt size={12} bold color={C.greenDark}>🕔 {t(f.picked)} · 📍 {t("{n} km from our store", { n: f.km })}</Txt>
        {link && <Pressable onPress={() => router.push("/farm-fresh")} hitSlop={6} accessibilityRole="link"><Txt size={13} bold color={C.green}>{t("Meet all our farmers")} ›</Txt></Pressable>}
      </View>
    </View>
  );
}

/** On a product's page: its farmer, and today's mandi rate for vegetables. */
export function LocalFacts({ product }: { product: Product }) {
  const t = useT();
  const farm = farmByBrand(product.brand);
  const rate = useMandi().rows.find((r) => r.group === product.group);
  return (
    <>
      {farm && <FarmerCard farm={farm} link />}
      {rate && (
        <Pressable onPress={() => router.push("/mandi")} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.offwhite, borderRadius: 16, padding: 12 }}>
          <Emoji size={24}>📊</Emoji>
          <View style={{ flex: 1 }}>
            <Txt bold>{t("Today's mandi rate")}: {rupee(rate.today)}/{t("kg")}</Txt>
            <Txt size={12} color={C.muted}>{t("Our price works out to {price} per kg", { price: rupee(rate.kartKg) })}</Txt>
          </View>
          <Icon name="chevron-forward" size={18} color={C.muted} />
        </Pressable>
      )}
    </>
  );
}

export function MandiTeaser() {
  const t = useT();
  const { rows } = useMandi();
  if (!rows.length) return null;
  return (
    <Pressable onPress={() => router.push("/mandi")} accessibilityRole="button" style={{ ...shadow, marginTop: 24, marginHorizontal: 16, backgroundColor: C.white, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Txt size={18} heavy style={{ flex: 1 }}>📊 {t("Today's mandi prices")}</Txt>
        <Txt bold color={C.green}>{t("See all")}</Txt>
      </View>
      <Txt size={12} color={C.muted}>{t("Market rate vs our price, per kg. Updated every morning.")}</Txt>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {rows.slice(0, 4).map((r) => (
          <View key={r.group} style={{ width: "48%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: C.offwhite, borderRadius: 12, padding: 8 }}>
            <Emoji size={24}>{r.product.icon}</Emoji>
            <View style={{ flex: 1 }}>
              <Txt size={12.5} bold numberOfLines={1}>{t(r.product.name)}</Txt>
              <Txt size={11.5} color={C.muted}>{t("Mandi")} {rupee(r.today)} · <Txt size={11.5} bold>{rupee(r.kartKg)}</Txt></Txt>
            </View>
          </View>
        ))}
      </View>
    </Pressable>
  );
}
