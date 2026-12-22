import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { Btn, Card, Chip, Emoji, Icon, Page, Sheet, Txt } from "@/components/ui";
import { useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { autoPlan, choices, DAYS, groceryList, MEALS, slotKey, useMealPlan, type Meal } from "@/lib/meal-plan";
import { kitBySlug } from "@/lib/recipes";
import { useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Kit } from "@/lib/types";

const ICON: Record<Meal, string> = { Breakfast: "🌅", Lunch: "☀️", Dinner: "🌙" };

/** Plan the week's meals and buy everything for them in one go. */
export default function MealPlanner() {
  const t = useT();
  const unit = useUnit();
  const { people, diet, plan, setPeople, setDiet, setMeal, setPlan } = useMealPlan();
  const { groups } = useProducts();
  const addMany = useCart((s) => s.addMany);
  const [slot, setSlot] = useState<{ day: number; meal: Meal } | null>(null);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({}); // items ticked the other way than usual
  const planned = useMemo(() => Object.values(plan).map(kitBySlug).filter((k): k is Kit => !!k), [plan]);
  const list = useMemo(() => groceryList(planned, people, groups), [planned, people, groups]);
  const ticked = (x: (typeof list)[number]) => x.product.inStock && x.optional === !!flipped[x.product.id];
  const chosen = list.filter(ticked);
  const total = chosen.reduce((n, x) => n + x.product.price * x.qty, 0);
  const pick = (slug: string | null) => {
    if (slot) setMeal(slotKey(slot.day, slot.meal), slug);
    setSlot(null);
  };

  return (
    <Page title={t("Meal planner")} footer={list.length ? (
      <Btn icon="cart-outline" title={`${t("Add {n} items", { n: chosen.length })} · ${rupee(total)}`} disabled={!chosen.length} onPress={() => {
        const added = addMany(chosen.map((x) => ({ id: x.product.id, qty: x.qty })));
        router.push(added < chosen.length ? "/cart?missed=1" : "/cart");
      }} />
    ) : undefined}>
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Txt bold size={15} style={{ flex: 1 }}>{t("People")}</Txt>
          <Pressable onPress={() => setPeople(people - 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Fewer people")}><Icon name="remove-circle-outline" size={30} color={C.green} /></Pressable>
          <Txt size={18} heavy center style={{ minWidth: 38 }}>{people}</Txt>
          <Pressable onPress={() => setPeople(people + 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("More people")}><Icon name="add-circle-outline" size={30} color={C.green} /></Pressable>
        </View>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Chip title={`🟢 ${t("Veg only")}`} on={diet === "veg"} onPress={() => setDiet("veg")} />
          <Chip title={`🍗 ${t("Veg + non-veg")}`} on={diet === "mixed"} onPress={() => setDiet("mixed")} />
        </View>
        <Btn title={`✨ ${t("Plan my week for me")}`} onPress={() => { setPlan(autoPlan(diet)); setFlipped({}); }} />
        {planned.length > 0 && <Btn small kind="plain" title={t("Clear week")} onPress={() => { setPlan({}); setFlipped({}); }} />}
      </Card>

      {DAYS.map((name, day) => (
        <Card key={name} style={{ gap: 0 }}>
          <Txt size={16} heavy style={{ marginBottom: 4 }}>{t(name)}</Txt>
          {MEALS.map((meal) => {
            const kit = kitBySlug(plan[slotKey(day, meal)]);
            return (
              <View key={meal} style={{ flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderColor: C.line, paddingVertical: 9 }}>
                <Pressable onPress={() => setSlot({ day, meal })} accessibilityRole="button" accessibilityLabel={`${t(name)} ${t(meal)}: ${kit ? t(kit.name) : t("Not planned")}`} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Emoji size={26}>{kit?.icon ?? "➕"}</Emoji>
                  <View style={{ flex: 1 }}>
                    <Txt size={12} color={C.muted}>{ICON[meal]} {t(meal)}</Txt>
                    <Txt bold color={kit ? C.ink : C.muted}>{kit ? t(kit.name) : t("Not planned")}</Txt>
                  </View>
                </Pressable>
                {kit && <Pressable onPress={() => router.push(`/recipe/${kit.slug}`)} hitSlop={8} accessibilityRole="button"><Txt size={13} bold color={C.green}>{t("Recipe")}</Txt></Pressable>}
              </View>
            );
          })}
        </Card>
      ))}

      <Card style={{ gap: 0 }}>
        <Txt size={18} heavy>🛒 {t("Grocery list for the week")}</Txt>
        <Txt size={13} color={C.muted} style={{ marginVertical: 4 }}>
          {list.length ? t("{meals} meals for {people} people. Untick what you already have at home.", { meals: planned.length, people }) : t("Pick a few meals above, or tap “Plan my week for me”. Your grocery list appears here.")}
        </Txt>
        {list.map((x) => {
          const p = x.product;
          const on = ticked(x);
          return (
            <Pressable key={p.id} disabled={!p.inStock} onPress={() => setFlipped((f) => ({ ...f, [p.id]: !f[p.id] }))} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !p.inStock }}
              style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, opacity: p.inStock ? 1 : 0.5 }}>
              <Icon name={on ? "checkbox" : "square-outline"} color={on ? C.green : "#A9B8AF"} />
              <Emoji size={24}>{p.icon}</Emoji>
              <View style={{ flex: 1 }}>
                <Txt bold>{t(p.name)}</Txt>
                <Txt size={12} color={C.muted}>{p.inStock ? `${x.qty} × ${unit(p.unit)} · ${t("{n} meals", { n: x.meals })}` : t("Sold out")}</Txt>
              </View>
              <Txt bold>{rupee(p.price * x.qty)}</Txt>
            </Pressable>
          );
        })}
      </Card>

      <Sheet open={!!slot} title={slot ? `${t(DAYS[slot.day])} · ${t(slot.meal)}` : ""} onClose={() => setSlot(null)}>
        <Btn small kind="plain" title={t("Not planned")} onPress={() => pick(null)} />
        {slot && choices(slot.meal, diet).map((k) => (
          <Pressable key={k.slug} onPress={() => pick(k.slug)} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 }}>
            <Emoji size={28}>{k.icon}</Emoji>
            <Txt size={15} bold style={{ flex: 1 }}>{t(k.name)}</Txt>
            <Txt size={12}>{k.veg ? "🟢" : "🔴"}</Txt>
          </Pressable>
        ))}
      </Sheet>
    </Page>
  );
}
