import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { PacketFacts } from "@/components/diet";
import { KitRow, LocalFacts } from "@/components/local";
import { AddButton, CartBar, ProductRow } from "@/components/product";
import { RecentlyViewed } from "@/components/recently-viewed";
import { ReviewList } from "@/components/reviews";
import { Card, Emoji, Empty, Header, Icon, Page, Txt } from "@/components/ui";
import { useCartLines } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { KITS } from "@/lib/recipes";
import { onePerGroup, useArea, useProducts, useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import { boughtTogether } from "@/lib/website";
import { useWishlist } from "@/lib/wishlist";

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const unit = useUnit();
  const area = useArea();
  const catName = useShop((s) => s.categories);
  const { byId, groups, list } = useProducts();
  const { count } = useCartLines();
  const p = byId.get(Number(id));
  const similar = useMemo(
    () => (p ? onePerGroup(list.filter((x) => x.category === p.category && x.group !== p.group && x.inStock)).sort((a, b) => Number(b.subcategory === p.subcategory) - Number(a.subcategory === p.subcategory)) : []),
    [list, p],
  );
  const together = useMemo(() => (p ? boughtTogether(p) : []), [p]);
  if (!p) {
    return (
      <View style={{ flex: 1, backgroundColor: C.white }}>
        <Header title={t("Product")} />
        <Empty icon="🧺" title={t("This item is no longer sold")} action={t("Continue shopping")} onAction={() => router.replace("/")} />
      </View>
    );
  }
  const sizes = groups.get(p.group) ?? [p];
  return (
    <View style={{ flex: 1 }}>
      <Page title={t(p.name)} right={<Heart id={p.id} />} sub={t(catName.find((c) => c.slug === p.category)?.name ?? "")} pad={0} bg={C.white}>
        <View style={{ height: 230, backgroundColor: C.offwhite, alignItems: "center", justifyContent: "center", opacity: p.inStock ? 1 : 0.5 }}>
          <Emoji size={130}>{p.icon}</Emoji>
        </View>
        <View style={{ paddingHorizontal: 16, gap: 10 }}>
          <View style={{ alignSelf: "flex-start", backgroundColor: C.mint, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 }}>
            <Txt size={12} bold color={C.greenDark}>⚡ {t("{n} minutes", { n: area?.etaMinutes ?? 10 })}</Txt>
          </View>
          <Txt size={22} heavy>{t(p.name)}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
            <Pressable onPress={() => router.push(`/brand/${encodeURIComponent(p.brand)}`)} hitSlop={8} accessibilityRole="link"><Txt bold color={C.green}>{t(p.brand)}</Txt></Pressable>
            <Txt color={C.muted}>· {unit(p.unit)}{p.ratingCount > 0 && ` · ★ ${p.rating.toFixed(1)} (${t(p.ratingCount === 1 ? "{n} rating" : "{n} ratings", { n: p.ratingCount.toLocaleString("en-IN") })})`}</Txt>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ flex: 1, flexDirection: "row", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
              <Txt size={26} heavy>{rupee(p.price)}</Txt>
              {p.mrp > p.price && (
                <>
                  <Txt size={15} color={C.muted} style={{ textDecorationLine: "line-through" }}>{rupee(p.mrp)}</Txt>
                  <Txt size={14} bold color={C.green}>{t("{n}% OFF", { n: p.discount })}</Txt>
                </>
              )}
            </View>
            <View style={{ width: 136 }}><AddButton product={p} big /></View>
          </View>
          {p.inStock && p.stock <= 5 && <Txt size={13} bold color={C.amber}>{t("Only {n} left", { n: p.stock })}</Txt>}

          {sizes.length > 1 && (
            <View style={{ gap: 8, marginTop: 4 }}>
              <Txt size={16} heavy>{t("Pack sizes")}</Txt>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {sizes.map((v) => (
                  <Pressable key={v.id} onPress={() => router.setParams({ id: String(v.id) })} accessibilityRole="button" accessibilityState={{ selected: v.id === p.id }}
                    style={{ borderWidth: 1.5, borderColor: v.id === p.id ? C.green : C.line, backgroundColor: v.id === p.id ? C.mint : C.white, borderRadius: 12, padding: 10, minWidth: 96, opacity: v.inStock ? 1 : 0.5 }}>
                    <Txt size={13} bold>{unit(v.unit)}</Txt>
                    <Txt size={13} color={C.muted}>{rupee(v.price)}</Txt>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          <LocalFacts product={p} />
          <Card style={{ marginTop: 4 }}>
            <Txt size={16} heavy>{t("About this item")}</Txt>
            <Txt style={{ lineHeight: 21 }}>{t(p.description)}</Txt>
          </Card>
          <PacketFacts product={p} />
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Icon name="shield-checkmark-outline" color={C.green} />
            <Txt size={13} style={{ flex: 1 }}>{t("Missing or damaged? Tell us within 48 hours. The store checks it and refunds you.")}</Txt>
          </Card>
          <ReviewList kind="product" id={p.id} />
        </View>
        <KitRow title={t("Recipes with this item")} kits={KITS.filter((k) => k.lines.some((l) => l.group === p.group)).slice(0, 10)} />
        <ProductRow title={t("Frequently bought together")} products={together} />
        <ProductRow title={t("You may also like")} products={similar} />
        <RecentlyViewed current={p.id} />
        {count > 0 && <View style={{ height: 70 }} />}
      </Page>
      <CartBar />
    </View>
  );
}

function Heart({ id }: { id: number }) {
  const t = useT();
  const on = useWishlist((s) => s.ids.includes(id));
  const toggle = useWishlist((s) => s.toggle);
  return (
    <Pressable onPress={() => toggle(id)} hitSlop={10} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={t(on ? "Remove from wishlist" : "Add to wishlist")} style={{ padding: 6 }}>
      <Icon name={on ? "heart" : "heart-outline"} size={25} color={on ? "#E53935" : C.ink} />
    </Pressable>
  );
}
