import { useState } from "react";
import { View } from "react-native";
import { ago, callPhone, dateTime, plural, rupee, slotLabel, whatsapp } from "../format";
import { useNav } from "../nav";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Chips, Empty, ErrorText, Field, Heading, Line, Loading, Note, Page, Pill, Row, Sheet, T, useAction, type Tone } from "../ui";
import { useLoad } from "../usePoll";
import type { Order, Rider, Status } from "./types";

export const STATUS: Record<Status, { label: string; tone: Tone }> = {
  new: { label: "New", tone: "warn" },
  accepted: { label: "Accepted", tone: "good" },
  picking: { label: "Picking", tone: "good" },
  packed: { label: "Packed", tone: "good" },
  out: { label: "Out for delivery", tone: "strong" },
  delivered: { label: "Delivered", tone: "quiet" },
  cancelled: { label: "Cancelled", tone: "bad" },
};
const PICKUP_LABEL: Partial<Record<Status, string>> = { packed: "Ready to collect", delivered: "Collected" };
const NEXT: Partial<Record<Status, { to: Status; label: string }>> = {
  new: { to: "accepted", label: "Accept order" },
  accepted: { to: "picking", label: "Start picking" },
  picking: { to: "packed", label: "Mark packed" },
  packed: { to: "out", label: "Hand to rider" },
  out: { to: "delivered", label: "Mark delivered" },
};
/** Packed and waiting for the customer, who collects it: <HandOver /> asks for the code. */
const toCollect = (o: Order) => !!o.pickup && o.storeStatus === "packed";
/** Ordered with neighbours, and others can still join: the server refuses to pack it before. */
const canJoin = (o: Order) => !!o.together && o.together.homes === undefined && o.storeStatus !== "cancelled" && Date.now() < o.together.closesAt;
const sharedNote = (o: Order) =>
  canJoin(o) ? `👥 Neighbours can join until ${new Date(o.together!.closesAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}. Pack it after that.`
    : (o.together?.homes ?? 1) > 1 ? `👥 ${o.together!.homes} homes, one rider trip · ${o.together!.code}` : "";
/** With a rider on the order, picking up and delivering are the rider's to mark. */
const nextStep = (o: Order) => (toCollect(o) || canJoin(o) ? undefined : o.riderAssigned && !o.dispatch?.failed && (o.storeStatus === "packed" || o.storeStatus === "out") ? undefined : NEXT[o.storeStatus]);
const items = (o: Order) => plural(o.lines.reduce((n, l) => n + l.qty, 0), "item");

type Filter = "open" | Status | "all";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "new", label: "New" },
  { key: "packed", label: "Packed" },
  { key: "out", label: "On the way" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];
const PAGE = 30;

export function Orders({ onChange }: { onChange: () => Promise<void> }) {
  const [filter, setFilter] = useState<Filter>("open");
  const [limit, setLimit] = useState(PAGE);
  const { data, error, reload } = useLoad<{ orders: Order[]; total: number }>(`/api/owner/orders?limit=${limit}${filter === "all" ? "" : `&status=${filter}`}`, 12_000);
  const changed = async () => void (await Promise.all([reload(), onChange()]));
  return (
    <Page
      title="Orders"
      onRefresh={reload}
      top={
        <Chips
          options={FILTERS}
          value={filter}
          onChange={(f) => {
            setFilter(f);
            setLimit(PAGE);
          }}
        />
      }
    >
      <ErrorText text={error} />
      {!data && !error && <Loading />}
      {data?.orders.length === 0 && <Empty icon="🧾" text="No orders here." />}
      {data?.orders.map((o) => <OrderCard key={o.id} o={o} onChange={changed} />)}
      {data && data.total > data.orders.length && limit < 200 && <Button kind="plain" label="Show more" onPress={() => setLimit(Math.min(200, limit + PAGE))} />}
    </Page>
  );
}

export function OrderCard({ o, onChange }: { o: Order; onChange: () => Promise<void> }) {
  const nav = useNav();
  const { call } = useSession();
  const { error, run } = useAction();
  const next = nextStep(o);
  return (
    <Card style={o.storeStatus === "new" ? { borderColor: "#E0A100", borderWidth: 2 } : undefined}>
      <Card label={`Order ${o.id}`} onPress={() => nav.open(<OrderPage id={o.id} onChange={onChange} />)} style={{ borderWidth: 0, padding: 0 }}>
        <Row style={{ justifyContent: "space-between" }}>
          <T bold>#{o.id}</T>
          <Pill {...pill(o)} />
        </Row>
        {!!sharedNote(o) && <T small bold color={c.greenDark}>{sharedNote(o)}</T>}
        {o.slot && <Pill tone="warn" text={`🕒 ${o.pickup ? "Collects" : "Deliver"}: ${slotLabel(o.slot)}`} />}
        <T lines={1}>{o.pickup ? "🏪 Customer collects" : o.address}</T>
        <Row style={{ justifyContent: "space-between" }}>
          <T small muted style={{ flex: 1 }}>{ago(o.placedAt)} · {items(o)} · {o.payment}</T>
          <T bold>{rupee(o.total)}</T>
        </Row>
        {o.riderAssigned && !o.dispatch?.failed && o.storeStatus !== "cancelled" && <T small muted>🛵 {o.rider.name}</T>}
      </Card>
      <ErrorText text={error} />
      {next && (
        <Button
          label={next.label}
          onPress={async () => {
            await run(() => call("POST", `/api/owner/orders/${o.id}/status`, { status: next.to }));
            await onChange();
          }}
        />
      )}
      {toCollect(o) && <Button label="Hand to customer" onPress={() => nav.open(<OrderPage id={o.id} onChange={onChange} />)} />}
    </Card>
  );
}
const pill = (o: Order) => (o.dispatch?.failed && o.storeStatus === "out" ? { text: "Not delivered", tone: "bad" as const } : { text: o.pickup ? (PICKUP_LABEL[o.storeStatus] ?? STATUS[o.storeStatus].label) : STATUS[o.storeStatus].label, tone: STATUS[o.storeStatus].tone });

export function OrderPage({ id, onChange }: { id: string; onChange?: () => Promise<void> }) {
  const { call } = useSession();
  const { data, error: loadError, reload } = useLoad<{ order: Order; customer: { id: string; name: string | null; phone: string } | null }>(`/api/owner/orders/${id}`, 12_000);
  const { error, run } = useAction();
  const [sheet, setSheet] = useState<"" | "cancel" | "rider">("");
  const [reason, setReason] = useState("");
  const o = data?.order;
  if (!o) return <Page title={`#${id}`} back>{loadError ? <ErrorText text={loadError} /> : <Loading />}</Page>;

  const act = async (method: string, what: string, body: unknown) => {
    const ok = await run(() => call(method, `/api/owner/orders/${id}/${what}`, body));
    await Promise.all([reload(), onChange?.()]);
    return ok;
  };
  const next = nextStep(o);
  const failed = o.dispatch?.failed;
  const open = o.storeStatus !== "delivered" && o.storeStatus !== "cancelled";
  const canAssign = open && (!o.dispatch?.pickedAt || !!failed);
  const canCancel = open && (o.storeStatus !== "out" || !!failed);
  const buyer = o.forOther ?? data.customer;

  return (
    <Page title={`#${o.id}`} back onRefresh={reload} footer={next && <Button big label={next.label} onPress={() => act("POST", "status", { status: next.to })} />}>
      <ErrorText text={error || loadError} />
      <Row style={{ justifyContent: "space-between" }}>
        <Pill {...pill(o)} />
        <T small muted>{dateTime(o.placedAt)}{o.via === "whatsapp" ? " · WhatsApp" : ""}</T>
      </Row>
      {open && !!sharedNote(o) && <Note>{sharedNote(o)}</Note>}
      {open && o.slot && <Note tone="warn">🕒 {o.pickup ? "Collects" : "Deliver"}: {slotLabel(o.slot)}</Note>}
      {toCollect(o) && <HandOver o={o} give={(code) => act("POST", "status", { status: "delivered", ...(code ? { code } : {}) })} />}
      {failed && <Note tone="warn">The rider could not deliver: {failed.reason}. Choose another rider or cancel the order.</Note>}
      {o.dispatch?.noCodeReason && <Note tone="warn">Delivered without the customer's code: {o.dispatch.noCodeReason}</Note>}
      {o.cancel && <Note tone="warn">Cancelled by {o.cancel.by}: {o.cancel.reason}{o.cancel.refund ? `. ${rupee(o.cancel.refund)} refunded.` : ""}</Note>}

      <Card>
        <T small muted bold>CUSTOMER</T>
        <T bold size={17}>{buyer?.name || "Customer"}</T>
        {o.forOther && <T small muted>Ordered by {data.customer?.name || "family"} for {o.forOther.name}{o.forOther.hidePrices ? ". Don't put a bill in the bag." : ""}</T>}
        {o.pickup ? <T bold>🏪 Collects from the store</T> : <T>{o.address}</T>}
        {o.note ? <Note>📝 {o.note}</Note> : null}
        {buyer && (
          <Row>
            <Button kind="plain" style={{ flex: 1 }} label="📞 Call" onPress={() => callPhone(buyer.phone)} />
            <Button kind="plain" style={{ flex: 1 }} label="💬 WhatsApp" onPress={() => whatsapp(buyer.phone)} />
          </Row>
        )}
      </Card>

      {!o.pickup && <Card>
        <T small muted bold>RIDER</T>
        {o.riderAssigned && !failed ? (
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <T bold>{o.rider.name}</T>
              <T small muted>{o.dispatch?.arrivedAt ? "Reached the customer" : o.dispatch?.pickedAt ? "Has the bag" : "Coming to the store"}</T>
            </View>
            <Button kind="plain" label="📞 Call" onPress={() => callPhone(o.rider.phone)} />
          </Row>
        ) : (
          <T muted>{open ? (o.storeStatus === "new" ? "Riders see the order once you accept it." : "Waiting for a rider to accept.") : "No rider from the app."}</T>
        )}
        {canAssign && <Button kind="plain" label={o.riderAssigned && !failed ? "Change rider" : "Choose a rider"} onPress={() => setSheet("rider")} />}
      </Card>}

      <Heading>{items(o)}</Heading>
      <Card>
        {o.lines.map((l) => (
          <Row key={l.productId}>
            <T size={22}>{l.icon}</T>
            <View style={{ flex: 1 }}>
              <T bold>{l.name}</T>
              {l.size || l.extras?.length ? <T bold color={c.greenDark}>{l.unit}</T> : <T small muted>{l.unit}</T>}
            </View>
            <T bold>× {l.qty}</T>
            <T style={{ minWidth: 56, textAlign: "right" }}>{rupee(l.price * l.qty)}</T>
          </Row>
        ))}
        <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 8 }}>
          <Line k="Items" v={rupee(o.subtotal)} />
          <Line k={o.pickup ? "Handling" : "Delivery and handling"} v={rupee(o.delivery + o.handling)} />
          {o.fees?.map((f) => <Line key={f.key} k={f.label} v={rupee(f.amount)} />)}
          {!!o.discount && <Line k="Coupon" v={`− ${rupee(o.discount)}`} />}
          {!!o.tip && <Line k="Tip for the rider" v={rupee(o.tip)} />}
          <Line bold k="Total" v={rupee(o.total)} />
          {!!o.packRefund && <Line k="Refund for missing items" v={`− ${rupee(o.packRefund)}`} />}
          <Line k={o.payment} v={o.dispatch?.collected ? `Collected (${o.dispatch.collected.method === "upi" ? "UPI" : "cash"})` : o.paid ? "Paid" : "To collect"} />
        </View>
      </Card>

      {o.lunch && (
        <>
          <Heading>Group lunch: write each name on the box</Heading>
          <Card>
            {o.lunch.people.map((p, i) => (
              <View key={i} style={{ paddingVertical: 4 }}>
                <T bold>{p.name}</T>
                {p.items.map((x) => <T key={x.productId}>{x.qty} × {x.name}, {x.unit}</T>)}
              </View>
            ))}
          </Card>
        </>
      )}

      {!!o.statusHistory?.length && (
        <Card>
          <T small muted bold>HISTORY</T>
          {o.statusHistory.map((h, i) => <Line key={i} k={(o.pickup && PICKUP_LABEL[h.status]) || STATUS[h.status].label} v={dateTime(h.at)} />)}
        </Card>
      )}
      {canCancel && <Button kind="danger" label="Cancel order" onPress={() => setSheet("cancel")} />}

      <Sheet title="Cancel this order?" open={sheet === "cancel"} onClose={() => setSheet("")}>
        <T>Money paid online goes back to the customer's bank. Money paid from the Pakkinti wallet goes back to the wallet. This can't be undone.</T>
        <Chips value={reason} onChange={setReason} options={["Out of stock", "Customer asked", "Too far", "Store closing"].map((x) => ({ key: x, label: x }))} />
        <Field label="Reason (the customer sees this)" value={reason} onChangeText={setReason} maxLength={200} />
        <Button
          kind="danger"
          label="Yes, cancel the order"
          disabled={!reason.trim()}
          onPress={async () => {
            await act("POST", "cancel", { reason: reason.trim() });
            setSheet("");
          }}
        />
      </Sheet>
      <Sheet title="Who delivers this order?" open={sheet === "rider"} onClose={() => setSheet("")}>
        <PickRider
          pick={async (riderId) => {
            await act("PUT", "rider", { riderId });
            setSheet("");
          }}
          canOffer={o.riderAssigned && o.storeStatus !== "out"}
        />
      </Sheet>
    </Page>
  );
}

/** The customer is at the counter: check their code and give them the bag. */
function HandOver({ o, give }: { o: Order; give: (code?: string) => Promise<unknown> }) {
  const [code, setCode] = useState("");
  return (
    <Card>
      <T bold size={17}>🏪 The customer collects this order</T>
      {!o.paid && !/khata/i.test(o.payment) && <Note tone="warn">Take {rupee(o.total - (o.packRefund ?? 0))} from the customer.</Note>}
      <Field label="Customer's code (4 digits)" value={code} onChangeText={(x) => setCode(x.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={4} />
      <Button label="Hand over" disabled={code.length !== 4} onPress={() => give(code)} />
      <Button kind="plain" label="No code, hand over" onPress={() => give()} />
    </Card>
  );
}

function PickRider({ pick, canOffer }: { pick: (id: string | null) => Promise<void>; canOffer: boolean }) {
  const { session } = useSession();
  const { data, error } = useLoad<{ riders: Rider[] }>("/api/owner/riders");
  const riders = data?.riders.filter((r) => r.active).sort((a, b) => Number(b.online) - Number(a.online) || a.openOrders.length - b.openOrders.length);
  return (
    <>
      <ErrorText text={error} />
      {!data && !error && <Loading />}
      {riders?.length === 0 && <T muted>{session!.kind ? "You have no riders of your own. Pakkinti Basket riders near you get this order by themselves." : "No riders yet. The Pakkinti Basket admin adds them on the admin page."}</T>}
      {riders?.map((r) => (
        <Row key={r.id} style={{ justifyContent: "space-between" }}>
          <View style={{ flex: 1 }}>
            <T bold>{r.name}</T>
            <T small muted>{r.online ? "Online" : "Offline"} · {r.openOrders.length ? `carrying ${plural(r.openOrders.length, "order")}` : "free"}</T>
          </View>
          <Button label="Give" onPress={() => pick(r.id)} />
        </Row>
      ))}
      {canOffer && <Button kind="plain" label="Offer to every online rider" onPress={() => pick(null)} />}
    </>
  );
}
