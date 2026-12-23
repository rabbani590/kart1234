// A ready box the admin made (Kids corner, gym packs, diet and ration baskets).
import { Pressable, View } from "react-native";
import { MAX_QTY, useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";
import { useProducts, useShop } from "@/lib/shop";
import { say } from "@/lib/speech";
import { C } from "@/lib/theme";
import type { BoxKind, Product, ReadyBox } from "@/lib/types";
import { Emoji, Icon, Txt } from "./ui";

const NONE: ReadyBox[] = [];

/** The boxes on sale of one kind; none while a product in one is not sold any more. */
export function useBoxes(kind: BoxKind): ReadyBox[] {
  const boxes = useShop((s) => s.config?.boxes?.[kind]) ?? NONE;
  const { byId } = useProducts();
  return boxes.filter((b) => b.items.length > 0 && b.items.every((i) => byId.has(i.id)));
}

/** Tap the picture to hear what is in it; one button puts all of it in the cart. */
export function BoxCard({ box }: { box: ReadyBox }) {
  const t = useT();
  const unit = useUnit();
  const lang = useLang((s) => s.lang);
  const { byId } = useProducts();
  const cart = useCart((s) => s.items);
  const addMany = useCart((s) => s.addMany);
  const lines = box.items.flatMap(({ id, qty }) => {
    const p = byId.get(id);
    return p ? [{ p, qty }] : [];
  });
  if (!lines.length || lines.length < box.items.length) return null;

  const whole = (count: (p: Product) => number) => Math.min(...lines.map((l) => Math.floor(count(l.p) / l.qty)));
  const inCart = whole((p) => cart[p.id] ?? 0);
  const soldOut = whole((p) => p.stock) < 1;
  const canAdd = whole((p) => Math.min(MAX_QTY, p.stock) - (cart[p.id] ?? 0)) >= 1;
  const price = lines.reduce((n, l) => n + l.p.price * l.qty, 0);
  const mrp = lines.reduce((n, l) => n + l.p.mrp * l.qty, 0);
  const name = (lang === "te" && box.nameTe) || t(box.name);
  const inside = lines.map((l) => (l.qty > 1 ? `${l.qty} ${t(l.p.name)}` : t(l.p.name))).join(", ");
  const spoken = `${name}. ${inside}. ${price} ${lang === "te" ? "రూపాయలు" : "rupees"}`;
  const label = soldOut ? t("Sold out for now") : !canAdd ? t("No more left") : inCart ? `+ ${t("Add one more")}` : `+ ${t("Add this box")}`;

  return (
    <View style={{ backgroundColor: C.white, borderRadius: 24, borderWidth: 2, borderColor: inCart ? C.green : C.line, padding: 12, gap: 12 }}>
      <Pressable onPress={() => void say(spoken, lang === "te" ? "te-IN" : "en-IN")} accessibilityRole="button" accessibilityLabel={`${spoken}. ${t("Tap to hear")}`}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, padding: 12, backgroundColor: pressed ? C.mint : C.offwhite })}>
        <Emoji size={54}>{box.icon}</Emoji>
        <View style={{ flex: 1 }}>
          <Txt size={18} bold>{name}</Txt>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
            <Txt size={24} heavy>{rupee(price)}</Txt>
            {mrp > price && <Txt size={13} color={C.muted} style={{ textDecorationLine: "line-through" }}>{rupee(mrp)}</Txt>}
          </View>
        </View>
        <Icon name="volume-high" size={22} color={C.greenDark} />
      </Pressable>
      {lines.map(({ p, qty }) => (
        <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4 }}>
          <Emoji size={28}>{p.icon}</Emoji>
          <View style={{ flex: 1 }}>
            <Txt size={15} bold>{t(p.name)}</Txt>
            <Txt size={13} color={C.muted}>{unit(p.unit)}</Txt>
          </View>
          {qty > 1 && <Txt size={15} heavy>× {qty}</Txt>}
        </View>
      ))}
      {inCart > 0 && <Txt size={15} bold center color={C.greenDark}>✓ {t("In your cart: {n}", { n: inCart })}</Txt>}
      <Pressable onPress={() => addMany(box.items)} disabled={!canAdd} accessibilityRole="button" accessibilityLabel={`${label}: ${name}`}
        style={({ pressed }) => ({ height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: !canAdd ? C.offwhite : pressed ? C.greenDark : C.green })}>
        <Txt size={18} heavy color={canAdd ? C.white : C.muted}>{label}</Txt>
      </Pressable>
    </View>
  );
}
