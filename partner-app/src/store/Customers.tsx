// CRM: who the customers are, how much they buy, who went quiet, and notes about them.
import { useState } from "react";
import { View } from "react-native";
import { ago, callPhone, dateTime, plural, rupee, whatsapp } from "../format";
import { useNav } from "../nav";
import { isMainStore, useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Chips, Empty, ErrorText, Field, Heading, Line, Loading, Page, Pill, Row, Sheet, Stat, Stats, T, useAction, type Tone } from "../ui";
import { useLoad } from "../usePoll";
import { KhataPage } from "./Khata";
import { OrderPage, STATUS } from "./Orders";
import { useSettled } from "./Stock";
import type { Customer, CustomerPage, Group } from "./types";

type Filter = Group | "all";
const GROUPS: { key: Filter; label: string; about: string }[] = [
  { key: "all", label: "All", about: "Everyone who has logged in to Pakkinti Basket." },
  { key: "regular", label: "Regular", about: "3 or more orders in the last 60 days." },
  { key: "quiet", label: "Gone quiet", about: "No order for 30 days. A call can bring them back." },
  { key: "new", label: "New", about: "One order or none so far." },
  { key: "khata", label: "Khata due", about: "They owe money on their khata." },
];
const TAG: Record<Group, { text: string; tone: Tone }> = {
  regular: { text: "Regular", tone: "good" },
  quiet: { text: "Gone quiet", tone: "warn" },
  new: { text: "New", tone: "quiet" },
  khata: { text: "Khata due", tone: "bad" },
};
const PAGE = 40;

export function Customers() {
  const nav = useNav();
  const main = isMainStore(useSession().session!);
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<Filter>("all");
  const [sort, setSort] = useState("recent");
  const [limit, setLimit] = useState(PAGE);
  const search = useSettled(q.trim());
  const { data, error, reload } = useLoad<{ customers: Customer[]; total: number; counts: Record<Filter, number> }>(
    `/api/owner/customers?group=${group}&sort=${sort}&limit=${limit}&q=${encodeURIComponent(search)}`,
    60_000,
  );
  return (
    <Page
      title="Customers"
      onRefresh={reload}
      top={
        <>
          <Field placeholder="Search name, phone or note" value={q} onChangeText={setQ} autoCorrect={false} />
          <Chips value={group} onChange={setGroup} options={GROUPS.filter((g) => main || g.key !== "khata").map((g) => ({ key: g.key, label: data ? `${g.label} ${data.counts[g.key]}` : g.label }))} />
        </>
      }
    >
      <T small muted>{group === "all" && !main ? "Everyone who has ordered from your shop." : GROUPS.find((g) => g.key === group)!.about}</T>
      <Chips value={sort} onChange={setSort} options={[{ key: "recent", label: "Latest" }, { key: "spent", label: "Spent most" }, { key: "orders", label: "Most orders" }]} />
      <ErrorText text={error} />
      {!data && !error && <Loading />}
      {data?.customers.length === 0 && <Empty icon="👥" text="No customers here." />}
      {data?.customers.map((x) => (
        <Card key={x.id} label={x.name ?? x.phone} onPress={() => nav.open(<CustomerDetail id={x.id} onChange={reload} />)}>
          <Row>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.mint, alignItems: "center", justifyContent: "center" }}>
              <T bold size={18} color={c.greenDark}>{(x.name ?? "?")[0].toUpperCase()}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T bold>{x.name ?? "No name yet"}</T>
              <T small muted>{x.phone}</T>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <T bold>{rupee(x.spent)}</T>
              <T small muted>{plural(x.orders, "order")}</T>
            </View>
          </Row>
          <Row style={{ flexWrap: "wrap", gap: 6 }}>
            {x.groups.map((g) => <Pill key={g} text={g === "khata" ? `Owes ${rupee(x.khataDue)}` : TAG[g].text} tone={TAG[g].tone} />)}
            {x.lastOrderAt && <T small muted>Last order {ago(x.lastOrderAt)}</T>}
          </Row>
          {x.note && <T small lines={2}>📝 {x.note}</T>}
        </Card>
      ))}
      {data && data.total > data.customers.length && limit < 200 && <Button kind="plain" label="Show more" onPress={() => setLimit(Math.min(200, limit + PAGE))} />}
    </Page>
  );
}

function CustomerDetail({ id, onChange }: { id: string; onChange: () => Promise<void> }) {
  const nav = useNav();
  const { call, session } = useSession();
  const { data, error, reload } = useLoad<CustomerPage>(`/api/owner/customers/${id}`);
  const note = useAction();
  const [draft, setDraft] = useState<string | null>(null); // null = not editing
  if (!data) return <Page title="Customer" back>{error ? <ErrorText text={error} /> : <Loading />}</Page>;
  const { customer: x, stats, khata } = data;
  const changed = async () => void (await Promise.all([reload(), onChange()]));
  return (
    <Page title={x.name ?? "Customer"} back onRefresh={reload}>
      <ErrorText text={error} />
      <Card>
        <Row style={{ flexWrap: "wrap", gap: 6 }}>
          {data.groups.map((g) => <Pill key={g} {...TAG[g]} />)}
        </Row>
        <T bold size={18}>+91 {x.phone}</T>
        <T small muted>Customer since {dateTime(x.createdAt)}</T>
        <Row>
          <Button kind="plain" style={{ flex: 1 }} label="📞 Call" onPress={() => callPhone(x.phone)} />
          <Button kind="plain" style={{ flex: 1 }} label="💬 WhatsApp" onPress={() => whatsapp(x.phone)} />
        </Row>
      </Card>

      <Card onPress={() => setDraft(data.note?.text ?? "")} label="Note">
        <Row style={{ justifyContent: "space-between" }}>
          <T small muted bold>YOUR NOTE</T>
          <T small bold color={c.greenDark}>{data.note ? "Edit" : "Add"}</T>
        </Row>
        <T muted={!data.note}>{data.note?.text ?? "Write something to remember, like \"rings only after 6 PM\". The customer never sees it."}</T>
      </Card>

      <Card>
        <Stats>
          <Stat k="Spent" v={rupee(stats.spent)} color={c.greenDark} />
          <Stat k="Orders" v={String(stats.orders)} />
          <Stat k="Average order" v={rupee(stats.averageOrder)} />
          <Stat k="Last order" v={stats.lastOrderAt ? ago(stats.lastOrderAt) : "–"} />
          <Stat k="Cancelled" v={String(stats.cancelled)} />
          <Stat k="Pakkinti wallet" v={rupee(x.wallet)} />
        </Stats>
      </Card>

      {khata && isMainStore(session!) && (
        <Card label="Khata" onPress={() => nav.open(<KhataPage userId={id} onChange={changed} />)}>
          <Row style={{ justifyContent: "space-between" }}>
            <T bold>📒 Khata</T>
            <T bold color={khata.due ? c.red : c.greenDark}>{khata.due ? `Owes ${rupee(khata.due)}` : "Nothing due"} ›</T>
          </Row>
        </Card>
      )}

      {data.buysMost.length > 0 && (
        <>
          <Heading>Buys most</Heading>
          <Card>
            {data.buysMost.map((p) => (
              <Row key={p.productId}>
                <T size={22}>{p.icon}</T>
                <T style={{ flex: 1 }}>{p.name} <T small muted>{p.unit}</T></T>
                <T small muted>{p.qty} in {plural(p.orders, "order")}</T>
              </Row>
            ))}
          </Card>
        </>
      )}

      {x.addresses.length > 0 && (
        <>
          <Heading>Addresses</Heading>
          {x.addresses.map((a) => (
            <Card key={a.id}>
              <T bold>{a.label}</T>
              <T>{[a.line1, a.area, a.landmark && `Near ${a.landmark}`, a.city, a.pincode].filter(Boolean).join(", ")}</T>
            </Card>
          ))}
        </>
      )}

      <Heading>Orders</Heading>
      {data.orders.length === 0 && <Empty icon="🧾" text="No orders yet." />}
      {data.orders.map((o) => (
        <Card key={o.id} label={`Order ${o.id}`} onPress={() => nav.open(<OrderPage id={o.id} onChange={changed} />)}>
          <Row style={{ justifyContent: "space-between" }}>
            <T bold>#{o.id}</T>
            <Pill text={STATUS[o.storeStatus].label} tone={STATUS[o.storeStatus].tone} />
          </Row>
          <Line k={dateTime(o.placedAt)} v={rupee(o.total)} />
        </Card>
      ))}

      <Sheet title="Your note" open={draft !== null} onClose={() => setDraft(null)}>
        <Field placeholder="Rings only after 6 PM" multiline maxLength={500} value={draft ?? ""} onChangeText={setDraft} />
        <ErrorText text={note.error} />
        <Button
          label="Save note"
          onPress={async () => {
            if (!(await note.run(() => call("PATCH", `/api/owner/customers/${id}`, { note: draft })))) return;
            await changed();
            setDraft(null);
          }}
        />
      </Sheet>
    </Page>
  );
}
