import { useEffect, useRef, useState } from "react";
import { Vibration, View } from "react-native";
import { useAlerts } from "../alerts";
import { AlertsCard } from "../AlertsCard";
import { ago, rupee, slotLabel } from "../format";
import { useT } from "../i18n";
import { askToLocate, mayLocate, startSharing, stopSharing } from "../location";
import { useNav } from "../nav";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Empty, ErrorText, Heading, Loading, Note, OnOff, Page, Pill, Row, T, Tabs, useAction } from "../ui";
import { useLoad } from "../usePoll";
import { RiderComing } from "./Coming";
import { RiderEarnings } from "./Earnings";
import { Delivery } from "./Delivery";
import { LocationAsk } from "./LocationAsk";
import { RiderProfile } from "./Profile";
import type { Home, Offer, RiderOrder } from "./types";

const POLL_MS = 8_000;

export function RiderApp() {
  const t = useT();
  const [tab, setTab] = useState("orders");
  const home = useLoad<Home>("/api/rider/orders", POLL_MS);
  const place = useSharedLocation(home.data);
  useNewOrderAlert(home.data);
  const nav = useNav();
  useAlerts((d) => {
    if (d.kind !== "rider") return;
    nav.closeAll();
    setTab("orders");
    void home.reload();
    if (d.orderId && (d.event === "assigned" || d.event === "bag_ready")) nav.open(<Delivery id={d.orderId} onChange={home.reload} />);
  }, home.reload);

  return (
    <>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "orders", label: t("Orders"), icon: "🛵", badge: home.data?.available.length, screen: <Orders home={home} noPlace={place.missing} askPlace={place.ask} /> },
          { key: "earnings", label: t("Earnings"), icon: "💰", screen: <RiderEarnings /> },
          { key: "profile", label: t("Profile"), icon: "👤", screen: <RiderProfile /> },
        ]}
      />
      <LocationAsk open={place.asking} onAnswer={place.answer} />
    </>
  );
}

/**
 * The customer sees where the rider is, only while a bag is on its way. The reason is shown with the
 * first order the rider takes, before the phone asks to allow it.
 */
function useSharedLocation(home?: Home) {
  const t = useT();
  const carrying = home && home.active.some((o) => o.stage === "picked" || o.stage === "arrived");
  const busy = !!home?.active.length;
  const [allowed, setAllowed] = useState<boolean>();
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false); // allowed, but the phone's location is off

  useEffect(() => {
    if (!busy) return;
    void mayLocate().then((ok) => {
      setAllowed(ok);
      setAsking(!ok);
    });
  }, [busy]);
  useEffect(() => {
    if (carrying === undefined) return;
    if (!carrying) void stopSharing().catch(() => {});
    else if (allowed) startSharing(t("Pakkinti Basket delivery"), t("Sharing your location with the customer")).then((ok) => setFailed(!ok), () => setFailed(true));
  }, [carrying, allowed, t]);
  useEffect(() => () => void stopSharing().catch(() => {}), []); // logged out

  return {
    missing: busy && (allowed === false || (!!carrying && failed)),
    asking,
    ask: () => setAsking(true),
    answer: async (yes: boolean) => {
      setAsking(false);
      if (yes) setAllowed(await askToLocate().catch(() => false));
    },
  };
}

function useNewOrderAlert(home?: Home) {
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!home) return;
    const ids = [...home.available, ...home.active].map((o) => o.id);
    if (seen.current && ids.some((id) => !seen.current!.has(id))) Vibration.vibrate([0, 500, 250, 500]);
    seen.current = new Set([...(seen.current ?? []), ...ids]);
  }, [home]);
}

function Orders({ home, noPlace, askPlace }: { home: ReturnType<typeof useLoad<Home>>; noPlace: boolean; askPlace: () => void }) {
  const t = useT();
  const nav = useNav();
  const { call, session } = useSession();
  const { data, error, reload } = home;
  const action = useAction();
  const setOnline = (online: boolean) =>
    action.run(async () => {
      await call("PATCH", "/api/rider/me", { online });
      await reload();
    });

  return (
    <Page title={t("Hello, {name}", { name: session!.name.split(" ")[0] })} onRefresh={reload}>
      <ErrorText text={action.error || error} />
      {!data ? (
        !error && <Loading />
      ) : (
        <>
          <Card style={data.online ? { backgroundColor: c.mint, borderColor: c.green } : undefined}>
            <Row style={{ justifyContent: "space-between" }}>
              <View style={{ flex: 1 }}>
                <T bold size={18}>{t(data.online ? "You are online" : "You are offline")}</T>
                <T small muted>{t(data.online ? "New orders will show here." : "Go online to get orders.")}</T>
              </View>
              <OnOff label={t("Online")} value={data.online} onChange={setOnline} />
            </Row>
          </Card>
          <AlertsCard role="rider" />
          {noPlace && (
            <>
              <Note tone="warn">{t("Turn on location for this app, so the customer can see you coming.")}</Note>
              <Button kind="plain" label={t("Turn on location")} onPress={askPlace} />
            </>
          )}

          <Button kind="plain" label={`🗓️ ${t("Coming days")}`} onPress={() => nav.open(<RiderComing />)} />

          {data.active.length > 0 && <Heading>{t("Your orders")}</Heading>}
          {data.active.map((o) => <ActiveCard key={o.id} o={o} reload={reload} />)}

          {data.online && (
            <>
              <Heading>{t("Waiting for a rider")}</Heading>
              {data.available.length === 0 && <Empty icon="🛵" text={t("No orders right now. Keep the app open.")} />}
              {data.available.map((o) => <OfferCard key={o.id} o={o} reload={reload} />)}
            </>
          )}
          {!data.online && data.active.length === 0 && <Empty icon="😴" text={t("You won't get orders while offline.")} />}
        </>
      )}
    </Page>
  );
}

const NEXT: Record<string, string> = { accepted: "Go to the store", at_store: "Collect the bag", picked: "Deliver to customer", arrived: "Give the order" };

function ActiveCard({ o, reload }: { o: RiderOrder; reload: () => Promise<void> }) {
  const t = useT();
  const nav = useNav();
  return (
    <Card label={`#${o.id}`} onPress={() => nav.open(<Delivery id={o.id} onChange={reload} />)} style={{ borderColor: c.green, borderWidth: 2 }}>
      <Row style={{ justifyContent: "space-between" }}>
        <T bold>#{o.id}</T>
        <Pill tone="strong" text={t(NEXT[o.stage] ?? "")} />
      </Row>
      {o.store && (o.stage === "accepted" || o.stage === "at_store") && <T bold lines={1}>🏪 {o.store.name}</T>}
      {o.together && <Pill text={`👥 ${t("Home {n} of {m}, one trip", { n: o.together.place, m: o.together.homes })}`} />}
      {o.slot && <Pill tone="warn" text={`🕒 ${slotLabel(o.slot, t)}`} />}
      <T lines={2}>{o.customer?.name} · {o.address}</T>
      <Row style={{ justifyContent: "space-between" }}>
        <T small muted>{o.km} km · {t("{n} items", { n: o.itemCount })}</T>
        {o.collect > 0 ? <Pill tone="warn" text={t("Collect {amount}", { amount: rupee(o.collect) })} /> : <Pill text={t("Paid")} />}
      </Row>
    </Card>
  );
}

function OfferCard({ o, reload }: { o: Offer; reload: () => Promise<void> }) {
  const t = useT();
  const nav = useNav();
  const { call } = useSession();
  const { error, run } = useAction();
  const accept = async () => {
    const ok = await run(() => call("POST", `/api/rider/orders/${o.id}/accept`));
    await reload();
    if (ok) nav.open(<Delivery id={o.id} onChange={reload} />);
  };
  return (
    <Card>
      <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <View style={{ flex: 1 }}>
          {o.from && <T bold lines={2}>🏪 {o.from.name}{o.from.area ? `, ${o.from.area}` : ""}</T>}
          <T bold size={17}>{o.from ? "→ " : ""}{o.area?.name ?? t("Nearby")}</T>
          <T small muted>{o.km} km · {t("{n} items", { n: o.itemCount })} · {ago(o.placedAt, t)}</T>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <T bold size={22} color={c.greenDark}>{rupee(o.payout + o.tip)}</T>
          {o.tip > 0 && <T small muted>{t("with {amount} tip", { amount: rupee(o.tip) })}</T>}
        </View>
      </Row>
      {o.together && <Note>👥 {t("{n} homes in one trip. You take all of them and earn {amount} in all, plus tips.", { n: o.together.homes, amount: rupee(o.together.tripPay) })}</Note>}
      {o.slot && <Note tone="warn">🕒 {t("Deliver at this time: {time}", { time: slotLabel(o.slot, t) })}</Note>}
      {o.collect > 0 && <Pill tone="warn" text={t("Collect {amount}", { amount: rupee(o.collect) })} />}
      <ErrorText text={error} />
      <Row>
        <Button kind="plain" label={t("No")} style={{ flex: 1 }} onPress={() => run(() => call("POST", `/api/rider/orders/${o.id}/pass`)).then(reload)} />
        <Button label={t("Accept")} style={{ flex: 2 }} onPress={accept} />
      </Row>
    </Card>
  );
}
