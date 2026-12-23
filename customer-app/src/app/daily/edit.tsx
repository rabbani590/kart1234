import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { OptionsSheet } from "@/components/options";
import { Pic } from "@/components/shops";
import { Btn, Card, Chip, Emoji, Field, goBack, Icon, Loading, Notice, Page, Radio, Txt } from "@/components/ui";
import { VegMark } from "@/components/veg-mark";
import { api } from "@/lib/api";
import { addressText, rupee } from "@/lib/format";
import { translate, useT, useUnit } from "@/lib/i18n";
import { useRepeats, type Bill, type Repeat, type RepeatOptions } from "@/lib/repeats";
import { defaultAddress, useSession } from "@/lib/session";
import { onePerGroup, useArea, useProducts } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Product } from "@/lib/types";
import { addDays, baseId, dayText, EVERY_DAY, hasOptions, pickedItem, WEEKDAYS } from "@/lib/website";

const MAX = 20;

/** Starts a daily delivery (?kind=daily&items=12:1,30:2) or a tiffin (?kind=tiffin&shop=ST03), or changes one (?id=). */
export default function EditDaily() {
  const t = useT();
  const { id, kind, shop, items } = useLocalSearchParams<{ id?: string; kind?: string; shop?: string; items?: string }>();
  const areaId = useArea()?.id;
  const loggedIn = useSession((s) => s.loggedIn);
  const { options, list, error, load, loadOptions } = useRepeats();
  useFocusEffect(useCallback(() => void loadOptions(areaId), [areaId, loadOptions]));
  useEffect(() => {
    if (id && loggedIn && !list) void load();
  }, [id, loggedIn, list, load]);
  const plan = list?.find((r) => r.id === id);
  if (!options || (id && !plan)) {
    return <Page title={t("Daily deliveries")}>{error ? <Notice kind="error">{t(error)}</Notice> : <Loading />}</Page>;
  }
  return <Form plan={plan} options={options} tiffin={plan ? plan.kind === "tiffin" : kind === "tiffin" || !!shop} shop={shop} items={items} />;
}

function readItems(q = "") {
  const out: Record<number, number> = {};
  for (const part of q.split(",")) {
    const [id, qty] = part.split(":").map(Number);
    if (Number.isInteger(id) && id > 0) out[id] = qty > 0 && qty <= MAX ? Math.floor(qty) : 1;
  }
  return out;
}

function Form({ plan, options, tiffin, shop: wanted, items: given }: { plan?: Repeat; options: RepeatOptions; tiffin: boolean; shop?: string; items?: string }) {
  const t = useT();
  const unit = useUnit();
  const { loggedIn, addresses } = useSession();
  const { list: products, byId } = useProducts();
  const put = useRepeats((s) => s.put);
  const now = Date.now();

  const [shopId, setShopId] = useState(plan?.shop?.id ?? wanted ?? (options.tiffins.length === 1 ? options.tiffins[0].shop.id : undefined));
  const shop = options.tiffins.find((x) => x.shop.id === shopId);
  const [items, setItems] = useState<Record<number, number>>(() => (plan ? Object.fromEntries(plan.lines.map((l) => [l.productId, l.qty])) : readItems(given)));
  const windows = tiffin ? options.meals.map((m) => m.window) : options.windows;
  const [time, setTime] = useState(plan?.window ?? windows[0]);
  const meal = options.meals.find((m) => m.window === time)?.meal;
  const [weekdays, setWeekdays] = useState(plan?.weekdays ?? EVERY_DAY);
  const [from, setFrom] = useState(plan?.from ?? options.firstDay);
  const [until, setUntil] = useState<string | null>(plan ? plan.until : tiffin ? addDays(options.firstDay, 29) : null);
  const [note, setNote] = useState(plan?.note ?? "");
  const [addressId, setAddressId] = useState<string | null>(null); // null: as it was, or the usual one
  const [q, setQ] = useState("");
  const [choosing, setChoosing] = useState<Product | null>(null);
  const [bill, setBill] = useState<{ key: string; bill?: Bill; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const address = addresses.find((a) => a.id === addressId) ?? (plan ? undefined : defaultAddress(addresses));
  const ids = Object.keys(items).map(Number);
  const setQty = (id: number, n: number) =>
    setItems((cur) => {
      const next = { ...cur };
      if (n > 0) next[id] = Math.min(n, MAX);
      else delete next[id];
      return next;
    });
  const started = !!plan && plan.from < options.firstDay;
  const base = started ? options.firstDay : from;
  const ready = ids.length > 0 && weekdays.length > 0 && (!!address || !!plan);
  const key = JSON.stringify({ id: plan?.id, items, window: time, addressId: address?.id });

  // What one day costs, from the server.
  useEffect(() => {
    if (!loggedIn || !ready) return;
    let old = false;
    const timer = setTimeout(async () => {
      const r = await api<{ bill: Bill }>("/api/me/repeats/quote", { body: JSON.parse(key) });
      if (!old) setBill(r.ok ? { key, bill: r.data.bill } : { key, error: r.error });
    }, 350);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [key, ready, loggedIn]);
  const shown = bill?.key === key ? bill : null;

  const save = async () => {
    if (!loggedIn) return router.push("/login");
    setBusy(true);
    setError("");
    const r = await api<{ repeat: Repeat }>(`/api/me/repeats${plan ? `/${plan.id}` : ""}`, {
      method: plan ? "PATCH" : "POST",
      body: { items, window: time, weekdays, ...(started ? {} : { from }), until, note, ...(address ? { addressId: address.id } : {}), ...(shown?.bill ? { expectedTotal: shown.bill.total } : {}) },
    });
    setBusy(false);
    if (r.ok) {
      put(r.data.repeat);
      return router.canGoBack() ? router.dismissTo("/daily") : router.replace("/daily");
    }
    setError(r.error);
    if (r.code === "price_changed") setBill(null);
  };

  const nameOf = (id: number) => {
    const dish = shop?.items.find((p) => p.id === baseId(id));
    return (tiffin ? dish && pickedItem(dish, id) : byId.get(id)) ?? options.daily.find((p) => p.id === id) ?? plan?.lines.find((l) => l.productId === id);
  };
  const dishes = (shop?.items ?? []).filter((p) => meal && p.tiffin?.includes(meal));
  const usual = options.daily.filter((p) => !items[p.id]).slice(0, 8);
  const found = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return onePerGroup(products.filter((p) => [p.name, p.subcategory, translate("te", p.name)].some((f) => f.toLowerCase().includes(s)))).slice(0, 6);
  }, [products, q]);

  return (
    <Page
      title={t(plan ? "Change your daily delivery" : tiffin ? "Monthly tiffin" : "Morning delivery")}
      sub={plan ? t("Changes count from {day}.", { day: dayText(options.firstDay, now, t) }) : undefined}
      footer={
        <>
          {!ids.length && <Txt size={13} color={C.amber} center>{t("Pick at least one item.")}</Txt>}
          {!weekdays.length && <Txt size={13} color={C.amber} center>{t("Pick at least one day of the week.")}</Txt>}
          {loggedIn && !address && !plan && <Txt size={13} color={C.amber} center>{t("Add a new address")}</Txt>}
          <Btn
            title={!loggedIn ? t("Log in to start") : `${t(plan ? "Save changes" : "Start it")}${shown?.bill ? ` · ${rupee(shown.bill.total)} ${t("each day")}` : ""}`}
            busy={busy}
            disabled={loggedIn && (!ready || !!shown?.error)}
            onPress={() => void save()}
          />
        </>
      }
    >
      {tiffin && !plan && (
        <Step title={t("Which restaurant?")}>
          {options.tiffins.map(({ shop: s, items: list }) => (
            <Card key={s.id} onPress={() => {
              if (shopId !== s.id) setItems({});
              setShopId(s.id);
            }} style={{ flexDirection: "row", alignItems: "center", gap: 12, ...(shopId === s.id ? { borderColor: C.green, backgroundColor: C.mint } : {}) }}>
              <Pic photo={s.logo} icon={s.icon} size={46} radius={12} />
              <View style={{ flex: 1 }}><Txt size={15} bold>{s.name}</Txt><Txt size={12} color={C.muted}>{list.slice(0, 3).map((p) => t(p.name)).join(", ")}</Txt></View>
              <Radio on={shopId === s.id} />
            </Card>
          ))}
        </Step>
      )}

      <Step title={t(tiffin ? "Lunch or dinner?" : "What time?")}>
        <Wrap>
          {windows.map((w) => {
            const m = options.meals.find((x) => x.window === w);
            return (
              <Chip key={w} on={w === time} title={m ? `${t(m.meal === "lunch" ? "Lunch" : "Dinner")}, ${w}` : w} onPress={() => {
                if (m && w !== time) setItems((cur) => Object.fromEntries(Object.entries(cur).filter(([id]) => shop?.items.find((p) => p.id === baseId(Number(id)))?.tiffin?.includes(m.meal))));
                setTime(w);
              }} />
            );
          })}
        </Wrap>
      </Step>

      {(!tiffin || shop) && (
        <Step title={t(tiffin ? "Which dishes, each day?" : "What should come, each day?")}>
          {ids.length > 0 && (
            <Card style={{ gap: 12 }}>
              {ids.map((id) => {
                const p = nameOf(id);
                return (
                  <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Emoji size={28}>{p?.icon ?? "🛒"}</Emoji>
                    <View style={{ flex: 1 }}>
                      <Txt bold>{p ? t(p.name) : t("This item is not sold any more")}</Txt>
                      {p && <Txt size={12} color={C.muted}>{unit(p.unit)} · {rupee(p.price)}</Txt>}
                    </View>
                    <Pressable onPress={() => setQty(id, items[id] - 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("One less")}><Icon name={items[id] === 1 ? "trash-outline" : "remove-circle-outline"} size={28} color={C.green} /></Pressable>
                    <Txt size={16} heavy center style={{ minWidth: 22 }}>{items[id]}</Txt>
                    <Pressable onPress={() => setQty(id, items[id] + 1)} disabled={items[id] >= MAX} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("One more")}><Icon name="add-circle-outline" size={28} color={C.green} /></Pressable>
                  </View>
                );
              })}
            </Card>
          )}
          {tiffin ? (
            <>
              {dishes.filter((p) => hasOptions(p) || !items[p.id]).map((p) => (
                <Card key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Pic photo={p.photo} icon={p.icon} size={50} radius={12} />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>{p.veg !== undefined && <VegMark veg={p.veg} />}<Txt bold style={{ flexShrink: 1 }}>{t(p.name)}</Txt></View>
                    <Txt size={12} color={C.muted}>{unit(p.unit)} · {rupee(p.price)}</Txt>
                  </View>
                  <Btn small title={t("Add")} onPress={() => (hasOptions(p) ? setChoosing(p) : setQty(p.id, 1))} />
                </Card>
              ))}
              {!dishes.length && <Notice kind="warn">{t("This restaurant has no dishes for this time. Pick the other one.")}</Notice>}
            </>
          ) : (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {usual.map((p) => (
                  <Pressable key={p.id} onPress={() => setQty(p.id, 1)} accessibilityRole="button" accessibilityLabel={`${t("Add")} ${t(p.name)}, ${unit(p.unit)}`}
                    style={({ pressed }) => ({ flexGrow: 1, flexBasis: "46%", alignItems: "center", gap: 2, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: pressed ? C.mint : C.white })}>
                    <Emoji size={28}>{p.icon}</Emoji>
                    <Txt size={13} bold center>{t(p.name)}</Txt>
                    <Txt size={12} color={C.muted}>{unit(p.unit)} · {rupee(p.price)}</Txt>
                    <Txt size={13} bold color={C.green}>+ {t("Add")}</Txt>
                  </Pressable>
                ))}
              </View>
              <Field label={t("Search for another item")} value={q} onChangeText={setQ} autoCorrect={false} returnKeyType="search" />
              {found.map((p) => (
                <Card key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Emoji size={26}>{p.icon}</Emoji>
                  <View style={{ flex: 1 }}><Txt bold>{t(p.name)}</Txt><Txt size={12} color={C.muted}>{unit(p.unit)} · {rupee(p.price)}</Txt></View>
                  <Btn small title={t("Add")} onPress={() => {
                    setQty(p.id, (items[p.id] ?? 0) + 1);
                    setQ("");
                  }} />
                </Card>
              ))}
            </>
          )}
        </Step>
      )}

      <Step title={t("On which days?")}>
        <Wrap>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <Chip key={d} title={t(WEEKDAYS[d])} on={weekdays.includes(d)} onPress={() => setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d].sort()))} />
          ))}
        </Wrap>
      </Step>

      <Step title={t("From when, and how long?")}>
        {!started && (
          <>
            <Txt bold>{t("First day")}</Txt>
            <Wrap>
              {[...new Set([...Array.from({ length: 7 }, (_, i) => addDays(options.firstDay, i)), from])].map((d) => (
                <Chip key={d} title={dayText(d, now, t)} on={d === from} onPress={() => {
                  if (until) setUntil(addDays(d, Math.max(0, Math.round((Date.parse(until) - Date.parse(from)) / 86_400_000)))); // still as long
                  setFrom(d);
                }} />
              ))}
            </Wrap>
          </>
        )}
        <Wrap>
          {([["Until I stop it", null], ["1 week", addDays(base, 6)], ["1 month", addDays(base, 29)]] as const).map(([label, date]) => <Chip key={label} title={t(label)} on={until === date} onPress={() => setUntil(date)} />)}
        </Wrap>
        {until ? <Txt color={C.muted}>{t("Last day: {day}", { day: dayText(until, 0, t) })}</Txt> : null}
      </Step>

      {loggedIn && (
        <Step title={t("Where to?")}>
          {plan && <Place on={!address} title={plan.to.name} text={plan.to.text} onPress={() => setAddressId(null)} />}
          {addresses.map((a) => <Place key={a.id} on={address?.id === a.id} title={`${t(a.label)} · ${a.name}`} text={addressText(a)} onPress={() => setAddressId(a.id)} />)}
          <Btn small kind="soft" icon="add" title={t("Add a new address")} onPress={() => router.push("/address")} />
        </Step>
      )}
      <Field label={t("Note for the rider, like: leave it at the gate")} value={note} onChangeText={setNote} maxLength={120} />

      {shown?.bill && (
        <Card>
          <Row k={t("Items")} v={rupee(shown.bill.subtotal)} />
          <Row k={t("Delivery")} v={shown.bill.delivery ? rupee(shown.bill.delivery) : t("FREE")} />
          {shown.bill.fees.map((f) => <Row key={f.label} k={t(f.label)} v={rupee(f.amount)} />)}
          <Row bold k={t("Each day, paid at the door")} v={rupee(shown.bill.total)} />
        </Card>
      )}
      {shown?.error || error ? <Notice kind="error">{t(shown?.error ?? error)}</Notice> : null}
      <Txt size={13} color={C.muted}>{t("You pay nothing now. If a price changes, we tell you the evening before and you can cancel that day. If something is sold out, you pay only for what comes.")}</Txt>
      {plan && <Btn kind="plain" title={t("Cancel")} onPress={goBack} />}
      {choosing && <OptionsSheet item={choosing} left={MAX} onClose={() => setChoosing(null)} onPick={(id, qty) => setQty(id, (items[id] ?? 0) + qty)} />}
    </Page>
  );
}

const Wrap = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>;
const Step = ({ title, children }: { title: string; children: ReactNode }) => <View style={{ gap: 10, marginTop: 6 }}><Txt size={17} heavy accessibilityRole="header">{title}</Txt>{children}</View>;
const Row = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}><Txt size={bold ? 16 : 14} heavy={bold} style={{ flexShrink: 1 }}>{k}</Txt><Txt size={bold ? 16 : 14} heavy={bold}>{v}</Txt></View>;

function Place({ on, title, text, onPress }: { on: boolean; title: string; text: string; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 10, ...(on ? { borderColor: C.green, backgroundColor: C.mint } : {}) }}>
      <Radio on={on} />
      <View style={{ flex: 1 }}><Txt bold>{title}</Txt><Txt size={12} color={C.muted}>{text}</Txt></View>
    </Card>
  );
}
