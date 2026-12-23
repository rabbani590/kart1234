// Packet facts, healthier swaps, food need chips and the shopping list of a plan. The rules and
// the texts are the website's.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { useCart } from "@/lib/cart";
import { useDiet } from "@/lib/diet";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";
import {
  fits, hasFacts, isFood, LOW_SODIUM_MG, LOW_SUGAR_G, NEEDS, NOT_MEDICAL, NUTRIENTS, PER_LABEL, per100, proteinPer10, swapsFor,
  type FoodFacts, type GroceryItem, type Need,
} from "@/lib/website";
import { FIT_LOOK, needLabel } from "./fit";
import { AddButton } from "./product";
import { Btn, Card, Chip, Emoji, Icon, Txt } from "./ui";

const DIET_LABEL: Record<NonNullable<FoodFacts["diet"]>, string> = { vegan: "Vegan", veg: "Vegetarian", egg: "Contains egg", nonveg: "Non-vegetarian" };
const PEANUT_LABEL: Record<NonNullable<FoodFacts["peanuts"]>, string> = { contains: "Contains peanuts", may: "May contain peanuts", none: "Packet names no peanuts" };

export function NeedChips({ value, onToggle }: { value: readonly Need[]; onToggle: (n: Need) => void }) {
  const t = useT();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {NEEDS.map((n) => <Chip key={n.id} title={`${value.includes(n.id) ? "✓" : n.icon} ${t(n.label)}`} on={value.includes(n.id)} onPress={() => onToggle(n.id)} />)}
    </View>
  );
}

export function PacketFacts({ product: p }: { product: Product }) {
  const t = useT();
  const needs = useDiet((s) => s.needs);
  if (!isFood(p)) return null;
  const n = p.nutrition;
  const f = p.food;
  const protein = proteinPer10(p);
  const facts = [
    ...(f?.diet ? [t(DIET_LABEL[f.diet])] : []),
    ...(f?.jain === undefined ? [] : [t(f.jain ? "Jain" : "Not Jain")]),
    ...(f?.peanuts ? [t(PEANUT_LABEL[f.peanuts])] : []),
  ];
  const why = (need: Need) => {
    if (need !== "low-sugar" && need !== "low-salt") return "";
    const sugar = need === "low-sugar";
    const x = per100(p, sugar ? "sugar" : "sodium");
    return x ? t(sugar ? "{n} g sugar {per}. Low means {max} g or less." : "{n} mg sodium {per}. Low means {max} mg or less.", { n: Math.round(x.value * 10) / 10, per: t(PER_LABEL[x.of]), max: sugar ? LOW_SUGAR_G[x.of] : LOW_SODIUM_MG }) : "";
  };
  return (
    <Card style={{ gap: 10 }}>
      <Txt size={16} heavy>{t("Facts from the packet")}</Txt>
      {!hasFacts(p) && <Txt color={C.muted}>{t("Not known yet. Please read the packet when it comes.")}</Txt>}
      {facts.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {facts.map((x) => <View key={x} style={{ borderRadius: 99, backgroundColor: C.offwhite, paddingHorizontal: 10, paddingVertical: 5 }}><Txt size={13} bold>{x}</Txt></View>)}
        </View>
      )}
      {n && (
        <View>
          <Txt size={12} color={C.muted}>{t(PER_LABEL[n.per])}</Txt>
          {NUTRIENTS.map((x) => (
            <View key={x.key} style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: C.line, paddingVertical: 6 }}>
              <Txt style={{ flex: 1 }} color={C.muted}>{t(x.label)}</Txt>
              {n[x.key] === undefined ? <Txt color={C.muted}>{t("Not known")}</Txt> : <Txt bold>{n[x.key]} {x.unit}</Txt>}
            </View>
          ))}
        </View>
      )}
      {!!protein && <Txt bold color={C.greenDark}>💪 {t("{n} g protein for ₹10", { n: protein.toFixed(1) })}</Txt>}
      {needs.length > 0 && (
        <View style={{ gap: 8 }}>
          <Txt bold>{t("Your food needs")}</Txt>
          {needs.map((need) => {
            const look = FIT_LOOK[fits(need, p)];
            return (
              <View key={need} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                <View style={{ flex: 1 }}>
                  <Txt bold>{t(needLabel(need))}</Txt>
                  {why(need) ? <Txt size={12} color={C.muted}>{why(need)}</Txt> : null}
                </View>
                <View style={{ borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: look.bg }}><Txt size={12} bold color={look.fg}>{look.mark} {t(look.label)}</Txt></View>
              </View>
            );
          })}
          {needs.includes("low-sugar") && <Txt size={12} color={C.muted}>{t("Low sugar looks only at sugar. Rice, bread and other starchy food raise blood sugar too.")}</Txt>}
        </View>
      )}
      <Txt size={12} color={C.muted}>{t("Typed in by the store from the packet. The maker can change a recipe, so read the packet before you eat.")} {t(NOT_MEDICAL)}</Txt>
      {!needs.length && <Btn small kind="soft" title={t("Set your food needs")} onPress={() => router.push("/diet")} />}
      <SwapIdeas products={[p]} />
    </Card>
  );
}

/** One idea for each item that has one, leaving out what is sold out. `card`: in a box of its own. */
export function SwapIdeas({ products, card }: { products: Product[]; card?: boolean }) {
  const t = useT();
  const unit = useUnit();
  const needs = useDiet((s) => s.needs);
  const inCart = useCart((s) => s.items);
  const { list } = useProducts();
  const has = new Set(products.map((p) => p.id));
  const seen = new Set<number>();
  const swaps = products.flatMap((p) => {
    const s = swapsFor(p, needs, list).find((x) => !has.has(x.to.id) && !seen.has(x.to.id) && (x.to.inStock || inCart[x.to.id]));
    if (s) seen.add(s.to.id);
    return s ? [s] : [];
  }).slice(0, 3);
  if (!swaps.length) return null;
  const body = (
    <>
      <Txt size={card ? 16 : 14} heavy>🔁 {t("You could try instead")}</Txt>
      {swaps.map((s) => (
        <View key={s.from.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable onPress={() => router.push(`/product/${s.to.id}`)} accessibilityRole="button" accessibilityLabel={t(s.to.name)}><Emoji size={30}>{s.to.icon}</Emoji></Pressable>
          <View style={{ flex: 1, gap: 1 }}>
            <Txt bold>{t(s.to.name)}</Txt>
            <Txt size={12} color={C.muted}>{unit(s.to.unit)} · {rupee(s.to.price)}</Txt>
            <Txt size={12} color={C.muted}>{t("In place of {name}.", { name: t(s.from.name) })} {t(s.note)}</Txt>
            {s.facts.map((f) => {
              const n = NUTRIENTS.find((x) => x.key === f.key)!;
              return <Txt key={f.key} size={12} bold color={C.greenDark}>{t(n.label)} {t(PER_LABEL[f.of])}: {f.to} {n.unit} ({t(s.from.name)}: {f.from} {n.unit})</Txt>;
            })}
          </View>
          <View style={{ width: 78 }}><AddButton product={s.to} /></View>
        </View>
      ))}
    </>
  );
  return card ? <Card style={{ gap: 12 }}>{body}</Card> : <View style={{ gap: 12, borderTopWidth: 1, borderColor: C.line, paddingTop: 12 }}>{body}</View>;
}

/** What to buy for a plan. Items people usually have at home start unticked. */
export function useBuyList(items: GroceryItem[]) {
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const ticked = (x: GroceryItem) => x.product.inStock && x.optional === !!flipped[x.product.id];
  const chosen = items.filter(ticked);
  return { items, ticked, chosen, total: chosen.reduce((n, x) => n + x.product.price * x.qty, 0), flip: (id: number) => setFlipped((f) => ({ ...f, [id]: !f[id] })) };
}
type List = ReturnType<typeof useBuyList>;

export function BuyList({ list, title }: { list: List; title: string }) {
  const t = useT();
  const unit = useUnit();
  if (!list.items.length) return null;
  return (
    <Card style={{ gap: 0 }}>
      <Txt size={18} heavy>🛒 {title}</Txt>
      <Txt size={13} color={C.muted} style={{ marginVertical: 4 }}>{t("Untick what you already have at home.")}</Txt>
      {list.items.map((x) => {
        const p = x.product;
        const on = list.ticked(x);
        return (
          <Pressable key={p.id} disabled={!p.inStock} onPress={() => list.flip(p.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !p.inStock }}
            style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, opacity: p.inStock ? 1 : 0.5 }}>
            <Icon name={on ? "checkbox" : "square-outline"} color={on ? C.green : "#A9B8AF"} />
            <Emoji size={24}>{p.icon}</Emoji>
            <View style={{ flex: 1 }}>
              <Txt bold>{t(p.name)}</Txt>
              <Txt size={12} color={C.muted}>{p.inStock ? `${x.qty} × ${unit(p.unit)}` : t("Sold out")}</Txt>
            </View>
            <Txt bold>{rupee(p.price * x.qty)}</Txt>
          </Pressable>
        );
      })}
    </Card>
  );
}

/** The page's bottom button that puts the ticked items in the cart. */
export function BuyButton({ list }: { list: List }) {
  const t = useT();
  const addMany = useCart((s) => s.addMany);
  return (
    <Btn icon="cart-outline" title={`${t("Add {n} items", { n: list.chosen.length })} · ${rupee(list.total)}`} disabled={!list.chosen.length} onPress={() => {
      const added = addMany(list.chosen.map((x) => ({ id: x.product.id, qty: x.qty })));
      router.push(added < list.chosen.length ? "/cart?missed=1" : "/cart");
    }} />
  );
}
