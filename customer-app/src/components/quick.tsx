// Home shortcuts: the last order or the regular list again in one tap, and Pakkinti AI.
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { useCart } from "@/lib/cart";
import { date, rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useOrders } from "@/lib/orders";
import { useRegular } from "@/lib/regular";
import { useSession } from "@/lib/session";
import { useProducts } from "@/lib/shop";
import { shopOf } from "@/lib/shops";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";
import { Btn, Emoji, Icon, Txt } from "./ui";

const DAY = 86_400_000;
type Line = { p: Product; qty: number };

export function QuickCards() {
  const t = useT();
  const { byId } = useProducts();
  const loggedIn = useSession((s) => s.loggedIn);
  const orders = useOrders((s) => s.orders);
  const { items, markAdded } = useRegular();
  useFocusEffect(useCallback(() => {
    if (!loggedIn) return;
    void useOrders.getState().load();
    void useRegular.getState().load();
  }, [loggedIn]));

  const linesOf = (list: { id: number; qty: number }[]) => list.flatMap(({ id, qty }): Line[] => (byId.get(id)?.inStock ? [{ p: byId.get(id)!, qty }] : []));
  const last = orders?.find((o) => o.progress.delivered && !o.repeat && !shopOf(o.lines[0]?.productId ?? 0));
  const again = linesOf((last?.lines ?? []).map((l) => ({ id: l.productId, qty: l.qty })));
  const regular = linesOf(Object.entries(items ?? {}).map(([id, qty]) => ({ id: Number(id), qty })));
  const days = last ? (Date.now() - last.placedAt) / DAY : 0;
  if (!again.length && !regular.length) return null;
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 12 }}>
      {last && again.length > 0 && (
        <Quick key={last.id} title={`🔁 ${t(days > 4 && days < 11 ? "Same as last week?" : "Same as last time?")}`} sub={t("Your order on {date}: {n} items", { date: date(last.placedAt), n: again.length })}
          lines={again} button="Yes, add all · {amount}" more={t("See items")} onMore={() => router.push(`/order/${last.id}`)} />
      )}
      {regular.length > 0 && (
        <Quick amber title={`🗒️ ${t("My regular list")}`} sub={t("{n} items you buy every month", { n: regular.length })}
          lines={regular} button="Add all · {amount}" more={t("Change list")} onMore={() => router.push("/regular")} onAdd={markAdded} />
      )}
    </View>
  );
}

function Quick({ title, sub, lines, button, more, onMore, onAdd, amber }: { title: string; sub: string; lines: Line[]; button: string; more: string; onMore: () => void; onAdd?: () => void; amber?: boolean }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <View style={{ borderRadius: 20, borderWidth: 1.5, padding: 14, gap: 10, borderColor: amber ? "#FDE68A" : "#A9DDBF", backgroundColor: amber ? "#FFFBEB" : C.mint }}>
      <View>
        <Txt size={18} heavy>{title}</Txt>
        <Txt size={13} color={C.muted}>{sub}</Txt>
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {lines.slice(0, 6).map(({ p }) => <View key={p.id} style={{ width: 40, height: 40, borderRadius: 11, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}><Emoji size={23}>{p.icon}</Emoji></View>)}
        {lines.length > 6 && <Txt bold color={C.muted} style={{ alignSelf: "center" }}>+{lines.length - 6}</Txt>}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        {done ? (
          <>
            <Txt bold color={C.greenDark} style={{ flex: 1 }}>✓ {t("Added to cart")}</Txt>
            <Btn small title={t("View cart")} onPress={() => router.push("/cart")} />
          </>
        ) : (
          <>
            <Btn style={{ flex: 1 }} title={t(button, { amount: rupee(lines.reduce((n, l) => n + l.p.price * l.qty, 0)) })} onPress={() => {
              useCart.getState().addMany(lines.map((l) => ({ id: l.p.id, qty: l.qty })));
              if (useCart.getState().ask) return; // first: "Start a new cart?"
              onAdd?.();
              setDone(true);
            }} />
            <Pressable onPress={onMore} hitSlop={10} accessibilityRole="button"><Txt bold color={C.greenDark}>{more}</Txt></Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const PROMPTS = ["Chicken biryani for 4", "Gongura chicken for 6", "Cool drinks for 10", "Weekly groceries under ₹800", "Reorder my last order"];

export function AskKartAI() {
  const t = useT();
  return (
    <LinearGradient colors={[C.greenDeep, C.green]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ marginTop: 24, marginHorizontal: 16, borderRadius: 22, padding: 16, gap: 12 }}>
      <Pressable onPress={() => router.push("/assistant")} accessibilityRole="button" style={{ gap: 3 }}>
        <Txt size={19} heavy color={C.white}>✨ {t("Ask Pakkinti AI")}</Txt>
        <Txt size={13} color={C.white}>{t("Say what you're cooking or paste your list. Pakkinti AI fills the cart for you.")}</Txt>
      </Pressable>
      <Pressable onPress={() => router.push("/scan-list")} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, padding: 10, backgroundColor: "rgba(255,255,255,0.16)" }}>
        <Emoji size={24}>📷</Emoji>
        <View style={{ flex: 1 }}>
          <Txt bold color={C.white}>{t("Snap your shopping list")}</Txt>
          <Txt size={12} color={C.white}>{t("Photo of a handwritten list, in English or Telugu")}</Txt>
        </View>
        <Icon name="chevron-forward" size={18} color={C.white} />
      </Pressable>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {PROMPTS.map((p) => (
          <Pressable key={p} onPress={() => router.push(`/assistant?q=${encodeURIComponent(p)}`)} accessibilityRole="button" style={{ backgroundColor: C.white, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7 }}>
            <Txt size={13} bold color={C.greenDeep}>{t(p)}</Txt>
          </Pressable>
        ))}
      </View>
    </LinearGradient>
  );
}
