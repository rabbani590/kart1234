import { useState } from "react";
import { Pressable, View } from "react-native";
import { AlertsCard } from "../AlertsCard";
import { plural, rupee } from "../format";
import { useNav } from "../nav";
import { isMainStore, useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Empty, ErrorText, Heading, Loading, Page, Row, Sheet, Stat, Stats, T, useAction } from "../ui";
import type { useLoad } from "../usePoll";
import { ShopProblems } from "./ShopSettings";
import { KhataList } from "./Khata";
import { OrderCard } from "./Orders";
import { Refunds } from "./Refunds";
import type { Home } from "./types";

export function StoreHome({ home, goTo }: { home: ReturnType<typeof useLoad<Home>>; goTo: (tab: string) => void }) {
  const { call, session } = useSession();
  const nav = useNav();
  const { data, error, reload } = home;
  const action = useAction();
  const [askClose, setAskClose] = useState(false);
  const setClosed = (forceClosed: boolean) =>
    action.run(async () => {
      await call("PATCH", "/api/owner/settings", { forceClosed });
      await reload();
    });

  if (!data) return <Page title={session!.name}>{error ? <ErrorText text={error} /> : <Loading />}</Page>;
  // The main store's own switch is the one that closes every store.
  const closedHere = data.store.closedBy === "owner" || (data.store.closedBy === "admin" && isMainStore(session!));
  const { store, today, waiting, openOrders, lowStock } = data;
  return (
    <Page title={session!.name} onRefresh={reload}>
      <ErrorText text={action.error || error} />
      <AlertsCard role="store" />
      {session!.kind && <ShopProblems />}
      <Card style={store.open ? { backgroundColor: c.mint, borderColor: c.green } : { backgroundColor: c.redBg, borderColor: c.red }}>
        <Row style={{ justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <T bold size={18}>{store.open ? "Store is open" : "Store is closed"}</T>
            <T small muted>{store.open ? (store.opensAt === store.closesAt ? "Open all day" : `Closes at ${store.closesAt}`) : closedHere ? "Customers can't order until you open it." : store.closedBy === "admin" ? "The Pakkinti Basket admin has closed all stores for now." : `Opens at ${store.opensAt}`}</T>
          </View>
          {store.open && <Button kind="danger" label="Close" onPress={() => setAskClose(true)} />}
          {closedHere && <Button label="Open now" onPress={() => setClosed(false)} />}
        </Row>
      </Card>

      <Card>
        <T small muted bold>TODAY</T>
        <Stats>
          <Stat k="Sales" v={rupee(today.revenue)} color={c.greenDark} />
          <Stat k="Orders" v={String(today.orders)} />
          <Stat k="Average order" v={rupee(today.averageOrder)} />
          <Stat k="Cancelled" v={String(today.cancelled)} />
        </Stats>
      </Card>

      <Todo icon="🔔" text={waiting.newOrders ? `${plural(waiting.newOrders, "new order")} to accept` : ""} onPress={() => goTo("orders")} />
      <Todo icon="↩️" text={waiting.refundRequests ? `${plural(waiting.refundRequests, "refund request")} to answer` : ""} onPress={() => nav.open(<Refunds onChange={reload} />)} />
      <Todo icon="📒" text={waiting.khataRequests && isMainStore(session!) ? `${plural(waiting.khataRequests, "khata request")} to answer` : ""} onPress={() => nav.open(<KhataList onChange={reload} />)} />
      <Todo icon="📦" text={lowStock.total ? `${plural(lowStock.total, "product")} running low` : ""} onPress={() => goTo("stock")} />

      <Heading>Open orders ({openOrders.total})</Heading>
      {openOrders.latest.length === 0 && <Empty icon="🧾" text="No open orders right now." />}
      {openOrders.latest.slice(0, 5).map((o) => <OrderCard key={o.id} o={o} onChange={reload} />)}
      {openOrders.total > 5 && <Button kind="plain" label="See all open orders" onPress={() => goTo("orders")} />}

      <Sheet title="Close the store now?" open={askClose} onClose={() => setAskClose(false)}>
        <T>Customers can't place orders until you open it again. Orders you already have stay.</T>
        <Button
          kind="danger"
          label="Yes, close the store"
          onPress={async () => {
            await setClosed(true);
            setAskClose(false);
          }}
        />
      </Sheet>
    </Page>
  );
}

function Todo({ icon, text, onPress }: { icon: string; text: string; onPress: () => void }) {
  if (!text) return null;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ backgroundColor: c.warnBg, borderRadius: 14, padding: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <T size={20}>{icon}</T>
      <T bold color={c.warn} style={{ flex: 1 }}>{text}</T>
      <T bold color={c.warn}>›</T>
    </Pressable>
  );
}
