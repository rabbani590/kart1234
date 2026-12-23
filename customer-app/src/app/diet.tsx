import { router, type Href } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";
import { BoxCard, useBoxes } from "@/components/box-card";
import { NeedChips } from "@/components/diet";
import { FilterBar, NoMatch, useFilters } from "@/components/filters";
import { Grid, Soon } from "@/components/local";
import { CartBar } from "@/components/product";
import { Btn, Card, Emoji, Icon, Notice, Page, Txt } from "@/components/ui";
import { useDiet } from "@/lib/diet";
import { useT } from "@/lib/i18n";
import { onePerGroup, useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import { fitsAll, isFood, NOT_MEDICAL } from "@/lib/website";

const LINKS: { to: Href; icon: string; title: string; text: string }[] = [
  { to: "/diet-week", icon: "🗓️", title: "Weekly diet basket", text: "Choose a goal and a budget. Get 7 days of Telugu meals and the shopping list." },
  { to: "/family-plates", icon: "👨‍👩‍👧", title: "Family plates", text: "Food for a parent, a child and a gym-goer in one order." },
  { to: "/gym", icon: "💪", title: "Gym food", text: "Cheapest protein and ready packs." },
];

/** My food needs: pick them once and every product says whether it fits. */
export default function DietScreen() {
  const t = useT();
  const boxes = useBoxes("diet"); // made by the admin
  const { needs, plates, toggleNeed, clear } = useDiet();
  return (
    <View style={{ flex: 1 }}>
      <Page title={t("Food for your needs")}>
        <Card style={{ gap: 10 }}>
          <Txt size={18} heavy>{t("My food needs")}</Txt>
          <Txt size={13} color={C.muted}>{t("Pick what you need. Each product then says if it fits, going only by its packet.")}</Txt>
          <NeedChips value={needs} onToggle={toggleNeed} />
          <Txt size={12} color={C.muted}>🔒 {t("Kept only on this phone. The store, shops and riders never see it. Logging out erases it.")}</Txt>
          {(needs.length > 0 || plates.length > 0) && <Btn small kind="danger" title={t("Erase my food needs and plates")} onPress={clear} />}
        </Card>
        <Notice kind="warn">⚠️ {t(NOT_MEDICAL)}{needs.includes("low-sugar") ? ` ${t("Low sugar looks only at sugar. Rice, bread and other starchy food raise blood sugar too.")}` : ""}</Notice>
        {LINKS.map((x) => (
          <Card key={x.title} onPress={() => router.push(x.to)} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Emoji size={30}>{x.icon}</Emoji>
            <View style={{ flex: 1 }}>
              <Txt size={15} bold>{t(x.title)}</Txt>
              <Txt size={12.5} color={C.muted}>{t(x.text)}</Txt>
            </View>
            <Icon name="chevron-forward" size={18} color={C.muted} />
          </Card>
        ))}
        {boxes.length > 0 && <Txt size={19} heavy accessibilityRole="header" style={{ marginTop: 10 }}>{t("Ready boxes")}</Txt>}
        {boxes.map((b) => <BoxCard key={b.id} box={b} />)}
        {needs.length > 0 && <Fitting />}
        <View style={{ height: 60 }} />
      </Page>
      <CartBar />
    </View>
  );
}

function Fitting() {
  const t = useT();
  const needs = useDiet((s) => s.needs);
  const { list } = useProducts();
  const food = useMemo(() => onePerGroup(list.filter(isFood)), [list]);
  const fit = useMemo(() => food.filter((p) => fitsAll(needs, p).fit === "yes"), [food, needs]);
  const unknown = food.filter((p) => fitsAll(needs, p).fit === "unknown").length;
  const state = useFilters(fit);
  return (
    <>
      <View style={{ marginTop: 10 }}>
        <Txt size={19} heavy accessibilityRole="header">{t("Food that fits")}</Txt>
        <Txt size={12} color={C.muted}>{t("{n} items", { n: fit.length })}</Txt>
        {unknown > 0 && <Txt size={12} color={C.muted}>{t("{n} more items are not shown, because we don't know their packet facts yet.", { n: unknown })}</Txt>}
      </View>
      {fit.length > 1 && <View style={{ marginHorizontal: -16 }}><FilterBar state={state} pad={16} /></View>}
      {!food.length ? <Soon /> : !fit.length ? <Card><Txt center color={C.muted}>{t("Nothing in the shop is known to fit all of these yet.")}</Txt></Card> : state.shown.length ? <Grid products={state.shown} protein={state.filters.sort === "protein"} /> : <NoMatch state={state} />}
    </>
  );
}
