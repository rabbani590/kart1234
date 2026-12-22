import { useState } from "react";
import { View } from "react-native";
import { callPhone, dateTime, rupee } from "../format";
import { useNav } from "../nav";
import { useSession } from "../session";
import { c } from "../theme";
import { Button, Card, Empty, ErrorText, Field, Heading, Line, Loading, Page, Pill, Row, Stat, Stats, T, useAction, type Tone } from "../ui";
import { useLoad } from "../usePoll";
import type { Khata } from "./types";

const STATUS: Record<Khata["status"], { text: string; tone: Tone }> = {
  pending: { text: "Wants a khata", tone: "warn" },
  approved: { text: "Active", tone: "good" },
  paused: { text: "Paused", tone: "quiet" },
  none: { text: "Closed", tone: "quiet" },
};
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 6);

export function KhataList({ onChange }: { onChange?: () => Promise<void> }) {
  const nav = useNav();
  const { data, error, reload } = useLoad<{ khatas: Khata[] }>("/api/owner/khata", 60_000);
  const changed = async () => void (await Promise.all([reload(), onChange?.()]));
  const due = data?.khatas.reduce((n, k) => n + k.due, 0) ?? 0;
  return (
    <Page title="Khata" back onRefresh={reload}>
      <ErrorText text={error} />
      {!data && !error && <Loading />}
      {data && data.khatas.length > 0 && <Card><Line bold k="Total due from customers" v={rupee(due)} color={due ? c.red : c.greenDark} /></Card>}
      {data?.khatas.length === 0 && <Empty icon="📒" text="No customer has a khata yet." />}
      {data?.khatas.map((k) => (
        <Card key={k.userId} label={k.name || k.phone} onPress={() => nav.open(<KhataPage userId={k.userId} onChange={changed} />)}>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <T bold>{k.name || "Customer"}</T>
              <T small muted>{k.phone}</T>
            </View>
            <View style={{ alignItems: "flex-end", gap: 4 }}>
              <T bold color={k.due ? c.red : c.greenDark}>{rupee(k.due)}</T>
              <Pill {...STATUS[k.status]} />
            </View>
          </Row>
        </Card>
      ))}
    </Page>
  );
}

export function KhataPage({ userId, onChange }: { userId: string; onChange?: () => Promise<void> }) {
  const { call } = useSession();
  const { data, error: loadError, reload } = useLoad<{ khatas: Khata[] }>("/api/owner/khata");
  const { error, run } = useAction();
  const [cash, setCash] = useState("");
  const [limit, setLimit] = useState("");
  const k = data?.khatas.find((x) => x.userId === userId);
  if (!k) return <Page title="Khata" back>{loadError || data ? <ErrorText text={loadError || "This khata is closed."} /> : <Loading />}</Page>;

  const act = async (method: string, path: string, body: unknown) => {
    const ok = await run(() => call(method, `/api/owner/khata/${userId}${path}`, body));
    await Promise.all([reload(), onChange?.()]);
    return ok;
  };
  const book = [
    ...k.purchases.map((o) => ({ id: o.id, at: o.placedAt, text: `Order #${o.id}`, amount: o.total })),
    ...k.payments.map((p) => ({ id: p.id, at: p.at, text: p.method.startsWith("Refund") ? p.method : `Paid · ${p.method}`, amount: -p.amount })),
  ].sort((a, b) => b.at - a.at);

  return (
    <Page title={k.name || "Khata"} back onRefresh={reload}>
      <ErrorText text={error || loadError} />
      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <Pill {...STATUS[k.status]} />
          <Button kind="plain" label={`📞 ${k.phone}`} onPress={() => callPhone(k.phone)} />
        </Row>
        <Stats>
          <Stat k="Due now" v={rupee(k.due)} color={k.due ? c.red : c.greenDark} />
          <Stat k="From before this month" v={rupee(k.overdue)} />
          <Stat k="Limit" v={rupee(k.limit)} />
          <Stat k="Can still buy" v={rupee(k.available)} />
        </Stats>
        {k.status === "pending" && (
          <Row>
            <Button kind="danger" style={{ flex: 1 }} label="Refuse" onPress={() => act("PATCH", "", { action: "close" })} />
            <Button style={{ flex: 2 }} label={`Approve, limit ${rupee(k.limit)}`} onPress={() => act("PATCH", "", { action: "approve" })} />
          </Row>
        )}
        {k.status === "approved" && <Button kind="plain" label="Pause this khata" onPress={() => act("PATCH", "", { action: "pause" })} />}
        {k.status === "paused" && <Button label="Start it again" onPress={() => act("PATCH", "", { action: "resume" })} />}
      </Card>
      {k.due > 0 && (
        <Card>
          <Row style={{ alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}><Field label="Cash received ₹" inputMode="numeric" placeholder={String(k.due)} value={cash} onChangeText={(v) => setCash(digits(v))} /></View>
            <Button label="Record" disabled={!Number(cash)} onPress={async () => { if (await act("POST", "/payments", { amount: Number(cash) })) setCash(""); }} />
          </Row>
        </Card>
      )}
      {k.status !== "none" && (
        <Card>
          <Row style={{ alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}><Field label="Change the limit ₹" inputMode="numeric" placeholder={String(k.limit)} value={limit} onChangeText={(v) => setLimit(digits(v))} /></View>
            <Button kind="plain" label="Set" disabled={limit === ""} onPress={async () => { if (await act("PATCH", "", { limit: Number(limit) })) setLimit(""); }} />
          </Row>
        </Card>
      )}
      <Heading>Book</Heading>
      <Card>
        {book.length === 0 && <T muted>Nothing on the khata yet.</T>}
        {book.map((b) => (
          <Row key={b.id} style={{ justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <T>{b.text}</T>
              <T small muted>{dateTime(b.at)}</T>
            </View>
            <T bold color={b.amount < 0 ? c.greenDark : c.ink}>{b.amount < 0 ? `− ${rupee(-b.amount)}` : rupee(b.amount)}</T>
          </Row>
        ))}
      </Card>
    </Page>
  );
}
