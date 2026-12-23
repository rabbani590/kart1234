// Local shops: the row on the home screen, shop cards, a shop's items, and the "Start a new cart?" question.
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { photoSrc } from "@/lib/api";
import { useCart, useCartLines, useCartShop } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useArea } from "@/lib/shop";
import { shopOf, useShops, type LocalShop } from "@/lib/shops";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";
import { hasOptions, nutritionLine, splitAddons } from "@/lib/website";
import { FitBadge } from "./fit";
import { ChooseButton } from "./options";
import { AddButton, SectionTitle } from "./product";
import { Btn, Emoji, Notice, Sheet, Txt } from "./ui";
import { RatingText } from "./reviews";
import { VegMark } from "./veg-mark";

/** Shops that deliver to the picked village, loaded again each time the screen opens. */
export function useNearShops() {
  const areaId = useArea()?.id;
  const { near, error, loadNear } = useShops();
  const load = useCallback(async () => {
    if (areaId) await loadNear(areaId);
  }, [areaId, loadNear]);
  useFocusEffect(useCallback(() => void load(), [load]));
  return { near: near?.areaId === areaId ? near : null, error, load };
}

export function KindTile({ icon, name, on, onPress }: { icon: string; name: string; on?: boolean; onPress: () => void }) {
  const t = useT();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} style={({ pressed }) => ({ width: 78, gap: 5, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ aspectRatio: 1, borderRadius: 16, borderWidth: 2, borderColor: on ? C.green : "transparent", backgroundColor: on ? C.mint2 : "#FFF4E3", alignItems: "center", justifyContent: "center" }}><Emoji size={34}>{icon}</Emoji></View>
      <Txt size={11.5} bold center numberOfLines={2} color={on ? C.greenDark : C.ink}>{t(name)}</Txt>
    </Pressable>
  );
}

/** On the home screen. Nothing shows until a shop near the customer has opened. */
export function ShopsNear() {
  const t = useT();
  const { near } = useNearShops();
  if (!near?.shops.length) return null;
  return (
    <View style={{ marginTop: 24, gap: 12 }}>
      <View style={{ marginBottom: -10 }}><SectionTitle title={`🏪 ${t("Shops near you")}`} sub={t("Order from restaurants and shops in your town")} onAll={() => router.push("/shops")} /></View>
      {near.kinds.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
          {near.kinds.map((k) => <KindTile key={k.id} icon={k.icon} name={k.name} onPress={() => router.push(`/shops?kind=${k.id}`)} />)}
        </ScrollView>
      )}
      <View style={{ paddingHorizontal: 16, gap: 10 }}>{near.shops.slice(0, 3).map((s) => <ShopCard key={s.id} shop={s} />)}</View>
    </View>
  );
}

export function OpenTag({ shop: s }: { shop: LocalShop }) {
  const t = useT();
  return <Txt size={12} bold color={s.open ? C.greenDark : C.red}>{s.open ? t("Open now") : s.inHours ? t("Closed now") : t("Closed · opens at {time}", { time: s.opensAt })}</Txt>;
}

/** The full sentence for a closed shop. */
export function ClosedNotice({ shop: s }: { shop: LocalShop }) {
  const t = useT();
  return <Notice kind="warn">{s.inHours ? t("{shop} is closed right now. Please check back soon.", { shop: s.name }) : t("{shop} is closed. It opens at {time}.", { shop: s.name, time: s.opensAt })}</Notice>;
}

/** The photo of a shop or item, or its emoji when it has none. */
export function Pic({ photo, icon, size, radius }: { photo?: string; icon: string; size: number; radius: number }) {
  return photo ? <Image source={{ uri: photoSrc(photo) }} style={{ width: size, height: size, borderRadius: radius }} /> : <Emoji size={size * 0.56}>{icon}</Emoji>;
}

export function ShopCard({ shop: s }: { shop: LocalShop }) {
  const t = useT();
  return (
    <Pressable onPress={() => router.push(`/shop/${s.id}`)} accessibilityRole="button" accessibilityLabel={s.name}
      style={({ pressed }) => ({ flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 12, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ width: 62, height: 62, borderRadius: 16, backgroundColor: C.mint, alignItems: "center", justifyContent: "center", opacity: s.open ? 1 : 0.5 }}><Pic photo={s.logo || s.photo} icon={s.icon} size={62} radius={16} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt size={16} heavy numberOfLines={1}>{s.name}</Txt>
        {s.sample.length > 0 && <Txt size={12} color={C.muted} numberOfLines={1}>{s.sample.map((x) => t(x)).join(", ")}</Txt>}
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
          <OpenTag shop={s} />
          {s.open && <Txt size={12} color={C.muted}>⚡ {t("About {n} minutes", { n: s.etaMinutes })}</Txt>}
          <RatingText of={s} />
          {!!s.areaName && <Txt size={12} color={C.muted}>📍 {t(s.areaName)}</Txt>}
        </View>
      </View>
    </Pressable>
  );
}

export function ShopItemRow({ item: p, closed, food }: { item: Product; closed?: boolean; food?: boolean }) {
  const t = useT();
  const unit = useUnit();
  // Half and Full differ, so each size says its own.
  const facts = p.sizes?.length ? p.sizes.flatMap((x) => (nutritionLine(x.nutrition, t) ? [`${unit(x.name)}: ${nutritionLine(x.nutrition, t)}`] : [])) : [nutritionLine(p.nutrition, t)].filter(Boolean);
  const healthy = splitAddons(p.addons?.filter((a) => !a.off)).healthy;
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 12 }}>
      <View style={{ width: p.photo ? 72 : 54, height: p.photo ? 72 : 54, borderRadius: 14, backgroundColor: C.offwhite, alignItems: "center", justifyContent: "center", opacity: p.inStock ? 1 : 0.45 }}><Pic photo={p.photo} icon={p.icon} size={p.photo ? 72 : 54} radius={14} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          {p.veg !== undefined && <VegMark veg={p.veg} />}
          <Txt size={15} bold style={{ flex: 1 }}>{t(p.name)}</Txt>
        </View>
        {p.sizes?.length ? (
          <Txt size={13} bold>{p.sizes.map((x) => `${unit(x.name)} ${rupee(x.price)}`).join(" · ")}</Txt>
        ) : (
          <>
            {p.unit ? <Txt size={12} color={C.muted}>{unit(p.unit)}</Txt> : null}
            <Txt size={15} heavy>
              {rupee(p.price)}{p.mrp > p.price && <Txt size={12} color={C.muted} style={{ textDecorationLine: "line-through", fontWeight: "400" }}>  {rupee(p.mrp)}</Txt>}
            </Txt>
          </>
        )}
        <RatingText of={p} />
        {p.description ? <Txt size={12} color={C.muted} numberOfLines={3}>{t(p.description)}</Txt> : null}
        {facts.map((line) => <Txt key={line} size={12} bold>🔥 {line}</Txt>)}
        {food && <FitBadge item={{ ...p, nutrition: p.sizes?.length ? null : p.nutrition }} />}
        {healthy.length > 0 && <Txt size={12} bold color={C.greenDark}>🌿 {healthy.map((a) => unit(a.name)).join(" · ")}</Txt>}
        {p.recipe ? (
          <Pressable onPress={() => router.push(`/recipe/${p.recipe}`)} accessibilityRole="link" hitSlop={8} style={{ paddingVertical: 4 }}>
            <Txt size={13} bold color={C.green}>👩‍🍳 {t("Cook it at home instead")} →</Txt>
          </Pressable>
        ) : null}
      </View>
      {!closed && <View style={{ width: 84 }}>{hasOptions(p) ? <ChooseButton item={p} /> : <AddButton product={p} />}</View>}
    </View>
  );
}

/** An order is from one shop, so adding from another one asks first. Lives above every screen. */
export function NewCartSheet() {
  const t = useT();
  const { ask, answer } = useCart();
  const { count } = useCartLines();
  const old = useCartShop();
  const pages = useShops((s) => s.pages);
  const nextId = ask?.length ? shopOf(ask[0].id) : null;
  const next = nextId ? pages[nextId]?.shop.name : "Pakkinti Basket";
  return (
    <Sheet open={!!ask} title={t("Start a new cart?")} onClose={() => answer(false)}>
      <Txt style={{ lineHeight: 21 }}>
        {t(count === 1 ? "Your cart has 1 item from {shop}. One order can only be from one shop." : "Your cart has {n} items from {shop}. One order can only be from one shop.", { n: count, shop: old?.name ?? t("Pakkinti Basket") })}
      </Txt>
      <Btn title={t("Empty it and order from {shop}", { shop: next ? t(next) : "" })} onPress={() => answer(true)} />
      <Btn kind="plain" title={t("Keep my cart")} onPress={() => answer(false)} />
    </Sheet>
  );
}

