// A shopping list the app read (spoken, typed or from a photo): the customer checks each line, then adds them all.
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { MAX_QTY, useCart } from "@/lib/cart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import { picksTotal, readListLine, type ListLine } from "@/lib/website";
import { Btn, Card, Emoji, Icon, Sheet, Txt } from "./ui";

export type Row = ListLine & { key: number; qty: number };

let nextKey = 1;

export function useList() {
  const { byId } = useProducts();
  const addMany = useCart((s) => s.addMany);
  const [rows, setRows] = useState<Row[]>([]);
  const chosen = rows.flatMap((r) => (r.pick && byId.get(r.pick.id)?.inStock ? [{ id: r.pick.id, qty: r.qty }] : []));
  return {
    rows,
    chosen,
    count: chosen.reduce((n, p) => n + p.qty, 0),
    total: picksTotal(chosen),
    add: (lines: ListLine[]) => setRows((r) => [...r, ...lines.map((l) => ({ ...l, key: nextKey++, qty: Math.min(MAX_QTY, l.pick?.qty ?? 1) }))]),
    update: (key: number, change: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...change } : x))),
    drop: (key: number) => setRows((r) => r.filter((x) => x.key !== key)),
    clear: () => setRows([]),
    toCart: () => {
      addMany(chosen);
      setRows([]);
    },
  };
}
export type ShoppingList = ReturnType<typeof useList>;

/** `label`: what stands before the words we read, such as "We heard:". */
export function ListRows({ list, label }: { list: ShoppingList; label: string }) {
  const [sizing, setSizing] = useState<Row | null>(null);
  const [fixing, setFixing] = useState<number | null>(null);
  const { byId, groups } = useProducts();
  const t = useT();
  const unit = useUnit();
  const sizes = sizing?.pick ? (groups.get(byId.get(sizing.pick.id)?.group ?? "") ?? []) : [];
  return (
    <Card style={{ padding: 0, gap: 0 }}>
      {list.rows.map((r, i) => {
        const p = r.pick ? byId.get(r.pick.id) : undefined;
        const many = p ? (groups.get(p.group)?.length ?? 1) > 1 : false;
        return (
          <View key={r.key} style={{ padding: 12, gap: 8, borderTopWidth: i ? 1 : 0, borderColor: C.line }}>
            {fixing === r.key ? (
              <Fix text={r.read} onDone={(text) => {
                if (text) {
                  const line = readListLine(text);
                  list.update(r.key, { read: line.read, pick: line.pick, guess: line.guess, qty: Math.min(MAX_QTY, line.pick?.qty ?? 1) });
                }
                setFixing(null);
              }} />
            ) : (
              <Pressable onPress={() => setFixing(r.key)} accessibilityRole="button" accessibilityLabel={`${t("Fix this line")}: ${r.read}`} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Txt size={12} color={C.muted} numberOfLines={1} style={{ flex: 1 }}>{t(label)} “{r.read}”</Txt>
                <Icon name="pencil" size={15} color={C.green} />
              </Pressable>
            )}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Emoji size={30}>{p?.icon ?? "❓"}</Emoji>
              {p ? (
                <>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt bold>{t(p.name)}</Txt>
                    <Pressable disabled={!many} onPress={() => setSizing(r)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`${t("Pack size")}: ${unit(p.unit)}`} style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                      <Txt size={13} color={many ? C.greenDark : C.muted} bold={many}>{unit(p.unit)} · {rupee(p.price)}</Txt>
                      {many && <Icon name="chevron-down" size={13} color={C.greenDark} />}
                    </Pressable>
                    {!p.inStock ? <Txt size={12} bold color={C.red}>{t("Sold out")}</Txt> : r.guess ? <Txt size={12} bold color={C.amber}>{t("Check")}</Txt> : null}
                  </View>
                  <Qty value={r.qty} name={t(p.name)} onChange={(qty) => (qty ? list.update(r.key, { qty }) : list.drop(r.key))} />
                </>
              ) : (
                <>
                  <Txt style={{ flex: 1 }} color={C.muted}>{t("Couldn't match this")}</Txt>
                  <Pressable onPress={() => list.drop(r.key)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t("Remove")}><Icon name="close" color={C.muted} /></Pressable>
                </>
              )}
            </View>
          </View>
        );
      })}
      <Sheet open={!!sizing} title={t("Pack size")} onClose={() => setSizing(null)}>
        {sizes.map((v) => (
          <Btn key={v.id} kind={v.id === sizing?.pick?.id ? "soft" : "plain"} disabled={!v.inStock} title={`${unit(v.unit)} · ${v.inStock ? rupee(v.price) : t("Sold out")}`} onPress={() => {
            list.update(sizing!.key, { pick: { id: v.id, qty: sizing!.qty } });
            setSizing(null);
          }} />
        ))}
      </Sheet>
    </Card>
  );
}

function Fix({ text, onDone }: { text: string; onDone: (text: string) => void }) {
  const t = useT();
  const [v, setV] = useState(text);
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <TextInput autoFocus value={v} onChangeText={setV} onSubmitEditing={() => onDone(v.trim())} accessibilityLabel={t("Fix this line")} maxLength={100}
        style={{ flex: 1, minHeight: 42, borderWidth: 1.5, borderColor: C.green, borderRadius: 10, paddingHorizontal: 10, fontSize: 16, color: C.ink }} />
      <Btn small title={t("OK")} onPress={() => onDone(v.trim())} />
    </View>
  );
}

export function Qty({ value, name, onChange }: { value: number; name: string; onChange: (n: number) => void }) {
  const t = useT();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Pressable onPress={() => onChange(value - 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${t("One less")}: ${name}`}><Icon name={value === 1 ? "trash-outline" : "remove-circle-outline"} size={27} color={C.green} /></Pressable>
      <Txt size={16} heavy center style={{ minWidth: 22 }}>{value}</Txt>
      <Pressable onPress={() => onChange(Math.min(MAX_QTY, value + 1))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${t("One more")}: ${name}`}><Icon name="add-circle-outline" size={27} color={C.green} /></Pressable>
    </View>
  );
}

/** A box to type a list, or one more item. */
export function TypeList({ label, placeholder, button, lines, onSubmit }: { label: string; placeholder: string; button: string; lines?: boolean; onSubmit: (text: string) => void }) {
  const [v, setV] = useState("");
  const send = () => {
    if (!v.trim()) return;
    onSubmit(v);
    setV("");
  };
  return (
    <Card>
      <Txt bold>{label}</Txt>
      <TextInput value={v} onChangeText={setV} placeholder={placeholder} placeholderTextColor="#94A69B" multiline={lines} onSubmitEditing={lines ? undefined : send} accessibilityLabel={label} maxLength={1000}
        style={{ minHeight: lines ? 96 : 48, borderWidth: 1.5, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, color: C.ink, textAlignVertical: lines ? "top" : "center" }} />
      <Btn small kind="soft" title={button} disabled={!v.trim()} onPress={send} />
    </Card>
  );
}

export function AddListButton({ list }: { list: ShoppingList }) {
  const t = useT();
  if (!list.count) return null;
  return (
    <Btn icon="cart-outline" title={t("Add {n} items · {amount}", { n: list.count, amount: rupee(list.total) })} onPress={() => {
      list.toCart();
      router.push("/cart");
    }} />
  );
}
