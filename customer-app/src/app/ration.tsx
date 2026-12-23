import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { BoxCard, useBoxes } from "@/components/box-card";
import { Hero, Soon } from "@/components/local";
import { Btn, Card, Chip, Emoji, Icon, Notice, Page, Sheet, Txt } from "@/components/ui";
import { useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useRation } from "@/lib/ration";
import { useProducts, useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";
import { makeRation, RATION_PEOPLE, type RationLine } from "@/lib/website";

const BUDGETS = [null, 2000, 3000, 5000];
const without = <T,>(o: Record<string, T>, key: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

/** A month's groceries for the family, within a budget, from what the shop has in stock. */
export default function Ration() {
  const t = useT();
  const unit = useUnit();
  const { people: asked } = useLocalSearchParams<{ people?: string }>();
  const wish = useRation();
  const { people, budget, change } = wish;
  const { list } = useProducts();
  const load = useShop((s) => s.load);
  const boxes = useBoxes("ration"); // baskets the store put together itself
  useEffect(() => void load(), [load]); // the page can be opened before the home screen
  const [typing, setTyping] = useState<string | null>(null); // the budget box, while it is being typed in
  const [swap, setSwap] = useState<RationLine | null>(null);
  useEffect(() => {
    const n = Number(asked);
    const set = () => { if (Number.isInteger(n) && n >= 1 && n <= 15 && n !== useRation.getState().people) useRation.getState().setPeople(n); };
    if (useRation.persist.hasHydrated()) return set();
    return useRation.persist.onFinishHydration(set);
  }, [asked]);
  const r = useMemo(() => makeRation(list, (p) => p.stock, wish), [list, wish]);
  const over = budget !== null && r.total > budget ? r.total - budget : 0;
  const some = r.lines.length + r.athome.length + r.left.length > 0;
  const changed = wish.home.length > 0 || wish.must.length > 0 || Object.keys(wish.qty).length > 0 || Object.keys(wish.choose).length > 0;

  const tick = (key: string, home: boolean) => change((w) => ({ home: home ? w.home.filter((k) => k !== key) : [...w.home, key], qty: without(w.qty, key), must: w.must.filter((k) => k !== key) }));
  const setQty = (l: RationLine, n: number) => {
    const key = l.staple.key;
    change((w) => (n > 0 ? { qty: { ...w.qty, [key]: n }, choose: { ...w.choose, [key]: l.product.id } } : { home: [...w.home, key], qty: without(w.qty, key) }));
  };
  const choose = (p: Product) => {
    if (swap) change((w) => ({ choose: { ...w.choose, [swap.staple.key]: p.id }, qty: without(w.qty, swap.staple.key) }));
    setSwap(null);
  };

  const row = (l: RationLine, home: boolean) => (
    <View key={l.staple.key} style={{ flexDirection: "row", alignItems: "center", gap: 9, borderTopWidth: 1, borderColor: C.line, paddingVertical: 10 }}>
      <Pressable onPress={() => tick(l.staple.key, home)} hitSlop={8} accessibilityRole="checkbox" accessibilityLabel={t(l.product.name)} accessibilityState={{ checked: !home }}>
        <Icon name={home ? "square-outline" : "checkbox"} color={home ? "#A9B8AF" : C.green} />
      </Pressable>
      <Emoji size={26}>{l.product.icon}</Emoji>
      <View style={{ flex: 1 }}>
        <Txt bold color={home ? C.muted : C.ink}>{t(l.product.name)}</Txt>
        <Txt size={12} color={C.muted}>{home ? t("Already at home") : `${unit(l.product.unit)} · ${rupee(l.product.price)}`}</Txt>
        {!home && l.less && <Txt size={12} bold color={C.amber}>{t("Less than a month's need")}</Txt>}
        {!home && l.choices.length > 1 && (
          <Pressable onPress={() => setSwap(l)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("Change {name}", { name: t(l.staple.name) })}><Txt size={13} bold color={C.greenDark}>{t("Change")} ›</Txt></Pressable>
        )}
      </View>
      {!home && (
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Pressable onPress={() => setQty(l, l.qty - 1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("One less")}><Icon name="remove-circle-outline" size={28} color={C.green} /></Pressable>
            <Txt size={16} heavy center style={{ minWidth: 22 }}>{l.qty}</Txt>
            <Pressable disabled={l.qty >= l.stock} onPress={() => setQty(l, l.qty + 1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("One more")} style={{ opacity: l.qty >= l.stock ? 0.4 : 1 }}><Icon name="add-circle-outline" size={28} color={C.green} /></Pressable>
          </View>
          <Txt bold>{rupee(l.product.price * l.qty)}</Txt>
        </View>
      )}
    </View>
  );

  return (
    <Page title={t("Monthly ration")} footer={some ? (
      <View style={{ gap: 6 }}>
        <Txt size={12} center bold={over > 0} color={over ? C.amber : C.muted}>{over ? t("{amount} over your budget", { amount: rupee(over) }) : t("{n} items. Delivery is added at checkout.", { n: r.lines.length })}</Txt>
        <Btn icon="cart-outline" title={`${t("Add all to cart")} · ${rupee(r.total)}`} disabled={!r.lines.length} onPress={() => {
          const added = useCart.getState().addMany(r.lines.map((l) => ({ id: l.product.id, qty: l.qty })));
          router.push(added < r.lines.length ? "/cart?missed=1" : "/cart");
        }} />
      </View>
    ) : undefined}>
      <Hero icon="🧺" title={t("Monthly ration")} text={t("Choose how many people and your budget. We fill a basket with a month's groceries. You check it, then order.")} tint={["#FEF3C7", C.mint]} />
      <Card style={{ gap: 12 }}>
        <Txt bold size={15}>{t("How many people?")}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          {RATION_PEOPLE.map((n) => <Chip key={n} title={t("{n} people", { n })} on={people === n} onPress={() => wish.setPeople(n)} />)}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable onPress={() => wish.setPeople(people - 1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("Fewer people")}><Icon name="remove-circle-outline" size={30} color={C.green} /></Pressable>
            <Txt size={18} heavy center style={{ minWidth: 26 }}>{people}</Txt>
            <Pressable onPress={() => wish.setPeople(people + 1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={t("More people")}><Icon name="add-circle-outline" size={30} color={C.green} /></Pressable>
          </View>
        </View>
        <Txt bold size={15}>{t("Budget for the month")}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          {BUDGETS.map((b) => <Chip key={b ?? 0} title={b ? rupee(b) : t("No limit")} on={budget === b} onPress={() => { wish.setBudget(b); setTyping(null); }} />)}
          <TextInput keyboardType="number-pad" maxLength={6} accessibilityLabel={t("Type your budget")} placeholder={`₹ ${t("Other")}`} placeholderTextColor="#94A69B"
            value={typing ?? (budget && !BUDGETS.includes(budget) ? String(budget) : "")}
            onChangeText={(v) => {
              const n = v.replace(/\D/g, "");
              setTyping(n);
              wish.setBudget(Number(n) || null);
            }}
            style={{ minWidth: 84, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14, fontWeight: "700", color: C.ink }} />
        </View>
      </Card>

      {!some && <Soon />}
      {some && (
        <Card style={{ gap: 0 }}>
          <Txt size={18} heavy>🛒 {t("One month for {n} people", { n: people })}</Txt>
          <Txt size={13} color={C.muted} style={{ marginVertical: 6 }}>{t("These are usual amounts for a month. Untick what you have at home and change anything you like.")}</Txt>
          {!r.lines.length && r.left.length > 0 && <Notice kind="warn">{t("This budget is too small for the first items. Try a bigger one.")}</Notice>}
          {r.lines.map((l) => row(l, false))}
          {r.athome.map((l) => row(l, true))}
          {changed && <Btn small kind="plain" title={`↺ ${t("Undo my changes")}`} onPress={wish.reset} />}
        </Card>
      )}
      {r.left.length > 0 && (
        <Card style={{ gap: 10, backgroundColor: "#FFFBEB" }}>
          <Txt bold>{t("Left out to stay in your budget")}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {r.left.map((l) => (
              <Pressable key={l.staple.key} onPress={() => change((w) => ({ must: [...w.must, l.staple.key] }))} accessibilityRole="button" accessibilityLabel={`${t("Add")} ${t(l.product.name)}`}
                style={{ borderWidth: 1, borderColor: C.line, borderRadius: 12, backgroundColor: C.white, paddingHorizontal: 10, paddingVertical: 8 }}>
                <Txt size={13} bold>{l.product.icon} {t(l.product.name)} · {rupee(l.product.price * l.qty)} <Txt size={13} bold color={C.greenDark}>+ {t("Add")}</Txt></Txt>
              </Pressable>
            ))}
          </View>
        </Card>
      )}
      {list.length > 0 && r.missing.length > 0 && (
        <Card style={{ gap: 4 }}>
          <Txt bold>{t("Not in our shop right now")}</Txt>
          <Txt size={13} color={C.muted}>{r.missing.map((s) => t(s.name)).join(", ")}</Txt>
        </Card>
      )}

      {boxes.length > 0 && <Txt size={18} heavy>{t("Baskets chosen by our store")}</Txt>}
      {boxes.map((b) => <BoxCard key={b.id} box={b} />)}

      <Sheet open={!!swap} title={swap ? t(swap.staple.name) : ""} onClose={() => setSwap(null)}>
        {swap?.choices.map((p) => (
          <Pressable key={p.id} onPress={() => choose(p)} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 }}>
            <Emoji size={28}>{p.icon}</Emoji>
            <View style={{ flex: 1 }}><Txt size={15} bold>{t(p.name)}</Txt><Txt size={12} color={C.muted}>{unit(p.unit)}</Txt></View>
            <Txt bold>{rupee(p.price)}</Txt>
            {p.id === swap.product.id && <Icon name="checkmark" color={C.green} />}
          </Pressable>
        ))}
      </Sheet>
    </Page>
  );
}
