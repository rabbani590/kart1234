import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { Bill } from "@/components/bill";
import { SendToLunch } from "@/components/lunch";
import { SwapIdeas } from "@/components/diet";
import { AddButton, ProductRow } from "@/components/product";
import { ClosedNotice } from "@/components/shops";
import { Btn, Card, Chip, Emoji, Empty, Icon, Notice, Page, Txt } from "@/components/ui";
import { MAX_QTY, refreshCartShop, useCart, useCartLines, useCartShop } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useCartLunch } from "@/lib/lunch";
import { TogetherHint } from "@/components/together";
import { useMyTogether } from "@/lib/together";
import { useQuote } from "@/lib/quote";
import { useRegular } from "@/lib/regular";
import { useSession } from "@/lib/session";
import { onePerGroup, useArea, useProducts, useShop } from "@/lib/shop";
import { C } from "@/lib/theme";

const TIPS = [0, 10, 20, 30, 50];

export default function CartScreen() {
  const { missed } = useLocalSearchParams<{ missed?: string }>();
  const t = useT();
  const unit = useUnit();
  const area = useArea();
  const picked = useShop((s) => s.areaId);
  const { lines, count, short } = useCartLines();
  const { list } = useProducts();
  const { coupon, setCoupon, tip, setTip, setQty } = useCart();
  const loggedIn = useSession((s) => s.loggedIn);
  const q = useQuote(area?.id);
  const { group } = useMyTogether();
  const shop = useCartShop(); // a local shop, or undefined for our own products
  useFocusEffect(useCallback(() => void refreshCartShop(area?.id), [area?.id]));

  const lunch = useCartLunch();
  const regular = useRegular();
  const [saved, setSaved] = useState(false);
  /** Adds this cart to what is already on the regular list. */
  async function keep() {
    if (!useRegular.getState().items) await regular.load();
    const items = useRegular.getState().items;
    if (items) setSaved(await regular.save({ ...items, ...Object.fromEntries(lines.map((l) => [l.product.id, Math.min(MAX_QTY, l.qty)])) }));
  }

  if (!count) {
    return (
      <Page title={t("Your cart")} bg={C.white}>
        <Empty icon="🛒" title={t("Your cart is empty")} text={t(missed ? "Those items are sold out right now." : "Add milk, vegetables, snacks and more.")} action={t("Start shopping")} onAction={() => router.dismissTo("/")} />
      </Page>
    );
  }
  const inCart = new Set(lines.map((l) => l.product.group));
  const extras = shop ? [] : onePerGroup(list.filter((p) => p.price < 60 && p.inStock && !inCart.has(p.group)));
  const quote = q.quote;
  const blocked = short.length > 0 || (quote && (!quote.store.open || (!quote.pickup && (quote.store.zonePaused || quote.store.delivers === false))));

  return (
    <Page
      title={t("Your cart")}
      sub={`${t(count === 1 ? "1 item" : "{n} items", { n: count })} · ${t("{n} minutes", { n: shop?.etaMinutes ?? area?.etaMinutes ?? 10 })}`}
      footer={lunch ? <SendToLunch lunch={lunch} blocked={short.length > 0} /> :
        <Btn title={quote ? `${t("Continue")} · ${rupee(quote.total)}` : t("Continue")} busy={q.loading && !quote} disabled={!quote || !!blocked}
          onPress={() => router.push(loggedIn ? "/checkout" : "/login?next=/checkout")} />
      }
    >
      <Pressable onPress={() => router.push("/location")} accessibilityRole="button">
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Icon name="location" color={C.green} />
          <View style={{ flex: 1 }}>
            <Txt size={12} color={C.muted}>{t("Delivering to")}</Txt>
            <Txt bold>{picked && area ? `${t(area.name)}, ${area.pincode}` : t("Choose your village or area")}</Txt>
          </View>
          <Txt bold color={C.green}>{t("Change")}</Txt>
        </Card>
      </Pressable>
      {shop && (
        <Card onPress={() => router.push(`/shop/${shop.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Emoji size={28}>{shop.icon}</Emoji>
          <View style={{ flex: 1 }}>
            <Txt size={12} color={C.muted}>{t("Ordering from")}</Txt>
            <Txt bold>{shop.name}</Txt>
          </View>
          <Txt bold color={C.green}>{t("Add more")}</Txt>
        </Card>
      )}
      {missed ? <Notice kind="warn">{t("Some items from that order are sold out, so they were left out.")}</Notice> : null}
      {short.length > 0 && <Notice kind="error">{t("Some items sold out. Update your cart to continue.")}</Notice>}
      {quote && !quote.store.open && (shop ? <ClosedNotice shop={shop} /> : <Notice kind="warn">{t("The store is closed now. We open at {time}.", { time: quote.store.opensAt })}</Notice>)}
      {shop && quote?.store.delivers === false && <Notice kind="warn">{t("{shop} doesn't deliver to {area}.", { shop: shop.name, area: t(area?.name ?? "") })}</Notice>}
      {quote?.store.zonePaused && <Notice kind="warn">{t("Deliveries to {area} are paused right now.", { area: t(area?.name ?? "") })}</Notice>}

      {quote?.store.open && quote.pickup && (quote.store.zonePaused || quote.store.delivers === false) && <Notice>🏪 {t("You can collect this order from the store yourself.")}</Notice>}

      {!shop && (group || !!quote?.delivery) && <TogetherHint group={group} />}

      <Card style={{ gap: 14 }}>
        {lines.map(({ product: p, qty }) => (
          <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: C.offwhite, alignItems: "center", justifyContent: "center" }}><Emoji size={30}>{p.icon}</Emoji></View>
            <View style={{ flex: 1, gap: 1 }}>
              <Txt bold numberOfLines={2}>{t(p.name)}</Txt>
              <Txt size={12} color={C.muted}>{unit(p.unit)}</Txt>
              {qty > p.stock && <Txt size={12} bold color={C.red}>{p.stock ? t("Only {n} left", { n: p.stock }) : t("Sold out")}</Txt>}
              {p.stock === 0 && <Pressable onPress={() => setQty(p.id, 0)} hitSlop={6} accessibilityRole="button"><Txt size={13} bold color={C.green}>{t("Remove")}</Txt></Pressable>}
            </View>
            <View style={{ width: 82 }}><AddButton product={p} /></View>
            <View style={{ width: 58, alignItems: "flex-end" }}>
              <Txt bold>{rupee(p.price * qty)}</Txt>
              {p.mrp > p.price && <Txt size={11} color={C.muted} style={{ textDecorationLine: "line-through" }}>{rupee(p.mrp * qty)}</Txt>}
            </View>
          </View>
        ))}
      </Card>

      {!shop && <SwapIdeas products={lines.map((l) => l.product)} card />}
      <View style={{ marginHorizontal: -16, marginTop: -14 }}><ProductRow title={t("Did you forget something?")} products={extras} /></View>

      {!shop && <Card onPress={() => router.push("/coupons")} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Icon name="pricetag" color={C.green} />
        <View style={{ flex: 1 }}>
          <Txt bold>{coupon && !q.couponError ? t("{code} applied", { code: coupon }) : t("Use a coupon")}</Txt>
          {coupon && !q.couponError && quote ? <Txt size={12} color={C.greenDark}>{t("You save {amount}", { amount: rupee(quote.discount) })}</Txt> : null}
          {q.couponError ? <Txt size={12} color={C.red}>{t(q.couponError)}</Txt> : null}
        </View>
        {coupon ? (
          <Pressable onPress={() => setCoupon(null)} hitSlop={10} accessibilityRole="button"><Txt bold color={C.red}>{t("Remove")}</Txt></Pressable>
        ) : <Icon name="chevron-forward" size={18} color={C.muted} />}
      </Card>}

      {!lunch && <Card>
        <Txt bold>{t("Tip your delivery partner")}</Txt>
        <Txt size={12} color={C.muted}>{t("All of it goes to them.")}</Txt>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {TIPS.map((n) => <Chip key={n} title={n ? rupee(n) : t("No tip")} on={tip === n} onPress={() => setTip(n)} />)}
        </View>
      </Card>}

      {loggedIn && !shop && (
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#FFFBEB" }}>
          <Emoji size={26}>🗒️</Emoji>
          <View style={{ flex: 1 }}>
            <Txt bold>{t(saved ? "Saved to My regular list" : "Buy these every month?")}</Txt>
            {!saved && <Txt size={12} color={C.muted}>{t("Save them, and next time add all in one tap.")}</Txt>}
            {regular.error ? <Txt size={12} color={C.red}>{t(regular.error)}</Txt> : null}
          </View>
          {saved ? <Btn small kind="soft" title={t("See list")} onPress={() => router.push("/regular")} /> : <Btn small kind="soft" title={t("Save")} busy={regular.busy} onPress={() => void keep()} />}
        </Card>
      )}

      {quote && !lunch && <Bill bill={quote} />}
      {q.error ? <><Notice kind="error">{t(q.error)}</Notice><Btn kind="plain" title={t("Try again")} onPress={q.retry} /></> : null}
    </Page>
  );
}
