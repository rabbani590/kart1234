import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { NeedLogin } from "@/components/account";
import { Btn, Card, Chip, Empty, Loading, Notice, Page, Txt } from "@/components/ui";
import { api } from "@/lib/api";
import { dateTime, rupee, signed } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { payMode, usePay } from "@/lib/pay";
import { useSession } from "@/lib/session";
import { useShop } from "@/lib/shop";
import { C } from "@/lib/theme";
import type { Wallet } from "@/lib/types";

const AMOUNTS = [100, 200, 500, 1000];

export default function WalletScreen() {
  const t = useT();
  const { loggedIn, refresh } = useSession();
  const mode = payMode(useShop((s) => s.config));
  const paid = usePay((s) => s.payment?.status); // the money may just have come
  const [w, setW] = useState<Wallet | null>(null);
  const [amount, setAmount] = useState(200);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await api<Wallet>("/api/me/wallet");
    if (r.ok) setW(r.data);
    setError(r.ok ? "" : r.error);
  }, []);
  useFocusEffect(useCallback(() => { if (loggedIn) void load(); }, [loggedIn, load, paid]));
  if (!loggedIn) return <NeedLogin title={t("Pakkinti Wallet")} />;

  async function add() {
    setBusy(true);
    setError("");
    if (mode === "gateway") {
      const p = await usePay.getState().start({ purpose: "wallet", amount });
      setBusy(false);
      if (!p.ok) setError(p.error);
      return;
    }
    const r = await api<Wallet>("/api/me/wallet/topup", { body: { amount, method: "UPI" } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setW(r.data);
    void refresh();
  }

  return (
    <Page title={t("Pakkinti Wallet")} onRefresh={load}>
      {!w && !error && <Loading />}
      {!w && error ? <Empty icon="📶" title={t(error)} action={t("Try again")} onAction={() => void load()} /> : null}
      {w && (
        <>
          <View style={{ backgroundColor: C.green, borderRadius: 20, padding: 20 }}>
            <Txt color={C.white}>{t("Balance")}</Txt>
            <Txt size={36} heavy color={C.white}>{rupee(w.balance)}</Txt>
            {w.shared && <Txt size={13} color={C.white}>{t("Shared by {family}", { family: w.shared.family })}</Txt>}
          </View>
          {mode === "off" ? <Notice>{t("Adding money online will open soon. Refunds still come here.")}</Notice> : <Card style={{ gap: 12 }}>
            <Txt size={16} heavy>{t("Add money")}</Txt>
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>{AMOUNTS.map((n) => <Chip key={n} title={rupee(n)} on={amount === n} onPress={() => setAmount(n)} />)}</View>
            {mode === "demo" && <Notice>{t("Test mode: online payment is not connected yet, so no money is taken.")}</Notice>}
            {error ? <Notice kind="error">{t(error)}</Notice> : null}
            <Btn title={t("Add {amount}", { amount: rupee(amount) })} busy={busy} onPress={() => void add()} />
          </Card>}
          <Txt size={16} heavy>{t("History")}</Txt>
          {!w.transactions.length && <Txt color={C.muted}>{t("Nothing here yet")}</Txt>}
          {w.transactions.map((x) => (
            <Card key={x.id} style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <Txt bold>{t(x.note)}</Txt>
                <Txt size={12} color={C.muted}>{dateTime(x.at)}</Txt>
              </View>
              <Txt size={15} heavy color={x.amount < 0 ? C.ink : C.green}>{signed(x.amount)}</Txt>
            </Card>
          ))}
        </>
      )}
    </Page>
  );
}
