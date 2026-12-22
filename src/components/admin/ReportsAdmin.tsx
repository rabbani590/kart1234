"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "@/lib/backend";
import { downloadCsv } from "@/lib/csv";
import { rupee } from "@/lib/format";
import { PeopleTiles, Tile, type People } from "./PeopleTotals";
import { SalesChart, type Bar } from "./SalesChart";
import { btnGhost, Card, inputFit, PageHead } from "./ui";

type Day = { day: string; orders: number; cancelled: number; online: number; counter: number; newCustomers: number };
type Report = {
  range: { from: string; to: string; days: number };
  people: People;
  customers: { new: number; ordered: number; firstTime: number };
  sales: { total: number; online: number; counter: number; counterBills: number; orders: number; delivered: number; open: number; cancelled: number; average: number; before: { total: number; orders: number } };
  money: { platformFees: number; deliveryFees: number; tips: number; discounts: number; missingItemRefunds: number; problemRefunds: number };
  problems: { reported: number; waiting: number };
  minutesToDeliver: number | null;
  byDay: Day[];
  byStore: { id: string; name: string; local: boolean; orders: number; cancelled: number; sales: number; platformFees: number }[];
  byArea: { id: string; name: string; orders: number; sales: number }[];
  byPayment: { payment: string; count: number; amount: number }[];
  byRider: { id: string; name: string; deliveries: number }[];
  cancelReasons: { reason: string; by: string; count: number }[];
  products: { name: string; unit: string; qty: number; amount: number }[];
};
type Cell = string | number;

const DAY = 86400_000;
const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const today = () => isoDay(Date.now() + 5.5 * 3600_000); // India time, like the server
const minus = (day: string, n: number) => isoDay(Date.parse(day) - n * DAY);
const short = (day: string) => new Date(day).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const long = (day: string) => new Date(day).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const PRESETS: [string, () => { from: string; to: string }][] = [
  ["Today", () => ({ from: today(), to: today() })],
  ["7 days", () => ({ from: minus(today(), 6), to: today() })],
  ["30 days", () => ({ from: minus(today(), 29), to: today() })],
  ["This month", () => ({ from: `${today().slice(0, 7)}-01`, to: today() })],
  ["90 days", () => ({ from: minus(today(), 89), to: today() })],
];

/** Days as they are up to a month, then weeks, then months. */
function toBars(days: Day[]): { every: string; bars: Bar[] } {
  const every = days.length <= 31 ? "day" : days.length <= 120 ? "week" : "month";
  const parts: Day[][] = [];
  days.forEach((d, i) => {
    const fresh = every === "day" || !parts.length || (every === "week" ? i % 7 === 0 : d.day.endsWith("-01"));
    if (fresh) parts.push([d]);
    else parts.at(-1)!.push(d);
  });
  return {
    every,
    bars: parts.map((p) => ({
      label: every === "month" ? new Date(p[0].day).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" }) : short(p[0].day),
      full: p.length > 1 ? `${short(p[0].day)} to ${long(p.at(-1)!.day)}` : long(p[0].day),
      total: p.reduce((n, d) => n + d.online + d.counter, 0),
      orders: p.reduce((n, d) => n + d.orders, 0),
      bills: p.reduce((n, d) => n + d.counter, 0),
    })),
  };
}

function compare(now: number, before: number, days: number) {
  const span = days === 1 ? "the day before" : `the ${days} days before`;
  if (!before) return `Nothing sold ${days === 1 ? "the day before" : `in the ${days} days before`}`;
  const pct = Math.round(((now - before) / before) * 100);
  return pct === 0 ? `Same as ${span}` : `${pct > 0 ? "▲" : "▼"} ${Math.abs(pct)}% against ${span}`;
}

const MONEY: [keyof Report["money"], string][] = [
  ["platformFees", "Platform fees"],
  ["deliveryFees", "Delivery and extra fees"],
  ["tips", "Tips for riders"],
  ["discounts", "Discounts given"],
  ["missingItemRefunds", "Refunds for missing items"],
  ["problemRefunds", "Refunds for reported problems"],
];

/** Every table of the page, also used for the download. */
function tablesOf(r: Report): { title: string; head: string[]; rows: Cell[][]; money: number[]; empty: string }[] {
  return [
    { title: "By store and shop", head: ["Store", "Orders", "Cancelled", "Sales", "Platform fees"], money: [3, 4], empty: "No orders.", rows: r.byStore.map((s) => [s.local ? `${s.name} (local shop)` : s.name, s.orders, s.cancelled, s.sales, s.platformFees]) },
    { title: "By town", head: ["Town", "Orders", "Sales"], money: [2], empty: "No orders.", rows: r.byArea.map((a) => [a.name, a.orders, a.sales]) },
    { title: "By payment", head: ["Payment", "Bills", "Amount"], money: [2], empty: "No sales.", rows: r.byPayment.map((p) => [p.payment, p.count, p.amount]) },
    { title: "Fees, discounts and refunds", head: ["What", "Amount"], money: [1], empty: "", rows: MONEY.map(([k, name]) => [name, r.money[k]]) },
    { title: "Why orders were cancelled", head: ["Reason", "Cancelled by", "Orders"], money: [], empty: "No cancelled orders.", rows: r.cancelReasons.map((c) => [c.reason, c.by === "customer" ? "Customer" : "Store", c.count]) },
    { title: "Deliveries by rider", head: ["Rider", "Delivered"], money: [], empty: "No deliveries by riders.", rows: r.byRider.map((x) => [x.name, x.deliveries]) },
    { title: "Products sold", head: ["Product", "Pack", "Sold", "Amount"], money: [3], empty: "Nothing sold.", rows: r.products.map((p) => [p.name, p.unit, p.qty, p.amount]) },
  ];
}
const dayRows = (r: Report): Cell[][] => r.byDay.map((d) => [d.day, d.orders, d.cancelled, d.online, d.counter, d.online + d.counter, d.newCustomers]);
const DAY_HEAD = ["Day", "Orders", "Cancelled", "Online sales", "Counter sales", "Total", "New customers"];

function save(r: Report) {
  const s = r.sales;
  downloadCsv(`pakkinti-basket-report-${r.range.from}-to-${r.range.to}.csv`, [
    ["Pakkinti Basket report", r.range.from, r.range.to],
    [],
    ["Customers now", r.people.customers],
    ["Local shops now", r.people.shops.total],
    ["Pakkinti Basket stores now", r.people.branches],
    ["Riders now", r.people.riders.total],
    ["New customers", r.customers.new],
    ["Customers who ordered", r.customers.ordered],
    ["Ordered for the first time", r.customers.firstTime],
    ["Total sales", s.total],
    ["Online sales", s.online],
    ["Counter sales", s.counter],
    ["Orders", s.orders],
    ["Delivered", s.delivered],
    ["Cancelled", s.cancelled],
    ["Average order", s.average],
    [],
    ["By day"],
    DAY_HEAD,
    ...dayRows(r),
    ...tablesOf(r).flatMap((t) => [[], [t.title], t.head, ...t.rows]),
  ]);
}

export function ReportsAdmin() {
  const [range, setRange] = useState(PRESETS[1][1]);
  const [data, setData] = useState<{ key: string; r: Report } | null>(null);
  const [error, setError] = useState<{ key: string; text: string } | null>(null);
  const key = `from=${range.from}&to=${range.to}`;
  useEffect(() => {
    let stop = false;
    void apiFetch<Report>(`/api/admin/reports/range?${key}`).then((r) => {
      if (stop) return;
      if (r.ok) {
        setData({ key, r: r.data });
        setError(null);
      } else setError({ key, text: r.error });
    });
    return () => {
      stop = true;
    };
  }, [key]);
  const r = data?.r;
  const failed = error?.key === key ? error.text : "";
  const waiting = !!r && data.key !== key && !failed;

  return (
    <>
      <PageHead
        title="Reports"
        sub="Customers, shops, riders and sales, worked out from the real orders."
        action={r && !waiting && !failed && <button type="button" className={btnGhost} onClick={() => save(r)}>Download for Excel</button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {PRESETS.map(([name, make]) => {
          const p = make();
          const on = p.from === range.from && p.to === range.to;
          return (
            <button key={name} type="button" aria-pressed={on} onClick={() => setRange(p)} className={`h-10 rounded-lg border px-3 text-sm font-bold ${on ? "border-kart-green bg-kart-mint text-kart-green-deep" : "border-kart-line bg-white hover:bg-kart-offwhite"}`}>
              {name}
            </button>
          );
        })}
        <span className="flex items-center gap-2 text-sm text-kart-muted">
          <input type="date" aria-label="From" className={inputFit} value={range.from} max={range.to} onChange={(e) => e.target.value && setRange((x) => ({ from: e.target.value, to: x.to < e.target.value ? e.target.value : x.to }))} />
          to
          <input type="date" aria-label="To" className={inputFit} value={range.to} max={today()} onChange={(e) => e.target.value && setRange((x) => ({ to: e.target.value, from: x.from > e.target.value ? e.target.value : x.from }))} />
        </span>
      </div>
      {failed && <p role="alert" className="mb-4 text-sm font-semibold text-red-700">{failed}</p>}
      {!r && !failed && <p className="p-10 text-center text-kart-muted">Loading…</p>}
      {r && <div className={waiting || failed ? "opacity-50" : ""} aria-busy={waiting}><ReportView r={r} /></div>}
    </>
  );
}

function ReportView({ r }: { r: Report }) {
  const s = r.sales;
  const { every, bars } = toBars(r.byDay);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <Section title="Right now"><PeopleTiles people={r.people} /></Section>
      <Section title={r.range.days === 1 ? long(r.range.from) : `${long(r.range.from)} to ${long(r.range.to)}`}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile label="Sales" value={rupee(s.total)} note={compare(s.total, s.before.total, r.range.days)} />
          <Tile label="Orders" value={String(s.orders)} note={`${s.delivered} delivered · ${s.open} open · ${s.cancelled} cancelled`} />
          <Tile label="Average order" value={rupee(s.average)} note={s.counterBills ? `Counter: ${s.counterBills} bills, ${rupee(s.counter)}` : "Online orders"} />
          <Tile label="Time to deliver" value={r.minutesToDeliver === null ? "–" : `${r.minutesToDeliver} min`} note={r.minutesToDeliver === null ? "No deliveries timed yet" : "Average, from order to door"} />
          <Tile label="New customers" value={String(r.customers.new)} note="Logged in for the first time" />
          <Tile label="Customers who ordered" value={String(r.customers.ordered)} note={`${r.customers.firstTime} for the first time`} />
          <Tile label="Platform fees" value={rupee(r.money.platformFees)} note="Your earnings from orders" />
          <Tile label="Problems reported" value={String(r.problems.reported)} note={r.problems.waiting ? `${r.problems.waiting} waiting for an answer` : "None waiting"} href="/admin/orders" />
        </div>
      </Section>
      {r.range.days > 1 && (
        <Card title={`Sales by ${every}`}>
          {s.total ? <SalesChart bars={bars} /> : <p className="py-6 text-center text-sm text-kart-muted">Nothing sold in these days.</p>}
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer font-bold text-kart-green">Show every day as a table</summary>
            <Table head={DAY_HEAD} money={[3, 4, 5]} rows={dayRows(r).map(([day, ...rest]) => [short(String(day)), ...rest]).reverse()} />
          </details>
        </Card>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        {tablesOf(r).map((t) => (
          <Card key={t.title} title={t.title} className={["By store and shop", "Deliveries by rider", "Products sold"].includes(t.title) ? "lg:col-span-2" : ""}>
            {t.rows.length ? <Rows {...t} /> : <p className="text-sm text-kart-muted">{t.empty}</p>}
          </Card>
        ))}
      </div>
      <p className="text-xs text-kart-muted">
        Days are in India time. Cancelled orders are left out of sales. For one day&apos;s bills to print, use the <Link href="/admin/report" className="font-bold text-kart-green">Sales report</Link>.
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

/** The first 10 rows, with a button for the rest. */
function Rows({ head, rows, money }: { head: string[]; rows: Cell[][]; money: number[] }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <Table head={head} rows={all ? rows : rows.slice(0, 10)} money={money} />
      {rows.length > 10 && <button type="button" className="mt-2 text-sm font-bold text-kart-green" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
    </>
  );
}

function Table({ head, rows, money }: { head: string[]; rows: Cell[][]; money: number[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-kart-muted">
          <tr className="border-b border-kart-line">
            {head.map((h, i) => <th key={h} className={`py-1.5 pr-3 font-semibold last:pr-0 ${typeof rows[0]?.[i] === "number" ? "text-right" : "text-left"}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, n) => (
            <tr key={n} className="border-b border-kart-line last:border-0">
              {row.map((c, i) => (
                <td key={i} className={`py-1.5 pr-3 last:pr-0 ${i === 0 ? "min-w-28" : ""} ${typeof c === "number" ? "text-right tabular-nums" : ""}`}>{typeof c === "number" ? (money.includes(i) ? rupee(c) : c.toLocaleString("en-IN")) : c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
