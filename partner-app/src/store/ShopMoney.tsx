// A local shop's money: what Pakkinti Basket still has to pay it, payments, and each order's part.
import { useState } from "react";
import { View } from "react-native";
import { dateTime, plural, rupee } from "../format";
import { useNav } from "../nav";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Empty, ErrorText, Field, Heading, Line, Loading, Note, Page, Row, Stat, Stats, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import type { PayTo, ShopMoney as Money } from "./types";

const METHOD = { cash: "Cash", upi: "UPI", bank: "Bank transfer" };

export function ShopMoney() {
  const nav = useNav();
  const { data: m, error, reload } = useLoad<Money>("/api/owner/money", 60_000);
  const pay = m?.payTo;
  const has = !!(pay?.upi || pay?.account);
  return (
    <Page title="Money" back onRefresh={reload}>
      <ErrorText text={error} />
      {!m && !error && <Loading />}
      {m && (
        <>
          <Card>
            <Stats>
              <Stat k={m.due < 0 ? "You owe Pakkinti Basket" : "Pakkinti Basket has to pay you"} v={rupee(Math.abs(m.due))} color={m.due < 0 ? c.red : c.greenDark} />
              <Stat k={m.paid < 0 ? "You paid so far" : "Paid to you so far"} v={rupee(Math.abs(m.paid))} />
            </Stats>
            <Line k={`You earned · ${plural(m.orders, "order")}`} v={rupee(m.earned)} />
            {m.held > 0 && <Line k="Cash you took from customers" v={rupee(m.held)} />}
            <T small muted>You earn the price of your items, less refunds. The platform fee and delivery charge are not part of it. If the customer collects the order or you deliver it yourself, you keep everything but the platform fee.</T>
          </Card>

          {!has && <Note tone="warn">Add your UPI ID or bank account, so you can be paid.</Note>}
          <Card>
            <T bold>Where you are paid</T>
            {pay?.upi ? <Line k="UPI ID" v={pay.upi} /> : null}
            {pay?.account ? <Line k={`${pay.holder} · ${pay.ifsc}`} v={pay.account} /> : null}
            <Button kind="plain" label={has ? "Change" : "Add UPI or bank account"} onPress={() => nav.open(<PayoutForm payTo={pay ?? {}} onSaved={reload} />)} />
          </Card>

          <Heading>Payments</Heading>
          {m.payments.length === 0 && <T small muted>No payments yet.</T>}
          {m.payments.map((p) => (
            <Card key={p.id}>
              <Row style={{ justifyContent: "space-between" }}>
                <View style={{ flex: 1 }}>
                  <T bold>{p.direction === "to_shop" ? "Paid to you" : "You paid"} · {METHOD[p.method]}</T>
                  <T small muted>{dateTime(p.at)}</T>
                  {p.note ? <T small muted>{p.note}</T> : null}
                </View>
                <T bold size={18} color={p.direction === "to_shop" ? c.greenDark : c.red}>{rupee(p.amount)}</T>
              </Row>
            </Card>
          ))}
          {m.payments.length > 0 && <T small muted>Something wrong here? Tell Pakkinti Basket.</T>}

          <Heading>Your part of each order</Heading>
          {m.recent.length === 0 && <Empty icon="💰" text="Delivered orders will show here." />}
          {m.recent.map((o) => (
            <Card key={o.id}>
              <Line bold k={`#${o.id}`} v={rupee(o.share)} color={c.greenDark} />
              <T small muted>{dateTime(o.at)} · {o.payment} · customer&apos;s bill {rupee(o.bill)}</T>
              {o.refunds > 0 && <Line k="Refunds" v={`-${rupee(o.refunds)}`} color={c.red} />}
              {o.held > 0 && <Line k="Cash you took" v={rupee(o.held)} />}
            </Card>
          ))}
        </>
      )}
    </Page>
  );
}

function PayoutForm({ payTo, onSaved }: { payTo: PayTo; onSaved: () => Promise<void> }) {
  const nav = useNav();
  const { call } = useSession();
  const { error, run } = useAction();
  const [f, setF] = useState<PayTo>(payTo);
  const save = async () => {
    if (!(await run(() => call("PUT", "/api/owner/money/payout", f)))) return;
    await onSaved();
    nav.back();
  };
  return (
    <Page title="Where you are paid" back footer={<Button big label="Save" onPress={save} />}>
      <ErrorText text={error} />
      <T small muted>Fill in your UPI ID, your bank account, or both.</T>
      <Field label="UPI ID" placeholder="name@bank" autoCapitalize="none" autoCorrect={false} value={f.upi ?? ""} onChangeText={(v) => setF({ ...f, upi: v.trim() })} maxLength={80} />
      <Field label="Name on the account" value={f.holder ?? ""} onChangeText={(holder) => setF({ ...f, holder })} maxLength={80} />
      <Field label="Account number" inputMode="numeric" value={f.account ?? ""} onChangeText={(v) => setF({ ...f, account: v.replace(/\D/g, "") })} maxLength={18} />
      <Field label="IFSC" placeholder="SBIN0001234" autoCapitalize="characters" autoCorrect={false} value={f.ifsc ?? ""} onChangeText={(v) => setF({ ...f, ifsc: v.toUpperCase().replace(/\s/g, "") })} maxLength={11} />
    </Page>
  );
}
