import { ago, plural, rupee } from "../format";
import { useNav } from "../nav";
import { useSession } from "../session";
import { Button, Card, Empty, ErrorText, Loading, Page, Row, T, useAction } from "../ui";
import { useLoad } from "../usePoll";
import { PrivatePhotos } from "../PrivatePhotos";
import { OrderPage } from "./Orders";
import type { Refund } from "./types";

export function Refunds({ onChange }: { onChange?: () => Promise<void> }) {
  const { data, error, reload } = useLoad<{ requests: Refund[] }>("/api/owner/refunds", 60_000);
  const changed = async () => void (await Promise.all([reload(), onChange?.()]));
  return (
    <Page title="Refund requests" back onRefresh={reload}>
      <T small muted>Customers get no refund until you approve it here.</T>
      <ErrorText text={error} />
      {!data && !error && <Loading />}
      {data?.requests.length === 0 && <Empty icon="✅" text="Nothing to answer." />}
      {data?.requests.map((r) => <RefundCard key={r.issue.id} r={r} onChange={changed} />)}
    </Page>
  );
}

function RefundCard({ r, onChange }: { r: Refund; onChange: () => Promise<void> }) {
  const nav = useNav();
  const { call } = useSession();
  const { error, run } = useAction();
  const answer = async (action: string) => {
    await run(() => call("POST", `/api/owner/orders/${r.orderId}/issues/${r.issue.id}`, { action }));
    await onChange();
  };
  return (
    <Card>
      <T bold size={17}>{r.item}: {r.issue.kind}</T>
      <T>{plural(r.issue.qty, "unit")} · {rupee(r.issue.refund)} · {ago(r.issue.at)}</T>
      {r.issue.note && <T muted>“{r.issue.note}”</T>}
      <PrivatePhotos paths={(r.issue.photos ?? []).map((id) => `/api/owner/orders/${r.orderId}/photos/${id}`)} />
      <ErrorText text={error} />
      <Row>
        <Button kind="danger" style={{ flex: 1 }} label="Decline" onPress={() => answer("decline")} />
        <Button style={{ flex: 2 }} label={`Refund ${rupee(r.issue.refund)}`} onPress={() => answer("approve")} />
      </Row>
      <Button kind="plain" label={`See order #${r.orderId}`} onPress={() => nav.open(<OrderPage id={r.orderId} onChange={onChange} />)} />
    </Card>
  );
}
