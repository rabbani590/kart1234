import { useState } from "react";
import { dayName, plural, rupee } from "../format";
import { c } from "../theme";
import { Card, Chips, ErrorText, Heading, Line, Loading, Page, Stat, Stats } from "../ui";
import { useLoad } from "../usePoll";
import type { Sales } from "./types";

const PAYMENT: Record<string, string> = { cod: "Cash on delivery", online: "Paid online", upi: "UPI", card: "Card", netbanking: "Net banking", wallet: "Other wallets", kart_wallet: "Pakkinti wallet", khata: "Khata", other: "Other" };

export function SalesReport() {
  const [days, setDays] = useState("7");
  const { data: s, error, reload } = useLoad<Sales>(`/api/owner/sales?days=${days}`);
  return (
    <Page title="Sales" back onRefresh={reload} top={<Chips value={days} onChange={setDays} options={[{ key: "1", label: "Today" }, { key: "7", label: "7 days" }, { key: "30", label: "30 days" }]} />}>
      <ErrorText text={error} />
      {!s && !error && <Loading />}
      {s && (
        <>
          <Card>
            <Stats>
              <Stat k="Sales" v={rupee(s.sales)} color={c.greenDark} />
              <Stat k="After refunds" v={rupee(s.net)} />
              <Stat k="Orders" v={String(s.orders)} />
              <Stat k="Average order" v={rupee(s.averageOrder)} />
              <Stat k="Cancelled" v={String(s.cancelled)} />
              <Stat k="Cash still to collect" v={rupee(s.cashToCollect)} />
            </Stats>
          </Card>
          {s.byDay.length > 1 && (
            <>
              <Heading>Day by day</Heading>
              <Card>{[...s.byDay].reverse().map((d) => <Line key={d.date} k={`${dayName(d.date)} · ${plural(d.orders, "order")}`} v={rupee(d.sales)} />)}</Card>
            </>
          )}
          {s.byPayment.length > 0 && (
            <>
              <Heading>How customers paid</Heading>
              <Card>{s.byPayment.map((p) => <Line key={p.kind} k={`${PAYMENT[p.kind] ?? p.kind} · ${plural(p.orders, "order")}`} v={rupee(p.sales)} />)}</Card>
            </>
          )}
          {s.topProducts.length > 0 && (
            <>
              <Heading>Sold most</Heading>
              <Card>{s.topProducts.slice(0, 10).map((p) => <Line key={p.productId} k={`${p.name} · ${p.unit} × ${p.qty}`} v={rupee(p.sales)} />)}</Card>
            </>
          )}
        </>
      )}
    </Page>
  );
}
