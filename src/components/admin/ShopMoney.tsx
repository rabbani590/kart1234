"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { Big, dateTime, digits, METHOD, PaymentRow, PayToBox, Problem, type Payment, type PayTo } from "./RiderPay";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

type ShopPayment = Payment & { direction: "to_shop" | "from_shop" };
type Page = {
  shop: { id: string; name: string; phone: string; ownerName: string };
  payTo: PayTo | null;
  orders: number;
  earned: number;
  held: number;
  paid: number;
  due: number;
  recent: { id: string; at: number; bill: number; refunds: number; payment: string; share: number; held: number }[];
  payments: ShopPayment[];
};

/** One local shop: what it earned, what you still owe it, and the payments. */
export function ShopMoney() {
  const id = useSearchParams().get("id") ?? "";
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState("");
  const base = `/api/admin/money/shops/${encodeURIComponent(id)}`;
  const load = useCallback(async () => {
    const r = await apiFetch<Page>(base);
    if (r.ok) setData(r.data);
    setError(r.ok ? "" : r.error);
  }, [base]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const back = <Link href="/admin/money" className={`${btnGhost} inline-flex items-center`}>← All money</Link>;
  if (!data) return <div className="max-w-4xl"><PageHead title="Shop's money" action={back} />{error ? <Problem text={error} /> : <p className="text-kart-muted">Loading…</p>}</div>;
  return (
    <div className="max-w-4xl space-y-4">
      <PageHead title={data.shop.name} sub={`${data.shop.ownerName} · ${data.orders} delivered ${data.orders === 1 ? "order" : "orders"}`} action={back} />
      <Problem text={error} />
      <Card>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Big k="Shop earned" v={rupee(data.earned)} />
          <Big k="Cash the shop took itself" v={rupee(data.held)} />
          <Big k={data.paid < 0 ? "Shop paid you" : "You paid"} v={rupee(Math.abs(data.paid))} />
          <Big k={data.due < 0 ? "Shop owes you" : "To pay now"} v={rupee(Math.abs(data.due))} strong />
        </dl>
        <p className="mt-3 text-xs text-kart-muted">
          The shop earns the price of its items, less refunds. The platform fee and delivery charge stay with you, and you pay the rider from them. When the customer collects the order, or the shop delivers it itself, only the platform fee is yours.
        </p>
      </Card>
      <PayForm key={data.payments.length} due={data.due} payTo={data.payTo} base={base} reload={load} />
      <PayoutCard payTo={data.payTo} base={base} reload={load} />

      <Card title="Payment history">
        {data.payments.length === 0 && <p className="text-sm text-kart-muted">No payments recorded yet.</p>}
        <ul className="divide-y divide-kart-line">
          {data.payments.map((p) => <PaymentRow key={p.id} p={p} base={base} reload={load} label={p.direction === "to_shop" ? "You paid" : "Shop paid you"} />)}
        </ul>
      </Card>

      <Card title={data.orders > data.recent.length ? `Last ${data.recent.length} orders` : "Orders"}>
        {data.recent.length === 0 && <p className="text-sm text-kart-muted">No delivered orders yet.</p>}
        {data.recent.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="text-right text-xs text-kart-muted">
                  <th className="py-1 text-left font-semibold">Order</th>
                  {["Bill", "Refunds", "Shop earned", "Shop took in cash"].map((h) => <th key={h} className="pl-3 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {data.recent.map((o) => (
                  <tr key={o.id} className="border-t border-kart-line text-right">
                    <td className="py-1.5 text-left"><b>#{o.id}</b><span className="block text-xs text-kart-muted">{dateTime(o.at)} · {o.payment}</span></td>
                    <td className="pl-3">{rupee(o.bill)}</td>
                    <td className="pl-3">{rupee(o.refunds)}</td>
                    <td className="pl-3 font-bold">{rupee(o.share)}</td>
                    <td className="pl-3">{rupee(o.held)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function PayForm({ due, payTo, base, reload }: { due: number; payTo: PayTo | null; base: string; reload: () => Promise<void> }) {
  const toShop = due >= 0;
  const [f, setF] = useState({ amount: due ? String(Math.abs(due)) : "", method: "upi", note: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await apiFetch(`${base}/payments`, { body: { ...f, amount: Number(f.amount), direction: toShop ? "to_shop" : "from_shop" } });
    setError(r.ok ? "" : r.error);
    if (r.ok) await reload();
    setBusy(false);
  };
  return (
    <Card title={toShop ? "Record a payment to the shop" : "Record money from the shop"}>
      <p className="text-sm text-kart-muted">
        {toShop ? "Pay the shop first, then write it down here." : "Collect the money first, then write it down here."} This page doesn&apos;t send any money. The shop sees it in the Partner app.
      </p>
      {toShop && <PayToBox payTo={payTo} />}
      {due === 0 ? (
        <p className="mt-3 text-sm font-semibold">Nothing to pay now.</p>
      ) : (
        <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-[8rem_10rem_1fr_auto]">
          <input className={inputCls} required inputMode="numeric" placeholder="Amount ₹" aria-label="Amount in rupees" value={f.amount} onChange={(e) => setF({ ...f, amount: digits(e.target.value, 8) })} />
          <select className={inputCls} aria-label="Paid by" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>
            {Object.entries(METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input className={inputCls} maxLength={100} placeholder="Note or UPI reference (optional)" aria-label="Note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          <button type="submit" disabled={busy || !Number(f.amount)} className={btnPrimary}>Record</button>
        </form>
      )}
      <Problem text={error} />
    </Card>
  );
}

const PAY_FIELDS = [["upi", "UPI ID (name@bank)"], ["holder", "Name on the bank account"], ["account", "Account number"], ["ifsc", "IFSC"]] as const;

function PayoutCard({ payTo, base, reload }: { payTo: PayTo | null; base: string; reload: () => Promise<void> }) {
  const [f, setF] = useState<PayTo | null>(null); // null: closed
  const [error, setError] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const r = await apiFetch(`${base}/payout`, { method: "PUT", body: f });
    setError(r.ok ? "" : r.error);
    if (!r.ok) return;
    setF(null);
    await reload();
  };
  const has = !!(payTo?.upi || payTo?.account);
  return (
    <Card
      title="Where to pay this shop"
      action={!f && <button type="button" className={btnGhost} onClick={() => setF(payTo ?? {})}>{has ? "Change" : "Add"}</button>}
    >
      {!f && <p className="text-sm text-kart-muted">{has ? "The shop's owner can change this in the Partner app. Call them before you pay to a new account." : "No UPI ID or bank account yet. The shop's owner can add it in the Partner app, or you can add it here."}</p>}
      {f && (
        <form onSubmit={save} className="grid gap-2 sm:grid-cols-2">
          {PAY_FIELDS.map(([k, name]) => (
            <input key={k} className={inputCls} placeholder={name} aria-label={name} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          ))}
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary}>Save</button>
            <button type="button" className={btnGhost} onClick={() => setF(null)}>Cancel</button>
          </div>
        </form>
      )}
      <Problem text={error} />
    </Card>
  );
}
