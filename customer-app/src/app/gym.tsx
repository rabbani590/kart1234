import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { BoxCard, useBoxes } from "@/components/box-card";
import { Grid, KitRow, Soon } from "@/components/local";
import { CartBar } from "@/components/product";
import { Btn, Card, Emoji, Field, Icon, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { KITS } from "@/lib/recipes";
import { useSession } from "@/lib/session";
import { useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import { inPack, isFood, NOT_MEDICAL, proteinPer10 } from "@/lib/website";

const SHOWN = 24;

export default function GymScreen() {
  const t = useT();
  const boxes = useBoxes("gym"); // made by the admin
  const { list } = useProducts();
  // Every pack size counts: a bigger pack is often the cheaper protein. One card per item.
  const best = useMemo(() => {
    const seen = new Set<string>();
    return list
      .filter((p) => isFood(p) && (inPack(p, "protein") ?? 0) > 0)
      .sort((a, b) => proteinPer10(b)! - proteinPer10(a)!)
      .filter((p) => !seen.has(p.group) && seen.add(p.group))
      .slice(0, SHOWN);
  }, [list]);
  return (
    <View style={{ flex: 1 }}>
      <Page title={t("Gym food")}>
        <GymCode />
        <View style={{ marginHorizontal: -16, marginTop: -14 }}><KitRow title={t("Gym packs")} sub={t("Ready baskets for one person for a week")} kits={KITS.filter((k) => k.collection === "gym")} onAll={() => router.push("/recipes?c=gym")} /></View>
        {boxes.length > 0 && <Txt size={19} heavy accessibilityRole="header" style={{ marginTop: 10 }}>{t("Ready boxes")}</Txt>}
        {boxes.map((b) => <BoxCard key={b.id} box={b} />)}
        <View style={{ marginTop: 10 }}>
          <Txt size={19} heavy accessibilityRole="header">{t("Cheapest protein first")}</Txt>
          <Txt size={12} color={C.muted}>{t("Grams of protein you get for ₹10, worked out from the packet and today's price.")}</Txt>
        </View>
        {best.length ? <Grid products={best} protein /> : list.length ? <Card><Txt center color={C.muted}>{t("We are still typing in the packet facts. Please look again soon.")}</Txt></Card> : <Soon />}
        <Card onPress={() => router.push("/daily")} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Emoji size={26}>🥛</Emoji>
          <Txt bold style={{ flex: 1 }}>{t("Get milk, eggs or curd at your door every morning")}</Txt>
          <Icon name="chevron-forward" size={18} color={C.muted} />
        </Card>
        <Card onPress={() => router.push("/diet")} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Emoji size={26}>🥗</Emoji>
          <Txt bold style={{ flex: 1 }}>{t("Set your food needs, or make a weekly diet basket")}</Txt>
          <Icon name="chevron-forward" size={18} color={C.muted} />
        </Card>
        <Txt size={12} color={C.muted}>{t(NOT_MEDICAL)}</Txt>
        <View style={{ height: 60 }} />
      </Page>
      <CartBar />
    </View>
  );
}

type MyGym = { on: boolean; gym: { name: string; active: boolean } | null; price: { value: number; maxDiscount?: number; minOrder: number } | null };

/** Members of a partner gym type its code once. Not there while no gym offer is on. */
function GymCode() {
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const [g, setG] = useState<MyGym | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useFocusEffect(useCallback(() => {
    if (!loggedIn) return setG(null);
    void api<MyGym>("/api/me/gym").then((r) => r.ok && setG(r.data));
  }, [loggedIn]));
  if (!g || (!g.on && !g.gym)) return null;
  const call = async (method: "POST" | "DELETE", body?: object) => {
    setBusy(true);
    const r = await api<MyGym>("/api/me/gym", { method, body });
    setBusy(false);
    setError(r.ok ? "" : r.error);
    if (r.ok) setG(r.data);
  };
  if (g.gym) {
    return (
      <Card>
        <Txt size={16} heavy>🏋️ {g.gym.name}</Txt>
        {g.price ? (
          <>
            <Txt bold color={C.greenDark}>{t("Your group price: {n}% off, up to {max} on each order.", { n: g.price.value, max: rupee(g.price.maxDiscount ?? 0) })}{g.price.minOrder ? ` ${t("For orders of {amount} or more.", { amount: rupee(g.price.minOrder) })}` : ""}</Txt>
            <Txt size={13} color={C.muted}>{t("It comes off at checkout by itself, on our own products. A coupon takes its place.")}</Txt>
          </>
        ) : <Txt color={C.muted}>{t("Your gym's group price is not running now.")}</Txt>}
        <Pressable disabled={busy} onPress={() => void call("DELETE")} hitSlop={8} accessibilityRole="button"><Txt size={13} bold color={C.muted} style={{ textDecorationLine: "underline" }}>{t("Leave this gym")}</Txt></Pressable>
        {error ? <Txt size={13} color={C.red}>{t(error)}</Txt> : null}
      </Card>
    );
  }
  return (
    <Card style={{ gap: 10 }}>
      <Txt size={16} heavy>🏋️ {t("Do you go to a gym?")}</Txt>
      <Txt size={13} color={C.muted}>{t("If your gym is our partner, type its code once and get the group price on your orders.")}</Txt>
      <Field label={t("Gym code")} value={code} autoCapitalize="characters" autoCorrect={false} maxLength={15} error={error ? t(error) : undefined} onChangeText={(x) => { setCode(x.toUpperCase()); setError(""); }} />
      <Btn small title={t("Use code")} busy={busy} disabled={!code.trim()} onPress={() => void call("POST", { code })} />
    </Card>
  );
}
