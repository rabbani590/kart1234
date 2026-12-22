import { useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NeedLogin, OrderCard } from "@/components/account";
import { CartBar, ProductCard, ProductRow } from "@/components/product";
import { Empty, Loading, Txt } from "@/components/ui";
import { useT } from "@/lib/i18n";
import { useOrders } from "@/lib/orders";
import { useSession } from "@/lib/session";
import { onePerGroup, useProducts } from "@/lib/shop";
import { shopOf } from "@/lib/shops";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";

export default function Again() {
  const t = useT();
  const top = useSafeAreaInsets().top;
  const loggedIn = useSession((s) => s.loggedIn);
  const { orders, error, load } = useOrders();
  const { byId, list } = useProducts();
  useFocusEffect(useCallback(() => { if (loggedIn) void load(); }, [loggedIn, load]));

  const often = useMemo(() => {
    const times = new Map<number, number>();
    for (const o of orders ?? []) if (o.status !== "cancelled") for (const l of o.lines) if (!shopOf(l.productId)) times.set(l.productId, (times.get(l.productId) ?? 0) + 1);
    return [...times].sort((a, b) => b[1] - a[1]).map(([id]) => byId.get(id)).filter((p): p is Product => !!p);
  }, [orders, byId]);
  const pairs = Array.from({ length: Math.ceil(Math.min(often.length, 12) / 2) }, (_, i) => often.slice(i * 2, i * 2 + 2));

  return (
    <View style={{ flex: 1, backgroundColor: C.offwhite }}>
      <View style={{ backgroundColor: C.white, padding: 16, paddingTop: top + 12 }}>
        <Txt size={24} heavy accessibilityRole="header">{t("Order again")}</Txt>
      </View>
      {!loggedIn ? <NeedLogin /> : (
        <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 110 }}>
          {!orders && (error ? <Empty icon="📶" title={t(error)} action={t("Try again")} onAction={() => void load()} /> : <Loading />)}
          {orders && !orders.length && (
            <>
              <Empty icon="🧺" title={t("No orders yet")} text={t("Things you buy will show here, so you can buy them again in one tap.")} />
              <ProductRow title={t("Bestsellers")} products={onePerGroup(list.filter((p) => p.tags?.includes("bestseller")))} />
            </>
          )}
          {!!orders?.length && (
            <>
              <Txt size={18} heavy>{t("Your last order")}</Txt>
              <OrderCard order={orders[0]} />
              {often.length > 0 && <Txt size={18} heavy style={{ marginTop: 10 }}>{t("You buy these often")}</Txt>}
              {pairs.map((pair) => (
                <View key={pair[0].id} style={{ flexDirection: "row", gap: 10 }}>
                  {pair.map((p) => <ProductCard key={p.id} product={p} />)}
                  {pair.length === 1 && <View style={{ flex: 1 }} />}
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}
      <CartBar aboveTabs />
    </View>
  );
}
