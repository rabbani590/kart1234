import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { NeedLogin } from "@/components/account";
import { Btn, Card, Empty, Field, Loading, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { date, rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { payMode, usePay } from "@/lib/pay";
import { useSession } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Khata } from "@/lib/types";

export default function KhataScreen() {
  const t = useT();
  const { loggedIn, user } = useSession();
  const mode = payMode(useShop((s) => s.config));
  const paid = usePay((s) => s.payment?.status); // the money may just have come
  const [k, setK] = useState<Khata | null>(null);
  // The saved details can arrive after the page opens, so they show until something is typed.
  const [typedName, setName] = useState<string>();
  const name = typedName ?? user?.name ?? "";
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await api<{ khata: Khata }>("/api/me/khata");
    if (r.ok) setK(r.data.khata);
    setError(r.ok ? "" : r.error);
  }, []);
  useFocusEffect(useCallback(() => { if (loggedIn) void load(); }, [loggedIn, load, paid]));
  if (!loggedIn) return <NeedLogin title={t("Khata")} />;

  async function send(path: string, body: object) {
    setBusy(true);
    setError("");
    const r = await api<{ khata: Khata }>(path, { body });
    setBusy(false);
    if (r.ok) setK(r.data.khata);
    else setError(r.error);
  }
  async function pay(amount: number) {
    if (mode === "demo") return send("/api/me/khata/pay", { amount, method: "UPI" });
    setBusy(true);
    setError("");
    const r = await usePay.getState().start({ purpose: "khata", amount });
    setBusy(false);
    if (!r.ok) setError(r.error);
  }
  const history = k && [
    ...k.purchases.map((p) => ({ id: p.id, at: p.placedAt, amount: p.total, bought: true, text: `${t("Order")} #${p.id}` })),
    ...k.payments.map((p) => ({ id: p.id, at: p.at, amount: p.amount, bought: false, text: `${t("Paid")} · ${t(p.method)}` })),
  ].sort((a, b) => b.at - a.at);

  return (
    <Page title={t("Khata")} onRefresh={load}>
      {!k && (error ? <Empty icon="📶" title={t(error)} action={t("Try again")} onAction={() => void load()} /> : <Loading />)}
      {k?.status === "none" && (
        <Card style={{ gap: 12 }}>
          <Txt size={19} heavy>📒 {t("Buy now, pay at the end of the month")}</Txt>
          <Txt color={C.muted}>{t("Your groceries go on your khata, like at your local shop. Pay once a month.")}</Txt>
          <Txt size={13} color={C.muted}>{t("Customers with {n} delivered orders get it at once. For others the store checks first.", { n: k.trustedAt })}</Txt>
          <Field label={t("Your name")} value={name} onChangeText={setName} maxLength={60} />
          {error ? <Notice kind="error">{t(error)}</Notice> : null}
          <Btn title={t("Ask for a khata")} disabled={!name.trim()} busy={busy} onPress={() => void send("/api/me/khata", { name: name.trim() })} />
        </Card>
      )}
      {k?.status === "pending" && <Empty icon="⏳" title={t("The store is checking your request")} text={t("We'll tell you in Notifications.")} />}
      {k && (k.status === "approved" || k.status === "paused") && (
        <>
          {k.status === "paused" && <Notice kind="warn">{t("Your khata is paused. Please talk to the store.")}</Notice>}
          <View style={{ backgroundColor: k.overdue ? C.amber : C.green, borderRadius: 20, padding: 20, gap: 2 }}>
            <Txt color={C.white}>{t("You owe")}</Txt>
            <Txt size={36} heavy color={C.white}>{rupee(k.due)}</Txt>
            <Txt size={13} color={C.white}>{k.due ? t("Pay by {date}", { date: date(k.dueBy) }) : t("Nothing to pay")} · {t("{amount} left to spend", { amount: rupee(k.available) })}</Txt>
          </View>
          {k.overdue > 0 && <Notice kind="warn">{t("{amount} is from earlier months. Please pay it soon.", { amount: rupee(k.overdue) })}</Notice>}
          {k.due > 0 && mode === "off" && <Notice>💵 {t("To pay, give cash at the store. They will add it to your khata.")}</Notice>}
          {k.due > 0 && mode !== "off" && (
            <Card>
              {mode === "demo" && <Notice>{t("Test mode: online payment is not connected yet, so no money is taken.")}</Notice>}
              {error ? <Notice kind="error">{t(error)}</Notice> : null}
              <Btn title={t(mode === "demo" ? "Pay {amount} by UPI" : "Pay {amount}", { amount: rupee(k.due) })} busy={busy} onPress={() => void pay(k.due)} />
              <Txt size={12} color={C.muted} center>{t("You can also pay cash at the store.")}</Txt>
            </Card>
          )}
          <Txt size={16} heavy>{t("History")}</Txt>
          {!history?.length && <Txt color={C.muted}>{t("Nothing here yet")}</Txt>}
          {history?.map((h) => (
            <Card key={h.id} onPress={h.bought ? () => router.push(`/order/${h.id}`) : undefined} style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1 }}><Txt bold>{h.text}</Txt><Txt size={12} color={C.muted}>{date(h.at)}</Txt></View>
              <Txt heavy color={h.bought ? C.ink : C.green}>{h.bought ? "" : "−"}{rupee(h.amount)}</Txt>
            </Card>
          ))}
        </>
      )}
    </Page>
  );
}
