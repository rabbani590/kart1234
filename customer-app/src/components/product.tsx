// Product cards, the ADD button and the floating cart bar.
import { router } from "expo-router";
import { memo } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCart, useCartLines, useCartShop, MAX_QTY } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useProducts, useShop } from "@/lib/shop";
import { C, shadow } from "@/lib/theme";
import type { Product } from "@/lib/types";
import { FitBadge, ProteinLine } from "./fit";
import { Emoji, Icon, Txt } from "./ui";

export function AddButton({ product, big }: { product: Product; big?: boolean }) {
  const t = useT();
  const qty = useCart((s) => s.items[product.id] ?? 0);
  const setQty = useCart((s) => s.setQty);
  const h = big ? 48 : 34;
  if (!qty) {
    if (!product.inStock) {
      return (
        <View style={[a.add, { height: h, borderColor: C.line, backgroundColor: C.offwhite }]}>
          <Txt size={big ? 15 : 11} bold color={C.muted} numberOfLines={1}>{t("Sold out")}</Txt>
        </View>
      );
    }
    return (
      <Pressable onPress={() => setQty(product.id, 1)} accessibilityRole="button" accessibilityLabel={`${t("Add")} ${t(product.name)}`}
        style={({ pressed }) => [a.add, { height: h }, big && { backgroundColor: C.green }, pressed && { opacity: 0.7 }]}>
        <Txt size={big ? 17 : 14} heavy color={big ? C.white : C.green}>{t("ADD")}</Txt>
      </Pressable>
    );
  }
  const full = qty >= Math.min(MAX_QTY, product.stock);
  return (
    <View style={[a.add, a.stepper, { height: h }]}>
      <Pressable onPress={() => setQty(product.id, qty - 1)} style={a.step} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("One less")}>
        <Icon name="remove" size={big ? 22 : 17} color={C.white} />
      </Pressable>
      <Txt size={big ? 17 : 14} heavy color={C.white}>{qty}</Txt>
      <Pressable onPress={() => setQty(product.id, qty + 1)} disabled={full} style={[a.step, full && { opacity: 0.4 }]} hitSlop={6}
        accessibilityRole="button" accessibilityLabel={t("One more")}>
        <Icon name="add" size={big ? 22 : 17} color={C.white} />
      </Pressable>
    </View>
  );
}

export const ProductCard = memo(function ProductCard({ product: p, width, protein }: { product: Product; width?: number; protein?: boolean }) {
  const t = useT();
  const unit = useUnit();
  const sizes = useProducts().groups.get(p.group)?.length ?? 1;
  return (
    <View style={[a.card, width ? { width } : { flex: 1 }]}>
      <Pressable onPress={() => router.push(`/product/${p.id}`)} accessibilityRole="button" accessibilityLabel={t(p.name)}>
        <View style={[a.pic, !p.inStock && { opacity: 0.45 }]}>
          <Emoji size={52}>{p.icon}</Emoji>
          {p.discount > 0 && (
            <View style={a.off}><Txt size={10} heavy color={C.white}>{t("{n}% OFF", { n: p.discount })}</Txt></View>
          )}
        </View>
        <Txt size={13} bold numberOfLines={2} style={{ minHeight: 36, marginTop: 8 }}>{t(p.name)}</Txt>
        <Txt size={12} color={C.muted} numberOfLines={1}>
          {unit(p.unit)}{sizes > 1 ? ` · ${t("{n} sizes", { n: sizes })}` : ""}
        </Txt>
        {protein && <ProteinLine p={p} />}
        <FitBadge item={p} />
      </Pressable>
      <View style={a.buy}>
        <View>
          <Txt size={15} heavy>{rupee(p.price)}</Txt>
          {p.mrp > p.price && <Txt size={11} color={C.muted} style={{ textDecorationLine: "line-through" }}>{rupee(p.mrp)}</Txt>}
        </View>
        <View style={{ flexGrow: 1, flexBasis: 60, maxWidth: 84 }}><AddButton product={p} /></View>
      </View>
    </View>
  );
});

export function SectionTitle({ title, sub, onAll, allLabel }: { title: string; sub?: string; onAll?: () => void; allLabel?: string }) {
  const t = useT();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 16, marginBottom: 10, gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Txt size={19} heavy accessibilityRole="header">{title}</Txt>
        {sub ? <Txt size={12} color={C.muted}>{sub}</Txt> : null}
      </View>
      {onAll && (
        <Pressable onPress={onAll} hitSlop={10} accessibilityRole="button"><Txt bold color={C.green}>{allLabel ?? t("See all")}</Txt></Pressable>
      )}
    </View>
  );
}

export function ProductRow({ title, sub, products, onAll, allLabel }: { title: string; sub?: string; products: Product[]; onAll?: () => void; allLabel?: string }) {
  if (!products.length) return null;
  return (
    <View style={{ marginTop: 24 }}>
      <SectionTitle title={title} sub={sub} onAll={onAll} allLabel={allLabel} />
      <FlatList
        horizontal
        data={products.slice(0, 15)}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item }) => <ProductCard product={item} width={156} />}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingBottom: 6 }}
        initialNumToRender={4}
      />
    </View>
  );
}

/** Items in the cart, always one tap away. `aboveTabs`: the tab bar below already keeps clear of the phone's edge. */
export function CartBar({ aboveTabs }: { aboveTabs?: boolean }) {
  const t = useT();
  const bottom = useSafeAreaInsets().bottom;
  const { count, subtotal, saved, lines } = useCartLines();
  const delivery = useShop((s) => s.config?.delivery);
  const shop = useCartShop();
  if (!count) return null;
  const toFree = delivery && !shop ? delivery.freeAbove - subtotal : 0; // shops' orders always pay delivery
  return (
    <View style={[a.barWrap, { paddingBottom: aboveTabs ? 8 : bottom + 8 }]}>
      <Pressable onPress={() => router.push("/cart")} accessibilityRole="button" style={({ pressed }) => [a.bar, pressed && { opacity: 0.9 }]}>
        <View style={{ flexDirection: "row" }}>
          {lines.slice(0, 3).map(({ product }, i) => (
            <View key={product.id} style={[a.barPic, i > 0 && { marginLeft: -14 }]}><Emoji size={20}>{product.icon}</Emoji></View>
          ))}
        </View>
        <View style={{ flex: 1 }}>
          <Txt bold color={C.white}>{t(count === 1 ? "1 item" : "{n} items", { n: count })} · {rupee(subtotal)}</Txt>
          <Txt size={11} color={C.mint2} numberOfLines={1}>
            {shop ? `${shop.name} · ` : ""}{toFree > 0 ? t("Add {amount} more for free delivery", { amount: rupee(toFree) }) : saved > 0 ? t("You save {amount}", { amount: rupee(saved) }) : shop ? `${t("Delivery fee")} ${rupee(delivery?.fee ?? 25)}` : t("Free delivery")}
          </Txt>
        </View>
        <Txt size={15} heavy color={C.white}>{t("View cart")}</Txt>
        <Icon name="chevron-forward" size={18} color={C.white} />
      </Pressable>
    </View>
  );
}

const a = StyleSheet.create({
  add: { borderRadius: 10, borderWidth: 1.5, borderColor: C.green, backgroundColor: C.mint, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  stepper: { backgroundColor: C.green, flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 0 },
  step: { height: "100%", minWidth: 26, flexGrow: 0.3, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 10 },
  pic: { height: 96, borderRadius: 12, backgroundColor: C.offwhite, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  off: { position: "absolute", top: 0, left: 0, backgroundColor: C.green, borderBottomRightRadius: 10, paddingHorizontal: 7, paddingVertical: 3 },
  buy: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", marginTop: 8, minHeight: 36, gap: 4 },
  barWrap: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 12 },
  bar: { ...shadow, elevation: 6, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.greenDark, borderRadius: 16, padding: 10, paddingRight: 12 },
  barPic: { width: 36, height: 36, borderRadius: 11, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.mint2, alignItems: "center", justifyContent: "center" },
});
