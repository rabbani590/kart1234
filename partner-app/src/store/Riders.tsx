import { useState } from "react";
import { View } from "react-native";
import { callPhone, plural, rupee } from "../format";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Empty, ErrorText, Field, Loading, Page, Pill, Row, Stat, Stats, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import type { Rider } from "./types";

export function Riders() {
  const { session } = useSession();
  const { data, error, reload } = useLoad<{ riders: Rider[] }>("/api/owner/riders", 20_000);
  const riders = data && [...data.riders].sort((a, b) => Number(b.online) - Number(a.online));
  return (
    <Page title="Riders" back onRefresh={reload}>
      <ErrorText text={error} />
      {!data && !error && <Loading />}
      {riders?.length === 0 && <Empty icon="🛵" text={session!.kind ? "You have no riders of your own. Pakkinti Basket riders near you deliver your orders." : "No riders yet. The Pakkinti Basket admin adds them on the admin page."} />}
      {riders?.map((r) => <RiderCard key={r.id} r={r} reload={reload} />)}
    </Page>
  );
}

function RiderCard({ r, reload }: { r: Rider; reload: () => Promise<void> }) {
  const { call } = useSession();
  const { error, run } = useAction();
  const [cash, setCash] = useState("");
  const record = async () => {
    if (await run(() => call("POST", `/api/owner/riders/${r.id}/deposits`, { amount: Number(cash) }))) setCash("");
    await reload();
  };
  return (
    <Card>
      <Row style={{ justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
          <T bold size={17}>{r.name}</T>
          <T small muted>{r.id}{r.vehicle ? ` · ${r.vehicle}` : ""}</T>
        </View>
        <Pill text={!r.active ? "Blocked" : r.online ? "Online" : "Offline"} tone={!r.active ? "bad" : r.online ? "strong" : "quiet"} />
      </Row>
      {r.openOrders.length > 0 && <T small>Carrying {r.openOrders.map((id) => `#${id}`).join(", ")}</T>}
      <Stats>
        <Stat k={`Pay today (${plural(r.today.deliveries, "trip")})`} v={rupee(r.today.total)} />
        <Stat k={`Last 7 days (${plural(r.week.deliveries, "trip")})`} v={rupee(r.week.total)} color={c.greenDark} />
      </Stats>
      <ErrorText text={error} />
      {r.cashInHand > 0 && (
        <>
          <T bold color={c.warn}>Has {rupee(r.cashInHand)} of the store's cash</T>
          <Row>
            <View style={{ flex: 1 }}><Field placeholder={`Cash received ₹ (${r.cashInHand})`} inputMode="numeric" value={cash} onChangeText={(v) => setCash(v.replace(/\D/g, "").slice(0, 6))} /></View>
            <Button label="Record" disabled={!Number(cash)} onPress={record} />
          </Row>
        </>
      )}
      <Button kind="plain" label="📞 Call" onPress={() => callPhone(r.phone)} />
    </Card>
  );
}
