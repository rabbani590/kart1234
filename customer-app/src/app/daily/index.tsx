import { router, useFocusEffect, type Href } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Hero } from "@/components/local";
import { Btn, Card, Emoji, Loading, Notice, Page, Sheet, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { useRepeats, type Repeat } from "@/lib/repeats";
import { useSession } from "@/lib/session";
import { useArea } from "@/lib/shop";
import { C } from "@/lib/theme";
import { DAY_STATES, dayText, WEEKDAYS, weekday, weekdaysText, type DayView } from "@/lib/website";

/** Milk and eggs every morning, or a tiffin every day: the plans, and the coming days of each. */
export default function Daily() {
  const t = useT();
  const loggedIn = useSession((s) => s.loggedIn);
  const areaId = useArea()?.id;
  const { options, list, error, load, loadOptions } = useRepeats();
  const refresh = useCallback(async () => void (await Promise.all([loadOptions(areaId), loggedIn && load()])), [areaId, loggedIn, load, loadOptions]);
  useFocusEffect(useCallback(() => void refresh(), [refresh]));
  const mine = loggedIn ? (list ?? []) : [];
  const start = (kind: string) => router.push(`/daily/edit?kind=${kind}` as Href);
  return (
    <Page title={t("Daily deliveries")} onRefresh={refresh}>
      <Hero icon="🥛" title={t("Choose once, and it comes by itself every day.")} tint={["#E0F2FE", C.mint]}>
        <View style={{ gap: 5, marginTop: 8 }}>
          <Txt>💵 {t("Pay each day at the door. Nothing is paid in advance.")}</Txt>
          <Txt>⏸️ {t("Skip or pause any day until 8 PM the evening before. You pay nothing for it.")}</Txt>
          <Txt>🔔 {t("Every evening we tell you what comes tomorrow and what it costs.")}</Txt>
        </View>
      </Hero>
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      {mine.map((r) => <Plan key={r.id} r={r} />)}
      <Txt size={17} heavy style={{ marginTop: 8 }}>{t(mine.length ? "Start another one" : "What would you like every day?")}</Txt>
      {!options && !error && <Loading />}
      {options && (
        <>
          <Start icon="🥚" title={t("Morning delivery")} text={t("Milk, eggs, bananas, sprouts and more, from 6 AM.")} onPress={() => start("daily")} />
          <Start icon="🍱" title={t("Monthly tiffin")} text={t(options.tiffins.length ? "Lunch or dinner every day from a restaurant near you." : "No restaurant in your area offers a daily tiffin yet. Coming soon.")} onPress={options.tiffins.length ? () => start("tiffin") : undefined} />
        </>
      )}
      {!loggedIn && <Btn kind="soft" title={t("Log in to see your daily deliveries")} onPress={() => router.push("/login")} />}
    </Page>
  );
}

function Start({ icon, title, text, onPress }: { icon: string; title: string; text: string; onPress?: () => void }) {
  return (
    <Card onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 14, ...(onPress ? { borderColor: C.green, borderWidth: 1.5 } : { opacity: 0.7 }) }}>
      <Emoji size={38}>{icon}</Emoji>
      <View style={{ flex: 1 }}><Txt size={17} bold>{title}</Txt><Txt color={C.muted}>{text}</Txt></View>
    </Card>
  );
}

const COMES = ["planned", "ordered", "delivered"];

function Plan({ r }: { r: Repeat }) {
  const t = useT();
  const unit = useUnit();
  const { put, drop } = useRepeats();
  const [picked, setPicked] = useState<string | null>(null);
  const [ask, setAsk] = useState<"pause" | "stop" | null>(null);
  const [past, setPast] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const now = Date.now();
  const day = r.days.find((d) => d.date === picked);
  const send = async (path: string, method: string, body?: unknown) => {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await api<{ repeat?: Repeat }>(`/api/me/repeats/${r.id}${path}`, { method, body });
    setBusy(false);
    setAsk(null);
    if (!res.ok) return setError(res.error);
    if (res.data.repeat) put(res.data.repeat);
    else drop(r.id);
  };
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Emoji size={30}>{r.kind === "tiffin" ? "🍱" : "🥛"}</Emoji>
        <View style={{ flex: 1 }}>
          <Txt size={17} heavy>{r.shop ? t("Tiffin from {shop}", { shop: r.shop.name }) : t(r.window.endsWith(" AM") ? "Morning delivery" : "Daily delivery")}</Txt>
          <Txt color={C.muted}>{weekdaysText(r.weekdays, t)}, {r.window}{r.until ? ` · ${t("until {day}", { day: dayText(r.until, 0, t) })}` : ""}</Txt>
        </View>
        {r.bill && <View style={{ alignItems: "flex-end" }}><Txt size={17} heavy>{rupee(r.bill.total)}</Txt><Txt size={11} color={C.muted}>{t("each day")}</Txt></View>}
      </View>
      {r.lines.map((l) => (
        <View key={l.productId} style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <Emoji size={20}>{l.icon}</Emoji>
          <Txt style={{ flex: 1 }}>{l.qty} × {t(l.name)} <Txt color={C.muted}>{unit(l.unit)}</Txt></Txt>
          <Txt>{rupee(l.price * l.qty)}</Txt>
        </View>
      ))}
      {r.bill && r.bill.total > r.bill.subtotal && <Txt size={12} color={C.muted}>{t("With {amount} for delivery and platform fee each day", { amount: rupee(r.bill.total - r.bill.subtotal) })}</Txt>}
      <Txt size={12} color={C.muted}>📍 {r.to.name} · {r.to.text}</Txt>
      {r.problem && !r.ended && <Notice kind="error">{t(r.problem)} {t("Please change it, or it won't come.")}</Notice>}
      {r.pause && (
        <>
          <Notice kind="warn">⏸️ {r.pause.until ? t("Paused until {day}", { day: dayText(r.pause.until, now, t) }) : t("Paused")}{r.pause.why ? `. ${t(r.pause.why)}` : ""}</Notice>
          <Btn title={t("Start again")} busy={busy} onPress={() => void send("", "PATCH", { pause: null })} />
        </>
      )}
      {r.ended && <Notice>{t("This has ended.")}</Notice>}

      {r.days.length > 0 && (
        <>
          <Txt bold>{t("Coming days")} <Txt size={12} color={C.muted}>{t("Tap a day to skip it")}</Txt></Txt>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 14 }}>
            {r.days.map((d) => {
              const on = COMES.includes(d.state);
              const label = t(DAY_STATES[d.state].label);
              return (
                <Pressable key={d.date} onPress={() => setPicked(picked === d.date ? null : d.date)} accessibilityRole="button" accessibilityState={{ selected: picked === d.date }} accessibilityLabel={`${dayText(d.date, now, t)}: ${label}`}
                  style={{ width: 74, alignItems: "center", borderRadius: 14, borderWidth: 2, paddingVertical: 8, paddingHorizontal: 2, borderColor: picked === d.date ? C.greenDark : "transparent", backgroundColor: on ? C.mint : C.offwhite }}>
                  <Txt size={12} bold color={on ? C.ink : C.muted}>{t(WEEKDAYS[weekday(d.date)])}</Txt>
                  <Txt size={19} heavy color={on ? C.ink : C.muted}>{Number(d.date.slice(8))}</Txt>
                  <Txt size={11} bold center color={on ? C.greenDark : C.muted}>{label}</Txt>
                </Pressable>
              );
            })}
          </ScrollView>
          {day && <Day d={day} busy={busy} onSkip={(skip) => void send(`/days/${day.date}`, "PUT", { skip })} />}
        </>
      )}
      {error ? <Notice kind="error">{t(error)}</Notice> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Btn small kind="plain" icon="create-outline" title={t("Change")} onPress={() => router.push(`/daily/edit?id=${r.id}` as Href)} />
        {!r.pause && !r.ended && <Btn small kind="plain" icon="pause" title={t("Pause")} onPress={() => setAsk("pause")} />}
        <Btn small kind="danger" title={t("Stop")} onPress={() => setAsk("stop")} />
      </View>
      {(r.month.delivered > 0 || r.past.length > 0) && (
        <Pressable onPress={() => setPast(!past)} accessibilityRole="button" accessibilityState={{ expanded: past }} style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 10 }}>
          <Txt bold>{past ? "▾" : "▸"} {t("This month: {n} delivered, {amount} paid", { n: r.month.delivered, amount: rupee(r.month.paid) })}</Txt>
        </Pressable>
      )}
      {past && r.past.map((d) => (
        <View key={d.date} style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
          <Txt size={13}>{dayText(d.date, 0, t)}</Txt>
          <Txt size={13} color={C.muted} style={{ flexShrink: 1, textAlign: "right" }}>{t(DAY_STATES[d.state].label)}{d.state === "delivered" && d.total !== undefined ? ` · ${rupee(d.total)}` : ""}{d.why ? `. ${t(d.why)}` : ""}</Txt>
        </View>
      ))}
      <Sheet open={!!ask} title={t(ask === "stop" ? "Stop this for good?" : "Pause this?")} onClose={() => setAsk(null)}>
        <Txt size={15}>{t(ask === "stop" ? "No more orders are made. An order already made for tomorrow still comes; cancel it by tapping that day first." : "No orders are made and you pay nothing until you start it again.")}</Txt>
        <Btn kind={ask === "stop" ? "danger" : "main"} busy={busy} title={t(ask === "stop" ? "Yes, stop" : "Yes, pause")} onPress={() => void (ask === "stop" ? send("", "DELETE") : send("", "PATCH", { pause: {} }))} />
        <Btn kind="plain" title={t("No, keep it")} onPress={() => setAsk(null)} />
      </Sheet>
    </Card>
  );
}

function Day({ d, busy, onSkip }: { d: DayView; busy: boolean; onSkip: (skip: boolean) => void }) {
  const t = useT();
  const text = d.state === "planned" ? "The order for this day is made the evening before."
    : d.state === "ordered" ? "The order is made. You can cancel it until the store starts on it."
    : d.state === "delivered" ? "Delivered."
    : d.state === "off" ? "The store doesn't deliver on this day. You pay nothing."
    : "Nothing comes on this day and you pay nothing.";
  return (
    <View style={{ backgroundColor: C.offwhite, borderRadius: 14, padding: 12, gap: 8 }}>
      <Txt bold>{dayText(d.date, Date.now(), t)} · {t(DAY_STATES[d.state].label)}{d.state === "ordered" && d.total !== undefined ? ` · ${rupee(d.total)}` : ""}</Txt>
      <Txt size={13} color={C.muted}>{d.why ? `${t(d.why)} ` : ""}{t(text)}</Txt>
      {d.can === "skip" && <Btn small busy={busy} title={t(d.state === "ordered" ? "Cancel this day" : "Skip this day")} onPress={() => onSkip(true)} />}
      {d.can === "undo" && <Btn small busy={busy} title={t("Bring it on this day")} onPress={() => onSkip(false)} />}
      {d.orderId && <Btn small kind="plain" title={t("See the order")} onPress={() => router.push(`/order/${d.orderId}`)} />}
    </View>
  );
}
