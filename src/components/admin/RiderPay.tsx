"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import type { Pay } from "@/lib/riders-client";
import { btnGhost, btnPrimary, Card, inputCls, inputFit, PageHead } from "./ui";

type Per = "day" | "week" | "month";
type Incentive = { id: string; per: Per; trips: number; amount: number };
export type Payment = { id: string; at: number; amount: number; method: "cash" | "upi" | "bank"; note: string; cancelled: { at: number } | null };
export type PayTo = { upi?: string; holder?: string; account?: string; ifsc?: string };
type PayPage = {
  rider: { id: string; name: string; phone: string; active: boolean };
  payTo: PayTo | null;
  earned: number;
  paid: number;
  due: number;
  months: (Pay & { month: string })[];
  month: Pay & { month: string; days: (Pay & { date: string })[]; incentives: { at: number; per: Per; trips: number; amount: number }[] };
  payments: Payment[];
};

export const METHOD = { cash: "Cash", upi: "UPI", bank: "Bank transfer" };
export const digits = (s: string, max: number) => s.replace(/\D/g, "").slice(0, max);
const trips = (n: number) => `${n} ${n === 1 ? "trip" : "trips"}`;
export const monthName = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const dayName = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
export const dateTime = (ms: number) => new Date(ms).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

export function Problem({ text }: { text: string }) {
  return text ? <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{text}</p> : null;
}

// ---------- Incentives (on the Riders page) ----------

export function RiderIncentives() {
  const [list, setList] = useState<Incentive[] | null>(null);
  const [f, setF] = useState<{ per: Per; trips: string; amount: string }>({ per: "day", trips: "", amount: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await apiFetch<{ incentives: Incentive[] }>("/api/admin/rider-incentives");
    if (r.ok) setList(r.data.incentives);
    else setError(r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const send = async (path: string, init: { method: string; body?: unknown }) => {
    setBusy(true);
    const r = await apiFetch(`/api/admin/rider-incentives${path}`, init);
    setError(r.ok ? "" : r.error);
    await load();
    setBusy(false);
    return r.ok;
  };
  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (await send("", { method: "POST", body: { per: f.per, trips: Number(f.trips), amount: Number(f.amount) } })) setF({ ...f, trips: "", amount: "" });
  };

  return (
    <Card title="Incentives" className="mt-4">
      <p className="text-sm text-kart-muted">
        Extra pay when a rider finishes enough trips. It is added to their earnings by itself. If a rider passes two targets in the same day, week or month, only the higher one is paid.
      </p>
      {list?.length === 0 && <p className="mt-3 text-sm font-semibold">No incentives yet. Riders get trip pay and tips only.</p>}
      {!!list?.length && (
        <ul className="mt-3 divide-y divide-kart-line">
          {list.map((x) => (
            <li key={x.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span><b>{trips(x.trips)}</b> in a {x.per}: <b>{rupee(x.amount)}</b> extra</span>
              <button type="button" disabled={busy} className={btnGhost} aria-label={`Remove ${trips(x.trips)} in a ${x.per}`} onClick={() => void send(`/${x.id}`, { method: "DELETE" })}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <input className={`${inputFit} w-24`} required inputMode="numeric" placeholder="Trips" aria-label="Trips needed" value={f.trips} onChange={(e) => setF({ ...f, trips: digits(e.target.value, 4) })} />
        <span>trips in a</span>
        <select className={inputFit} aria-label="Counted per" value={f.per} onChange={(e) => setF({ ...f, per: e.target.value as Per })}>
          <option value="day">day</option>
          <option value="week">week (from Monday)</option>
          <option value="month">month</option>
        </select>
        <span>pays</span>
        <input className={`${inputFit} w-24`} required inputMode="numeric" placeholder="₹" aria-label="Extra pay in rupees" value={f.amount} onChange={(e) => setF({ ...f, amount: digits(e.target.value, 5) })} />
        <button type="submit" disabled={busy} className={btnPrimary}>Add</button>
      </form>
      <p className="mt-2 text-xs text-kart-muted">
        A new target also counts trips already done this day, week or month. Removing one keeps what riders have earned. If you remove it within 10 minutes, it counts as a mistake and nobody is paid.
      </p>
      <Problem text={error} />
    </Card>
  );
}

// ---------- One rider's months and payments ----------

export function RiderPay() {
  const id = useSearchParams().get("id") ?? "";
  const [data, setData] = useState<PayPage | null>(null);
  const [month, setMonth] = useState("");
  const [error, setError] = useState("");
  const base = `/api/admin/riders/${encodeURIComponent(id)}`;
  const load = useCallback(async () => {
    const r = await apiFetch<PayPage>(`${base}/pay${month ? `?month=${month}` : ""}`);
    if (r.ok) setData(r.data);
    setError(r.ok ? "" : r.error);
  }, [base, month]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const back = <Link href="/admin/riders" className={`${btnGhost} inline-flex items-center`}>← All riders</Link>;
  if (!data) return <div className="max-w-4xl"><PageHead title="Rider earnings" action={back} />{error ? <Problem text={error} /> : <p className="text-kart-muted">Loading…</p>}</div>;
  const m = data.month;
  const choices = [...new Set([m.month, ...data.months.map((x) => x.month)])].sort().reverse();
  return (
    <div className="max-w-4xl space-y-4">
      <PageHead title={`${data.rider.name} · ${data.rider.id}`} sub="Earnings and payments" action={back} />
      <Problem text={error} />
      <Card>
        <dl className="grid grid-cols-3 gap-3">
          <Big k="Earned so far" v={rupee(data.earned)} />
          <Big k="Paid" v={rupee(data.paid)} />
          <Big k={data.due < 0 ? "Paid extra" : "To pay now"} v={rupee(Math.abs(data.due))} strong />
        </dl>
      </Card>
      <PayForm key={data.payments.length} due={data.due} payTo={data.payTo} base={base} reload={load} />

      <Card
        title="Monthly earnings"
        action={
          <select className={inputFit} aria-label="Month" value={m.month} onChange={(e) => setMonth(e.target.value)}>
            {choices.map((x) => <option key={x} value={x}>{monthName(x)}</option>)}
          </select>
        }
      >
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Big k={trips(m.deliveries)} v={`${m.km} km`} />
          <Big k="Trip pay" v={rupee(m.pay)} />
          <Big k="Tips" v={rupee(m.tips)} />
          <Big k="Incentives" v={rupee(m.bonus)} />
          <Big k="Total" v={rupee(m.total)} strong />
        </dl>
        {m.days.length === 0 && <p className="mt-3 text-sm text-kart-muted">No deliveries in this month.</p>}
        {m.days.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="text-right text-xs text-kart-muted">
                  <th className="py-1 text-left font-semibold">Day</th>
                  {["Trips", "Trip pay", "Tips", "Incentives", "Total"].map((h) => <th key={h} className="py-1 pl-3 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {m.days.map((x) => (
                  <tr key={x.date} className="border-t border-kart-line text-right">
                    <td className="py-1.5 text-left whitespace-nowrap">{dayName(x.date)}</td>
                    <td className="pl-3">{x.deliveries}</td>
                    <td className="pl-3">{rupee(x.pay)}</td>
                    <td className="pl-3">{rupee(x.tips)}</td>
                    <td className="pl-3">{rupee(x.bonus)}</td>
                    <td className="pl-3 font-bold">{rupee(x.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {m.incentives.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {m.incentives.map((x) => <li key={`${x.at}${x.per}${x.trips}`}>🎯 {trips(x.trips)} in a {x.per}: {rupee(x.amount)} on {dateTime(x.at)}</li>)}
          </ul>
        )}
      </Card>

      <Card title="Payment history">
        {data.payments.length === 0 && <p className="text-sm text-kart-muted">No payments recorded yet.</p>}
        <ul className="divide-y divide-kart-line">
          {data.payments.map((p) => <PaymentRow key={p.id} p={p} base={base} reload={load} />)}
        </ul>
      </Card>
    </div>
  );
}

/** UPI and bank details, easy to copy. Nothing when there are none. */
export function PayToBox({ payTo }: { payTo: PayTo | null }) {
  if (!payTo?.upi && !payTo?.account) return null;
  const rows = [["UPI", payTo.upi], ["Account name", payTo.holder], ["Account number", payTo.account], ["IFSC", payTo.ifsc]] as const;
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-kart-mint p-3 text-sm">
      {rows.map(([k, v]) => v && <Fragment key={k}><dt className="text-kart-muted">{k}</dt><dd className="font-bold break-all select-all">{v}</dd></Fragment>)}
    </dl>
  );
}

function PayForm({ due, payTo, base, reload }: { due: number; payTo: PayTo | null; base: string; reload: () => Promise<void> }) {
  const [f, setF] = useState({ amount: due > 0 ? String(due) : "", method: "cash", note: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await apiFetch(`${base}/payments`, { body: { ...f, amount: Number(f.amount) } });
    setError(r.ok ? "" : r.error);
    if (r.ok) await reload();
    setBusy(false);
  };
  return (
    <Card title="Record a payment">
      <p className="text-sm text-kart-muted">Pay the rider first, then write it down here. This page doesn&apos;t send any money. The rider sees the payment in the app.</p>
      <PayToBox payTo={payTo} />
      {due <= 0 ? (
        <p className="mt-3 text-sm font-semibold">Nothing to pay now.</p>
      ) : (
        <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-[8rem_10rem_1fr_auto]">
          <input className={inputCls} required inputMode="numeric" placeholder="Amount ₹" aria-label="Amount paid in rupees" value={f.amount} onChange={(e) => setF({ ...f, amount: digits(e.target.value, 7) })} />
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

export function PaymentRow({ p, base, reload, label }: { p: Payment; base: string; reload: () => Promise<void>; label?: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const cancel = async () => {
    const r = await apiFetch(`${base}/payments/${p.id}`, { method: "DELETE" });
    setError(r.ok ? "" : r.error);
    if (r.ok) await reload();
    setAsking(false);
  };
  return (
    <li className="py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={p.cancelled ? "text-kart-muted line-through" : ""}>
          {label && `${label} `}<b className="tabular-nums">{rupee(p.amount)}</b> · {METHOD[p.method]} · {dateTime(p.at)}
          {p.note && <span className="block text-kart-muted">{p.note}</span>}
        </div>
        {p.cancelled ? (
          <span className="text-xs font-bold text-red-700">Cancelled</span>
        ) : asking ? (
          <span className="flex gap-2">
            <button type="button" className={`${btnGhost} text-red-700`} onClick={() => void cancel()}>Yes, cancel it</button>
            <button type="button" className={btnGhost} onClick={() => setAsking(false)}>No</button>
          </span>
        ) : (
          <button type="button" className={btnGhost} onClick={() => setAsking(true)}>Recorded by mistake</button>
        )}
      </div>
      <Problem text={error} />
    </li>
  );
}

export function Big({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-xs text-kart-muted">{k}</dt>
      <dd className={`text-lg font-extrabold tabular-nums ${strong ? "text-kart-green" : ""}`}>{v}</dd>
    </div>
  );
}
