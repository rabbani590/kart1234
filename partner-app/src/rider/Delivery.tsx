// One delivery, a step at a time: reach the store, collect the bag, reach the customer,
// take the money and the code.
import { useState } from "react";
import { View } from "react-native";
import { callPhone, openUrl, rupee, slotLabel } from "../format";
import { useT } from "../i18n";
import { useNav } from "../nav";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Chips, Empty, ErrorText, Field, Heading, Loading, Note, Page, Pill, Row, Sheet, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import { DeliveryMap } from "./DeliveryMap";
import type { RiderOrder } from "./types";

const FAIL_REASONS = ["Nobody is home", "Customer doesn't answer the phone", "Wrong address", "Customer refused the order"];
const STEPS = ["Store", "Bag", "Customer", "Done"];
const STEP_AT: Record<string, number> = { accepted: 0, at_store: 1, picked: 2, arrived: 3, delivered: 4 };

export function Delivery({ id, onChange }: { id: string; onChange: () => Promise<void> }) {
  const t = useT();
  const nav = useNav();
  const { call } = useSession();
  const { data, error: loadError, reload } = useLoad<{ order: RiderOrder }>(`/api/rider/orders/${id}`, 10_000);
  const { error, run } = useAction();
  const [sheet, setSheet] = useState<"" | "fail" | "pass">("");
  const o = data?.order;

  const act = async (what: string, body?: unknown) => {
    const ok = await run(() => call("POST", `/api/rider/orders/${id}/${what}`, body ?? {}));
    await Promise.all([reload(), onChange()]);
    return ok;
  };
  const giveBack = async () => {
    setSheet("");
    if (await run(() => call("POST", `/api/rider/orders/${id}/pass`))) {
      await onChange();
      nav.back();
    }
  };

  if (!o) return <Page title={`#${id}`} back>{loadError ? <ErrorText text={loadError} /> : <Loading />}</Page>;

  const closed = o.stage === "delivered" || o.stage === "failed" || o.stage === "cancelled";
  const beforePickup = o.stage === "accepted" || o.stage === "at_store";
  let footer = null;
  if (o.stage === "accepted") footer = <Button big label={t("I reached the store")} onPress={() => act("at-store")} />;
  if (o.stage === "at_store") footer = <Button big label={t(o.bagReady ? "I have the bag" : "Store is packing…")} disabled={!o.bagReady} onPress={() => act("pickup")} />;
  if (o.stage === "picked") footer = <Button big label={t("I reached the customer")} onPress={() => act("arrived")} />;
  if (closed) footer = <Button big label={t("Back to orders")} onPress={nav.back} />;

  return (
    <Page title={`#${o.id}`} back onRefresh={reload} footer={footer}>
      {!closed && <Steps at={STEP_AT[o.stage]} />}
      <ErrorText text={error || loadError} />

      {o.stage === "delivered" && (
        <Card style={{ alignItems: "center", paddingVertical: 28 }}>
          <T size={48}>🎉</T>
          <T bold size={22}>{t("Delivered")}</T>
          <T size={17}>{t("You earned {amount}", { amount: rupee(o.payout + o.tip) })}</T>
          {o.collected?.method === "cash" && <T muted center>{t("Give {amount} cash to the store.", { amount: rupee(o.collected.amount) })}</T>}
        </Card>
      )}
      {o.stage === "failed" && <Empty icon="↩️" text={t("Take the bag back to the store.")} />}
      {o.stage === "cancelled" && <Empty icon="🚫" text={t("This order was cancelled. Don't deliver it.")} />}

      {!closed && o.together && <Note>👥 {t("Home {n} of {m}, one trip", { n: o.together.place, m: o.together.homes })}. {t("Take the bags of all homes together.")}</Note>}
      {!closed && o.slot && <Note tone="warn">🕒 {t("Deliver at this time: {time}", { time: slotLabel(o.slot, t) })}</Note>}

      {!closed && o.store && <DeliveryMap o={o} />}

      {beforePickup && o.store && (
        <Card>
          <T small muted>{t("Collect from")}</T>
          <T bold size={17}>{o.store.name}</T>
          <T>{o.store.address}</T>
          {!o.bagReady && <Note tone="warn">{t("The store is still packing this order.")}</Note>}
          {o.bagReady && <Note>{o.bags ? t("Ready: {n} bags", { n: o.bags }) : t("The bag is ready.")}</Note>}
          <Row>
            {o.store.phone ? <Button kind="plain" style={{ flex: 1 }} label={`📞 ${t("Call")}`} onPress={() => callPhone(o.store!.phone!)} /> : null}
            <Button kind="plain" style={{ flex: 1 }} label={`🧭 ${t("Open map")}`} onPress={() => openUrl(`https://www.google.com/maps/dir/?api=1&destination=${o.store!.lat},${o.store!.lng}`)} />
          </Row>
        </Card>
      )}

      {!closed && o.customer && (
        <Card>
          <T small muted>{t("Deliver to")}</T>
          <T bold size={17}>{o.customer.name}</T>
          <T>{o.address}</T>
          <T small muted>{o.km} km</T>
          {o.note ? <Note>📝 {t("Customer's note")}: {o.note}</Note> : null}
          <Row>
            <Button kind="plain" style={{ flex: 1 }} label={`📞 ${t("Call")}`} onPress={() => callPhone(o.customer!.phone)} />
            <Button kind="plain" style={{ flex: 1 }} label={`🧭 ${t("Open map")}`} onPress={() => openUrl(o.mapsUrl!)} />
          </Row>
        </Card>
      )}

      {o.stage === "arrived" && <HandOver o={o} deliver={(body) => act("deliver", body)} />}

      {!closed && (
        <Card>
          <Row style={{ justifyContent: "space-between" }}>
            <T muted>{t("Your pay")}</T>
            <T bold color={c.greenDark}>{rupee(o.payout + o.tip)}</T>
          </Row>
          <Row style={{ justifyContent: "space-between" }}>
            <T muted>{t("Payment")}</T>
            {o.collect > 0 ? <Pill tone="warn" text={t("Collect {amount}", { amount: rupee(o.collect) })} /> : <Pill text={t("Paid, collect nothing")} />}
          </Row>
        </Card>
      )}

      {!closed && !!o.items?.length && (
        <>
          <Heading>{t("{n} items", { n: o.itemCount })}</Heading>
          <Card>
            {o.items.map((l, i) => (
              <Row key={i}>
                <T size={22}>{l.icon}</T>
                <T style={{ flex: 1 }}>{l.name} <T small muted>{l.unit}</T></T>
                <T bold>× {l.qty}</T>
              </Row>
            ))}
          </Card>
        </>
      )}

      {beforePickup && <Button kind="danger" label={t("I can't take this order")} onPress={() => setSheet("pass")} />}
      {(o.stage === "picked" || o.stage === "arrived") && <Button kind="danger" label={t("I can't deliver this")} onPress={() => setSheet("fail")} />}

      <Sheet title={t("Give this order back?")} open={sheet === "pass"} onClose={() => setSheet("")}>
        <T>{t("Another rider will get it. It won't be offered to you again.")}</T>
        <Button kind="danger" label={t("Yes, give it back")} onPress={giveBack} />
      </Sheet>
      <Sheet title={t("Why can't you deliver it?")} open={sheet === "fail"} onClose={() => setSheet("")}>
        <T muted>{t("Call the customer first. Then take the bag back to the store.")}</T>
        {FAIL_REASONS.map((r) => (
          <Button
            key={r}
            kind="plain"
            label={t(r)}
            onPress={async () => {
              setSheet("");
              await act("fail", { reason: r }); // English, for the store
            }}
          />
        ))}
      </Sheet>
    </Page>
  );
}

function Steps({ at }: { at: number }) {
  const t = useT();
  return (
    <Row style={{ gap: 6 }}>
      {STEPS.map((s, i) => (
        <View key={s} style={{ flex: 1, gap: 4 }}>
          <View style={{ height: 6, borderRadius: 6, backgroundColor: i < at ? c.green : i === at ? c.lime : c.line }} />
          <T small center bold={i === at} muted={i !== at}>{t(s)}</T>
        </View>
      ))}
    </Row>
  );
}

function HandOver({ o, deliver }: { o: RiderOrder; deliver: (body: unknown) => Promise<boolean> }) {
  const t = useT();
  const [method, setMethod] = useState<"" | "cash" | "upi">("");
  const [code, setCode] = useState("");
  const [noCode, setNoCode] = useState(false);
  const [reason, setReason] = useState("");
  const needsMoney = o.collect > 0;
  const ready = (!needsMoney || method) && (!o.codeNeeded || (noCode ? reason.trim().length > 2 : code.length === 4));

  return (
    <Card style={{ borderColor: c.green, borderWidth: 2, gap: 12 }}>
      {needsMoney && (
        <>
          <T bold size={20}>{t("Collect {amount}", { amount: rupee(o.collect) })}</T>
          <T small muted>{t("How did the customer pay?")}</T>
          <Chips value={method} onChange={setMethod} options={[{ key: "cash", label: `💵 ${t("Cash")}` }, { key: "upi", label: `📱 ${t("UPI")}` }]} />
        </>
      )}
      {o.codeNeeded && !noCode && (
          <Field
            label={t("Ask the customer for the 4-digit delivery code")}
            placeholder="0000"
            inputMode="numeric"
            maxLength={4}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, ""))}
            style={{ fontSize: 28, fontWeight: "800", letterSpacing: 12, textAlign: "center", minHeight: 60 }}
          />
      )}
      {o.codeNeeded && noCode && <Field label={t("Why is there no code? The store will see this.")} value={reason} onChangeText={setReason} maxLength={200} />}
      <Button big label={t("Finish delivery")} disabled={!ready} onPress={() => deliver({ ...(noCode ? { noCodeReason: reason.trim() } : { code }), ...(method ? { collected: method } : {}) })} />
      {o.codeNeeded && <Button kind="plain" label={t(noCode ? "Enter the code" : "Customer has no code")} onPress={() => setNoCode(!noCode)} />}
    </Card>
  );
}
