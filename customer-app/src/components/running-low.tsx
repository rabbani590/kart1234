// "Running low?" on the home page and its own page.
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useRunningLow, type LowItem } from "@/lib/running-low";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { Btn, Emoji, Txt } from "./ui";

/** The things that are running low, with one button for all of them and an answer for each. */
export function LowItems({ items, title, text, onMore }: { items: LowItem[]; title: string; text?: string; onMore?: () => void }) {
  const t = useT();
  const unit = useUnit();
  const load = useRunningLow((s) => s.load);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState("");
  const buy = items.flatMap((i) => (i.product ? [{ p: i.product, qty: i.qty }] : []));
  return (
    <View style={{ borderRadius: 20, borderWidth: 1.5, padding: 14, gap: 10, borderColor: "#FED7AA", backgroundColor: "#FFF7ED" }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Txt size={18} heavy>{title}</Txt>
          {text ? <Txt size={13} color={C.muted}>{text}</Txt> : null}
        </View>
        {onMore && <Pressable onPress={onMore} hitSlop={10} accessibilityRole="button"><Txt bold color={C.greenDark}>{t("Change")}</Txt></Pressable>}
      </View>
      {items.map((i) => (
        <View key={i.key} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.white, borderRadius: 14, padding: 10 }}>
          <Emoji size={28}>{i.icon ?? "🛒"}</Emoji>
          <View style={{ flex: 1 }}>
            <Txt bold>{t(i.product?.name ?? i.name)}</Txt>
            <Txt size={12} color={C.muted}>{i.product ? `${i.qty} × ${unit(i.product.unit)} · ${rupee(i.product.price * i.qty)}` : t("Not in our shop right now")}</Txt>
            <Txt size={12} color={C.muted}>{t("Lasts you about {n} days", { n: i.everyDays })}</Txt>
          </View>
          <Btn small kind="plain" title={t("I still have some")} busy={busy === i.key} onPress={async () => {
            setBusy(i.key);
            await load({ later: i.key });
            setBusy("");
          }} />
        </View>
      ))}
      {done ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Txt bold color={C.greenDark} style={{ flex: 1 }}>✓ {t("Added to cart")}</Txt>
          <Btn small title={t("View cart")} onPress={() => router.push("/cart")} />
        </View>
      ) : buy.length > 0 && (
        <Btn title={t("Add all · {amount}", { amount: rupee(buy.reduce((n, x) => n + x.p.price * x.qty, 0)) })} onPress={() => {
          useCart.getState().addMany(buy.map((x) => ({ id: x.p.id, qty: x.qty })));
          if (!useCart.getState().ask) setDone(true); // else first: "Start a new cart?"
        }} />
      )}
    </View>
  );
}

/** Home page: only there when something is about to run out. */
export function RunningLowCard() {
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const items = useRunningLow((s) => s.data?.items);
  useFocusEffect(useCallback(() => {
    if (loggedIn) void useRunningLow.getState().load();
  }, [loggedIn]));
  if (!loggedIn || !items?.length) return null;
  const shown = items.slice(0, 4);
  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
      <LowItems key={shown.map((i) => i.key).join()} items={shown} title={`🧺 ${t("Running low?")}`} text={t("From your past orders, these may finish soon.")} onMore={() => router.push("/running-low")} />
    </View>
  );
}
