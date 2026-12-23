// "Half or full? Raita?" Asked when ADD is pressed on a dish that has sizes or add-ons.
import { useState } from "react";
import { Pressable, View } from "react-native";
import { MAX_QTY, useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { C } from "@/lib/theme";
import type { ItemOption, Product } from "@/lib/types";
import { baseId, healthyOf, lineId, nutritionLine, splitAddons, usualSize } from "@/lib/website";
import { AddButton } from "./product";
import { Btn, Icon, Radio, Sheet, Txt } from "./ui";
import { VegMark } from "./veg-mark";

/** The ADD button of such a dish: opens the choices, and says how many are in the cart. */
export function ChooseButton({ item: p }: { item: Product }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const inCart = useCart((s) => Object.entries(s.items).reduce((n, [id, q]) => (baseId(Number(id)) === p.id ? n + q : n), 0));
  if (!p.inStock) return <AddButton product={p} />;
  const full = p.stock <= inCart;
  return (
    <View style={{ gap: 2 }}>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={full}
        accessibilityRole="button"
        accessibilityLabel={`${t("Add")} ${t(p.name)}`}
        style={({ pressed }) => ({ height: 34, borderRadius: 9, borderWidth: 1.5, borderColor: C.green, backgroundColor: C.mint, alignItems: "center", justifyContent: "center", opacity: full ? 0.4 : pressed ? 0.7 : 1 })}
      >
        <Txt size={14} heavy color={C.green}>{t("ADD")}{inCart > 0 && ` · ${inCart}`}</Txt>
      </Pressable>
      <Txt size={11} color={C.muted} center>{t("Options")}</Txt>
      {open && <OptionsSheet item={p} left={p.stock - inCart} onClose={() => setOpen(false)} />}
    </View>
  );
}

/** onPick: take the choice somewhere else than the cart. */
export function OptionsSheet({ item: p, left, onClose, onPick }: { item: Product; left: number; onClose: () => void; onPick?: (id: number, qty: number) => void }) {
  const t = useT();
  const unit = useUnit();
  const { healthy, extras } = splitAddons(p.addons);
  const addMany = useCart((s) => s.addMany);
  const [size, setSize] = useState(usualSize(p)?.id ?? null);
  const [addons, setAddons] = useState<number[]>([]);
  const [qty, setQty] = useState(1);
  const has = (o: ItemOption) => addons.includes(o.id);
  const toggle = (o: ItemOption) => setAddons((l) => (has(o) ? l.filter((x) => x !== o.id) : [...l, o.id]));
  const one = (p.sizes?.find((s) => s.id === size)?.price ?? p.price) + (p.addons ?? []).filter(has).reduce((n, a) => n + a.price, 0);
  const most = Math.min(MAX_QTY, left);
  return (
    <Sheet open title={t(p.name)} onClose={onClose}>
      {!!p.sizes?.length && (
        <View accessibilityRole="radiogroup">
          <Txt size={15} heavy>{t("Choose a size")}</Txt>
          {p.sizes.map((s) => <Choice key={s.id} option={s} on={size === s.id} role="radio" price={rupee(s.price)} onPress={() => setSize(s.id)} />)}
        </View>
      )}
      {healthy.length > 0 && (
        <View style={{ gap: 8, paddingVertical: 6 }}>
          <Txt size={15} heavy>🌿 {t("Make it healthy")}</Txt>
          <Txt size={12} color={C.muted}>{t("The restaurant cooks it this way for you")}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {healthy.map((a) => {
              const on = has(a);
              const facts = nutritionLine(a.nutrition, t);
              return (
                <Pressable key={a.id} onPress={() => toggle(a)} disabled={a.off} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: !!a.off }} accessibilityLabel={unit(a.name)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, maxWidth: "100%", paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5, borderColor: on ? C.green : C.line, backgroundColor: on ? C.green : C.white, opacity: a.off ? 0.45 : 1 }}>
                  <Txt size={14} color={on ? C.white : C.ink}>{on ? "✓" : healthyOf(a)!.icon}</Txt>
                  {healthyOf(a)!.food && a.veg !== undefined && <VegMark veg={a.veg} />}
                  <Txt size={14} bold color={on ? C.white : C.ink} style={{ flexShrink: 1 }}>{unit(a.name)}{facts ? ` (${facts})` : ""}{a.price > 0 ? ` + ${rupee(a.price)}` : ""}{a.off ? ` · ${t("Sold out")}` : ""}</Txt>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      {extras.length > 0 && (
        <View>
          <Txt size={15} heavy>{t("Add extras")} <Txt size={12} color={C.muted}>{t("If you like")}</Txt></Txt>
          {extras.map((a) => (
            <Choice key={a.id} option={a} on={has(a)} role="checkbox" price={a.price ? `+ ${rupee(a.price)}` : t("FREE")}
              onPress={() => toggle(a)} />
          ))}
        </View>
      )}
      <View style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingTop: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: C.green }}>
          <Step icon="remove" label={t("One less")} off={qty <= 1} onPress={() => setQty(qty - 1)} />
          <Txt size={17} heavy color={C.green} center style={{ minWidth: 24 }}>{qty}</Txt>
          <Step icon="add" label={t("One more")} off={qty >= most} onPress={() => setQty(qty + 1)} />
        </View>
        <Btn
          title={`${t(onPick ? "Add" : "Add to cart")} · ${rupee(one * qty)}`}
          style={{ flex: 1 }}
          onPress={() => {
            onClose();
            const id = lineId(p.id, size, addons);
            if (onPick) onPick(id, qty);
            else addMany([{ id, qty }]);
          }}
        />
      </View>
    </Sheet>
  );
}

function Choice({ option: o, on, role, price, onPress }: { option: ItemOption; on: boolean; role: "radio" | "checkbox"; price: string; onPress: () => void }) {
  const t = useT();
  const unit = useUnit();
  return (
    <Pressable onPress={onPress} disabled={o.off} accessibilityRole={role} accessibilityState={{ checked: on, disabled: !!o.off }} accessibilityLabel={`${unit(o.name)}, ${price}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, borderBottomWidth: 1, borderColor: C.line, opacity: o.off ? 0.45 : 1 }}>
      {role === "radio" ? <Radio on={on} /> : <Icon name={on ? "checkbox" : "square-outline"} color={on ? C.green : "#A9B8AF"} />}
      {o.veg !== undefined && <VegMark veg={o.veg} />}
      <View style={{ flex: 1 }}>
        <Txt size={15}>{unit(o.name)}{o.off ? ` · ${t("Sold out")}` : ""}</Txt>
        {nutritionLine(o.nutrition, t) ? <Txt size={12} color={C.muted}>{nutritionLine(o.nutrition, t)}</Txt> : null}
      </View>
      <Txt size={15} bold>{price}</Txt>
    </Pressable>
  );
}

const Step = ({ icon, label, off, onPress }: { icon: "add" | "remove"; label: string; off: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={label} style={{ width: 44, height: "100%", alignItems: "center", justifyContent: "center", opacity: off ? 0.35 : 1 }}>
    <Icon name={icon} size={20} color={C.green} />
  </Pressable>
);
