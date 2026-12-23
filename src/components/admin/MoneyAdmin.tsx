"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { Big, monthName, Problem } from "./RiderPay";
import { btnGhost, Card, inputFit, PageHead } from "./ui";

type Split = { orders: number; customers: number; shops: number; riders: number; you: number };
type Overview = {
  shops: { id: string; name: string; orders: number; due: number }[];
  riders: { id: string; name: string; due: number; cashInHand: number }[];
  month: { month: string; local: Split; own: Split; incentives: number };
  rates: { platformFee: number; freeDeliveryAbove: number; riderBase: number; riderBaseKm: number; riderPerKm: number };
};

const LINK = `${btnGhost} inline-flex shrink-0 items-center`;
const money = (n: number) => (n < 0 ? `-${rupee(-n)}` : rupee(n));

/** This month and the eleven before it, in India. */
const months = () => {
  const [y, m] = new Date(Date.now() + 5.5 * 3600_000).toISOString().split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7));
};

/** Who to pay now, and how each month's money splits between shops, riders and Pakkinti Basket. */
export function MoneyAdmin() {
  const [data, setData] = useState<Overview | null>(null);
  const [month, setMonth] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await apiFetch<Overview>(`/api/admin/money${month ? `?month=${month}` : ""}`);
    if (r.ok) setData(r.data);
    setError(r.ok ? "" : r.error);
  }, [month]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const head = <PageHead title="Money to pay" sub="What you owe shops and riders, and what stays with you. This page only keeps the record: you send the money yourself." />;
  if (!data) return <div className="max-w-4xl">{head}{error ? <Problem text={error} /> : <p className="text-kart-muted">Loading…</p>}</div>;

  const { shops, riders, month: m, rates } = data;
  const add = (list: number[]) => list.reduce((n, x) => n + x, 0);
  const total = m.local.you + m.own.you - m.incentives;
  return (
    <div className="max-w-4xl space-y-4">
      {head}
      <Problem text={error} />
      <Card>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Big k="You owe shops" v={rupee(add(shops.map((s) => Math.max(0, s.due))))} strong />
          <Big k="You owe riders" v={rupee(add(riders.map((r) => Math.max(0, r.due))))} strong />
          <Big k="Your cash with riders" v={rupee(add(riders.map((r) => r.cashInHand)))} />
          <Big k="Shops owe you" v={rupee(add(shops.map((s) => Math.max(0, -s.due))))} />
        </dl>
      </Card>

      <Card title="Shops">
        {shops.length === 0 && <p className="text-sm text-kart-muted">No local shops yet.</p>}
        <ul className="divide-y divide-kart-line">
          {shops.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                <b>{s.name}</b>
                <span className="block text-kart-muted">
                  {s.due > 0 ? <>Pay the shop <b className="text-kart-green-dark">{rupee(s.due)}</b></> : s.due < 0 ? <>Collect <b className="text-red-700">{rupee(-s.due)}</b> from the shop</> : "Nothing to pay"}
                  {` · ${s.orders} delivered ${s.orders === 1 ? "order" : "orders"}`}
                </span>
              </span>
              <Link href={`/admin/money/shop?id=${s.id}`} className={LINK} aria-label={`Open ${s.name}`}>Open</Link>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Riders">
        {riders.length === 0 && <p className="text-sm text-kart-muted">No riders yet.</p>}
        <ul className="divide-y divide-kart-line">
          {riders.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                <b>{r.name}</b> · {r.id}
                <span className="block text-kart-muted">
                  {r.due > 0 ? <>Pay the rider <b className="text-kart-green-dark">{rupee(r.due)}</b></> : "Nothing to pay"}
                  {r.cashInHand > 0 && <> · has <b className="text-red-700">{rupee(r.cashInHand)}</b> of your cash</>}
                </span>
              </span>
              <Link href={`/admin/riders/pay?id=${r.id}`} className={LINK} aria-label={`Open ${r.name}`}>Open</Link>
            </li>
          ))}
        </ul>
        {riders.some((r) => r.cashInHand > 0) && (
          <p className="mt-2 text-xs text-kart-muted">
            When a rider hands you cash, write it down on the <Link href="/admin/riders" className="font-semibold text-kart-green hover:underline">Riders page</Link>.
          </p>
        )}
      </Card>

      <Card
        title="Where the money went"
        action={
          <select className={inputFit} aria-label="Month" value={m.month} onChange={(e) => setMonth(e.target.value)}>
            {months().map((x) => <option key={x} value={x}>{monthName(x)}</option>)}
          </select>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums">
            <thead>
              <tr className="text-right text-xs text-kart-muted">
                <th className="py-1 text-left font-semibold">Delivered orders</th>
                <th className="pl-3 font-semibold">Local shops</th>
                <th className="pl-3 font-semibold">Your own store</th>
              </tr>
            </thead>
            <tbody>
              <Row k="Orders" a={String(m.local.orders)} b={String(m.own.orders)} />
              <Row k="Customers' bills, after refunds" a={rupee(m.local.customers)} b={rupee(m.own.customers)} />
              <Row k="Shops get" a={rupee(m.local.shops)} b="–" />
              <Row k="Riders get (trips and tips)" a={rupee(m.local.riders)} b={rupee(m.own.riders)} />
              <Row k="Left for you" a={money(m.local.you)} b={money(m.own.you)} strong />
            </tbody>
          </table>
        </div>
        {m.incentives > 0 && <p className="mt-2 text-sm">Rider incentives this month: <b>-{rupee(m.incentives)}</b>. Left after them: <b>{money(total)}</b>.</p>}
        <p className="mt-2 text-xs text-kart-muted">For your own store, the cost of buying the goods still has to come off.</p>
        {m.local.you < 0 && (
          <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            <b>You lost money on local shops&apos; orders this month.</b> You earn {rupee(rates.platformFee)} an order and delivery is free from {rupee(rates.freeDeliveryAbove)}, but a rider costs {rupee(rates.riderBase)} or more for each trip.
          </p>
        )}
      </Card>
    </div>
  );
}

function Row({ k, a, b, strong }: { k: string; a: string; b: string; strong?: boolean }) {
  return (
    <tr className={`border-t border-kart-line text-right ${strong ? "font-extrabold" : ""}`}>
      <td className="py-1.5 text-left">{k}</td>
      <td className="pl-3">{a}</td>
      <td className="pl-3">{b}</td>
    </tr>
  );
}
