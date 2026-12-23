import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { BuyButton, BuyList, NeedChips, useBuyList } from "@/components/diet";
import { Soon } from "@/components/local";
import { Btn, Card, Chip, Emoji, Field, Icon, Notice, Page, Txt } from "@/components/ui";
import { toggled, useDiet } from "@/lib/diet";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { DAYS } from "@/lib/meal-plan";
import { useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import { GOALS, kitFit, makeWeek, NOT_MEDICAL, PLAN_MEALS, type Goal, type Need, type Grain, type WeekInput } from "@/lib/website";

const BUDGETS = [700, 1000, 1500, 2000, 3000];

/** A goal and a budget in, seven days of meals and one shopping list out. */
export default function DietWeek() {
  const t = useT();
  const { list } = useProducts();
  const mine = useDiet((s) => s.needs);
  const [goal, setGoal] = useState<Goal>("everyday");
  const [budget, setBudget] = useState("1500");
  const [people, setPeople] = useState(2);
  const [staple, setStaple] = useState<Grain>("rice");
  const [picked, setNeeds] = useState<Need[] | null>(null); // this basket only; starts from the saved needs
  const needs = picked ?? mine;
  const [asked, setAsked] = useState<WeekInput | null>(null);
  const week = useMemo(() => (asked ? makeWeek(asked, list) : null), [asked, list]);
  const buy = useBuyList(week?.items ?? []);
  const make = (turn: number) => setAsked({ goal, budget: Number(budget), people, needs, staple, turn });
  const unknown = week && asked ? new Set(week.days.flatMap((d) => PLAN_MEALS.flatMap((m) => kitFit(d[m], asked.needs, list).unknown.map((p) => p.id)))).size : 0;

  return (
    <Page title={t("Weekly diet basket")} footer={week ? <BuyButton list={buy} /> : undefined}>
      <Card style={{ gap: 12 }}>
        <Txt bold size={15}>{t("Goal")}</Txt>
        {GOALS.map((g) => (
          <Pressable key={g.id} onPress={() => setGoal(g.id)} accessibilityRole="radio" accessibilityState={{ selected: goal === g.id }}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1.5, borderRadius: 14, padding: 10, borderColor: goal === g.id ? C.green : C.line, backgroundColor: goal === g.id ? C.mint : C.white }}>
            <Emoji size={26}>{g.icon}</Emoji>
            <View style={{ flex: 1 }}><Txt bold>{t(g.label)}</Txt><Txt size={12} color={C.muted}>{t(g.hint)}</Txt></View>
          </Pressable>
        ))}
        <Field label={t("Budget for the week (₹)")} value={budget} keyboardType="number-pad" maxLength={5} onChangeText={(x) => setBudget(x.replace(/\D/g, ""))} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{BUDGETS.map((b) => <Chip key={b} title={rupee(b)} on={budget === String(b)} onPress={() => setBudget(String(b))} />)}</View>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Txt bold size={15} style={{ flex: 1 }}>{t("People")}</Txt>
          <Pressable onPress={() => setPeople(Math.max(1, people - 1))} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Fewer people")}><Icon name="remove-circle-outline" size={30} color={C.green} /></Pressable>
          <Txt size={18} heavy center style={{ minWidth: 38 }}>{people}</Txt>
          <Pressable onPress={() => setPeople(Math.min(12, people + 1))} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("More people")}><Icon name="add-circle-outline" size={30} color={C.green} /></Pressable>
        </View>
        <Txt bold size={15}>{t("With the meals")}</Txt>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Chip title={`🍚 ${t("Rice")}`} on={staple === "rice"} onPress={() => setStaple("rice")} />
          <Chip title={`🌾 ${t("Millets")}`} on={staple === "millet"} onPress={() => setStaple("millet")} />
        </View>
        <Txt bold size={15}>{t("Food needs")}</Txt>
        <NeedChips value={needs} onToggle={(n) => setNeeds(toggled(needs, n))} />
        <Btn title={`✨ ${t("Make my week")}`} disabled={!Number(budget)} onPress={() => make(0)} />
      </Card>

      {asked && !week && (list.length ? <Notice kind="warn">{t("We can't make a full week from what the shop sells for these food needs. Try fewer needs, or another goal.")}</Notice> : <Soon />)}
      {asked && week && (
        <>
          <Notice kind={week.within ? "info" : "warn"}>{t(week.within ? "Your week costs {total}, within your budget of {budget}." : "The cheapest week we found costs {total}. That is over your budget of {budget}.", { total: rupee(week.total), budget: rupee(asked.budget) })}</Notice>
          <Txt size={13} color={C.muted}>{t("Oil and salt are not counted. Tick them below if you need them.")}</Txt>
          {unknown > 0 && <Notice kind="warn">{t("We don't know the packet facts of {n} ingredients. Read the packet before you use them.", { n: unknown })}</Notice>}
          {asked.needs.includes("low-sugar") && <Txt size={13}>{t("Low sugar looks only at sugar. Rice, bread and other starchy food raise blood sugar too.")}</Txt>}
          {asked.needs.includes("low-salt") && <Txt size={13}>{t("Add little salt yourself: the salt you cook with is not in this check.")}</Txt>}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Txt size={18} heavy style={{ flex: 1 }}>{t("7 days of meals")}</Txt>
            <Btn small kind="soft" icon="refresh" title={t("Show another week")} onPress={() => make((asked.turn ?? 0) + 1)} />
          </View>
          {week.days.map((day, d) => (
            <Card key={DAYS[d]} style={{ gap: 6 }}>
              <Txt size={15} heavy>{t(DAYS[d])}</Txt>
              {PLAN_MEALS.map((m) => (
                <Pressable key={m} onPress={() => router.push(`/recipe/${day[m].slug}`)} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Txt size={12} color={C.muted} style={{ width: 92 }}>{t(m)}</Txt>
                  <Txt bold style={{ flex: 1 }}>{day[m].icon} {t(day[m].name)}</Txt>
                  <Txt size={12}>{day[m].veg ? "🟢" : "🔴"}</Txt>
                </Pressable>
              ))}
            </Card>
          ))}
          <BuyList list={buy} title={t("Shopping list for the week")} />
          <Txt size={12} color={C.muted}>{t(NOT_MEDICAL)}</Txt>
        </>
      )}
    </Page>
  );
}
