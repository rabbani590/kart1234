// Parts shared by the account screens.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { dateTime, rupee } from "@/lib/format";
import { useCart } from "@/lib/cart";
import { useOrders } from "@/lib/orders";
import { useShop } from "@/lib/shop";
import { useShops } from "@/lib/shops";
import { useT } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { Order } from "@/lib/types";
import { orderSlotLabel } from "@/lib/website";
import { Btn, Emoji, Empty, Header, Txt } from "./ui";
import { RateSheet } from "./reviews";

export function NeedLogin({ title }: { title?: string }) {
  const t = useT();
  return (
    <View style={{ flex: 1, backgroundColor: C.white }}>
      {title && <Header title={title} />}
      <Empty icon="👋" title={t("Log in to continue")} text={t("Use your mobile number. New here? Your account is made for you.")} action={t("Log in")} onAction={() => router.push("/login")} />
    </View>
  );
}

export const STATUS: Record<Order["status"], { label: string; bg: string; fg: string }> = {
  placed: { label: "Order placed", bg: C.amberSoft, fg: C.amber },
  packed: { label: "Packing", bg: C.amberSoft, fg: C.amber },
  ready: { label: "Ready to collect", bg: C.amberSoft, fg: C.amber },
  out: { label: "Out for delivery", bg: C.mint, fg: C.greenDark },
  delivered: { label: "Delivered", bg: C.mint, fg: C.greenDark },
  cancelled: { label: "Cancelled", bg: C.redSoft, fg: C.red },
};

export function StatusTag({ status, pickup }: { status: Order["status"]; pickup?: boolean }) {
  const t = useT();
  const x = STATUS[status];
  return <View style={{ backgroundColor: x.bg, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 }}><Txt size={12} bold color={x.fg}>{t(pickup && status === "delivered" ? "Collected" : x.label)}</Txt></View>;
}

/** Puts an old order's items back in the cart and opens it. */
export function useReorder() {
  const addMany = useCart((s) => s.addMany);
  return async (order: Order) => {
    if (order.shop) await useShops.getState().loadShop(order.shop.id, useShop.getState().areaId ?? order.areaId); // today's items and prices
    const added = addMany(order.lines.map((l) => ({ id: l.productId, qty: l.qty })));
    router.push(added < order.lines.length ? "/cart?missed=1" : "/cart");
  };
}

export function OrderCard({ order }: { order: Order }) {
  const t = useT();
  const reorder = useReorder();
  const live = !order.progress.delivered && !order.progress.cancelled;
  const [rating, setRating] = useState(false);
  return (
    <>
    <Pressable onPress={() => router.push(`/order/${order.id}`)} accessibilityRole="button"
      style={({ pressed }) => ({ backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: live ? C.green : C.line, padding: 14, gap: 10, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Txt bold>#{order.id}</Txt>
          {order.shop && <Txt size={13} bold color={C.greenDark} numberOfLines={1}>{order.shop.icon} {order.shop.name}</Txt>}
          <Txt size={12} color={C.muted}>{dateTime(order.placedAt)}{order.pickup ? ` · 🏪 ${t("Store pickup")}` : ""}</Txt>
        </View>
        <StatusTag status={order.status} pickup={!!order.pickup} />
      </View>
      <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
        {order.lines.slice(0, 5).map((l) => (
          <View key={l.productId} style={{ width: 42, height: 42, borderRadius: 11, backgroundColor: C.offwhite, alignItems: "center", justifyContent: "center" }}><Emoji size={24}>{l.icon}</Emoji></View>
        ))}
        {order.lines.length > 5 && <Txt size={13} bold color={C.muted}>+{order.lines.length - 5}</Txt>}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Txt style={{ flex: 1 }}><Txt heavy size={16}>{rupee(order.total)}</Txt> · {t("{n} items", { n: order.lines.reduce((n, l) => n + l.qty, 0) })}{live && order.slot ? ` · 🗓️ ${orderSlotLabel(order.slot, Date.now(), t)}` : ""}</Txt>
        {live ? <Btn small title={t("Track order")} onPress={() => router.push(`/order/${order.id}`)} /> : <Btn small kind="soft" icon="repeat" title={t("Order again")} onPress={() => void reorder(order)} />}
      </View>
      {order.review === "open" && <Btn small kind="plain" icon="star-outline" title={t("Rate this order")} onPress={() => setRating(true)} />}
    </Pressable>
      {rating && <RateSheet orderId={order.id} onClose={() => setRating(false)} onSaved={() => useOrders.getState().put({ ...order, review: "done" })} />}
    </>
  );
}
