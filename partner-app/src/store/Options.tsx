// Sizes ("Half", ₹120) and add-ons ("Raita", ₹20) in the item form.
import { Pressable, View } from "react-native";
import { c } from "../theme";
import { Button, Card, Chips, Field, OnOff, Row, T } from "../ui";
import { decimal, factsDraft, fromFacts, HEALTHY, type FactsDraft } from "./healthy";
import type { ItemOption, Nutrition } from "./types";

/** A size or add-on while it is being typed. */
export type OptionDraft = { id?: number; name: string; price: string; veg?: boolean; off?: boolean; nutrition?: Nutrition | null } & Partial<FactsDraft>;
export const drafts = (list?: ItemOption[]): OptionDraft[] => (list ?? []).map((o) => ({ ...o, ...factsDraft(o.nutrition), price: String(o.price) }));
export const fromDrafts = (list: OptionDraft[]) => list.map(({ kcal = "", protein = "", ...o }) => ({ ...o, name: o.name.trim(), price: Number(o.price), nutrition: fromFacts({ kcal, protein }, o.nutrition) }));
export const draftsReady = (list: OptionDraft[], free: boolean) => list.every((o) => o.name.trim() && o.price !== "" && (free || Number(o.price)));

/** Calories and protein of one serving. */
export function FactFields({ value, of, onChange }: { value: Partial<FactsDraft>; of: string; onChange: (change: Partial<FactsDraft>) => void }) {
  return (
    <Row>
      <View style={{ flex: 1 }}><Field label="Calories (kcal)" accessibilityLabel={`${of}: calories`} placeholder="Not known" inputMode="decimal" value={value.kcal ?? ""} onChangeText={(v) => onChange({ kcal: decimal(v) })} /></View>
      <View style={{ flex: 1 }}><Field label="Protein (g)" accessibilityLabel={`${of}: protein in grams`} placeholder="Not known" inputMode="decimal" value={value.protein ?? ""} onChangeText={(v) => onChange({ protein: decimal(v) })} /></View>
    </Row>
  );
}

/** The healthy ways this kitchen can cook the dish. `list` is the item's whole add-on list. */
export function HealthyRows({ list, max, onChange }: { list: OptionDraft[]; max: number; onChange: (list: OptionDraft[]) => void }) {
  return (
    <Card>
      <T bold>🌿 Make it healthy</T>
      <T small muted>Switch on only what your kitchen really does for this dish. The customer's choice is shown on the order.</T>
      {HEALTHY.map((h) => {
        const o = list.find((x) => x.name.trim().toLowerCase() === h.name.toLowerCase());
        const set = (change: Partial<OptionDraft>) => onChange(list.map((x) => (x === o ? { ...x, ...change } : x)));
        const flip = (on: boolean) => onChange(on ? [...list, { name: h.name, price: h.food ? "" : "0" }] : list.filter((x) => x !== o));
        return (
          <View key={h.name} style={{ gap: 6 }}>
            <Row style={{ justifyContent: "space-between" }}>
              <T>{h.icon} {h.name}</T>
              {o || list.length < max ? <OnOff label={h.name} value={!!o} onChange={flip} /> : <T small muted>16 choices is the most</T>}
            </Row>
            {o && h.food && (
              <>
                <Field label="Price of the extra protein ₹" inputMode="numeric" value={o.price} onChangeText={(v) => set({ price: v.replace(/\D/g, "").slice(0, 6) })} />
                <Chips value={o.veg === undefined ? "" : o.veg ? "yes" : "no"} onChange={(k) => set({ veg: k === "yes" })} options={[{ key: "yes", label: "🟢 Veg" }, { key: "no", label: "🔴 Non-veg" }]} />
                <FactFields value={o} of={h.name} onChange={set} />
              </>
            )}
          </View>
        );
      })}
    </Card>
  );
}

export function OptionRows({ what, title, hint, example, list, max, veg, facts, onChange }: {
  what: string; title: string; hint: string; example: string; list: OptionDraft[]; max: number; veg?: boolean; facts?: boolean; onChange: (list: OptionDraft[]) => void;
}) {
  const set = (i: number, change: Partial<OptionDraft>) => onChange(list.map((o, x) => (x === i ? { ...o, ...change } : o)));
  return (
    <Card>
      <T bold>{title}</T>
      <T small muted>{hint}</T>
      {list.map((o, i) => (
        <View key={o.id ?? `new-${i}`} style={{ gap: 6, borderTopWidth: 1, borderColor: c.line, paddingTop: 8 }}>
          <Row>
            <View style={{ flex: 1 }}><Field accessibilityLabel={`${what} ${i + 1} name`} placeholder={example} value={o.name} onChangeText={(name) => set(i, { name })} maxLength={30} /></View>
            <View style={{ width: 92 }}><Field accessibilityLabel={`${what} ${i + 1} price`} placeholder="₹" inputMode="numeric" value={o.price} onChangeText={(v) => set(i, { price: v.replace(/\D/g, "").slice(0, 6) })} /></View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${o.name || `${what} ${i + 1}`}`} hitSlop={10} onPress={() => onChange(list.filter((_, x) => x !== i))}><T bold size={20} muted>✕</T></Pressable>
          </Row>
          {facts && <FactFields value={o} of={o.name || `${what} ${i + 1}`} onChange={(change) => set(i, change)} />}
          <Row style={{ justifyContent: "space-between" }}>
            {veg ? <Chips value={o.veg === false ? "no" : "yes"} onChange={(k) => set(i, { veg: k === "yes" })} options={[{ key: "yes", label: "🟢 Veg" }, { key: "no", label: "🔴 Non-veg" }]} /> : <View />}
            <Row>
              <T small bold color={o.off ? c.red : c.greenDark}>{o.off ? "Sold out" : "Available"}</T>
              <OnOff label={`${o.name || `${what} ${i + 1}`} available`} value={!o.off} onChange={(on) => set(i, { off: !on })} />
            </Row>
          </Row>
        </View>
      ))}
      {list.length < max && <Button kind="plain" label={`+ ${what}`} onPress={() => onChange([...list, { name: "", price: "", ...(veg ? { veg: true } : {}) }])} />}
    </Card>
  );
}
