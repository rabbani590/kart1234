// Office group lunch, outside its own screen: on a restaurant's page, in the cart and on the order.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { api } from "@/lib/api";
import { useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { clock, useLunch, type ActiveLunch } from "@/lib/lunch";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import type { Lunch, Order } from "@/lib/types";
import { Btn, Card, Emoji, Icon, Notice, Txt } from "./ui";

/** On a restaurant's page: starting a group lunch, or which lunch you are choosing dishes for. */
export function LunchOnShop({ shopId, canStart }: { shopId: string; canStart: boolean }) {
  const t = useT();
  const { active, setActive } = useLunch();
  if (active?.shopId === shopId) {
    return (
      <Card style={{ backgroundColor: "#FFFBEB", gap: 6 }}>
        <Txt bold>🍱 {active.mine || !active.by ? t("Choosing for your group lunch") : t("Choosing for {name}'s group lunch", { name: active.by })}</Txt>
        <Txt size={13}>{t("Add your dishes, open the cart and send them. Choose before {time}.", { time: clock(active.closesAt) })}</Txt>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Btn small kind="soft" title={t("See the lunch")} onPress={() => router.push(`/lunch?code=${active.code}`)} />
          <Btn small kind="plain" title={t("Order on my own")} onPress={() => setActive(null)} />
        </View>
      </Card>
    );
  }
  if (!canStart) return null;
  return (
    <Card onPress={() => router.push(`/lunch?shop=${shopId}`)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Emoji size={28}>🍱</Emoji>
      <View style={{ flex: 1 }}>
        <Txt bold>{t("Office group lunch")}</Txt>
        <Txt size={12} color={C.muted}>{t("Share a link. Everyone picks their own dish, in one order.")}</Txt>
      </View>
      <Icon name="chevron-forward" size={18} color={C.muted} />
    </Card>
  );
}

const OVER = ["lunch_ordered", "lunch_cancelled", "lunch_not_found"];

/** In place of "Continue" in the cart: sends it to the group lunch as this person's dishes. */
export function SendToLunch({ lunch, blocked }: { lunch: ActiveLunch; blocked: boolean }) {
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send() {
    if (!loggedIn) return router.push("/login?next=/cart");
    setBusy(true);
    const r = await api<{ lunch: Lunch }>(`/api/lunch/${lunch.code}/picks`, { method: "PUT", body: { items: useCart.getState().items, name: lunch.name } });
    setBusy(false);
    if (r.ok) {
      useCart.getState().clear();
      useLunch.getState().setActive(null);
      if (lunch.name) void useSession.getState().refresh();
    } else {
      if (OVER.includes(r.code)) useLunch.getState().setActive(null);
      else if (r.code !== "name_needed") return setError(r.error); // the lunch page asks for the name, or says what happened
    }
    router.dismissTo(`/lunch?code=${lunch.code}`);
  }
  return (
    <>
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      <Btn title={`🍱 ${lunch.mine || !lunch.by ? t("Add my dishes to the lunch") : t("Add my dishes to {name}'s lunch", { name: lunch.by })}`} busy={busy} disabled={blocked} onPress={() => void send()} />
      <Pressable onPress={() => useLunch.getState().setActive(null)} accessibilityRole="button" style={{ minHeight: 40, justifyContent: "center" }}>
        <Txt size={13} bold center color={C.muted}>{t("Order on my own instead")}</Txt>
      </Pressable>
    </>
  );
}

/** On the order: whose dish is whose, and each person's part of the bill. */
export function LunchPeople({ lunch }: { lunch: NonNullable<Order["lunch"]> }) {
  const t = useT();
  const unit = useUnit();
  return (
    <Card style={{ gap: 10 }}>
      <Txt size={16} heavy>🍱 {t("Group lunch: whose dish is whose")}</Txt>
      {lunch.people.map((p, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Txt bold>{p.name}</Txt>
            {p.items.map((x) => <Txt key={x.productId} size={12} color={C.muted}>{x.qty} × {t(x.name)}, {unit(x.unit)}</Txt>)}
          </View>
          <Txt bold>{rupee(p.pay)}</Txt>
        </View>
      ))}
      <Txt size={12} color={C.muted}>{t("Each amount is their own dishes and an equal part of the delivery and fees.")}</Txt>
    </Card>
  );
}
