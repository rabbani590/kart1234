"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

type Price = { on: boolean; percent: number; maxDiscount: number; minOrder: number };
type Gym = { id: string; name: string; code: string; active: boolean; members: number; orders: number; given: number };
type Data = { price: Price; gyms: Gym[] };
type Run = (url: string, method: string, body?: unknown) => Promise<string>; // the error, or ""

const digits = (s: string) => s.replace(/\D/g, "");
const label = "block text-sm font-semibold";

/** Gyms whose members get a group price. Off until the store picks the amount. */
export function GymsAdmin() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const run: Run = async (url, method, body) => {
    const r = await apiFetch<Data>(url, { method, body });
    if (r.ok) setData(r.data);
    return r.ok ? "" : r.error;
  };
  useEffect(() => {
    void apiFetch<Data>("/api/admin/gyms").then((r) => (r.ok ? setData(r.data) : setError(r.error)));
  }, []);
  return (
    <div className="max-w-4xl">
      <PageHead title="Gym partners" sub="Give a local gym a code. Members type it once in Gym food, and get the group price on your own products. Not for orders from local shops, and not together with a coupon." />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {data ? (
        <div className="grid gap-4">
          <PriceForm price={data.price} run={run} />
          <AddGym run={run} />
          {data.gyms.length > 0 && (
            <ul className="grid gap-3">
              {data.gyms.map((g) => <GymCard key={g.id} g={g} run={run} />)}
            </ul>
          )}
        </div>
      ) : (
        !error && <p className="p-10 text-center text-kart-muted">Loading…</p>
      )}
    </div>
  );
}

function PriceForm({ price, run }: { price: Price; run: Run }) {
  const text = (n: number) => (n ? String(n) : "");
  const [f, setF] = useState({ percent: text(price.percent), maxDiscount: text(price.maxDiscount), minOrder: text(price.minOrder) });
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (on: boolean) => {
    setBusy(true);
    const bad = await run("/api/admin/gyms", "PATCH", { on, percent: Number(f.percent), maxDiscount: Number(f.maxDiscount), minOrder: Number(f.minOrder) });
    setBusy(false);
    setNote({ bad: !!bad, text: bad || (on ? "Saved. The group price is on." : "Saved. The group price is off.") });
  };
  const box = (key: keyof typeof f, title: string, hint = "") => (
    <label className={label}>
      {title}
      <input inputMode="numeric" value={f[key]} placeholder={hint} onChange={(e) => setF({ ...f, [key]: digits(e.target.value) })} className={`${inputCls} mt-1`} />
    </label>
  );
  return (
    <Card title={`Group price: ${price.on ? "on" : "off"}`}>
      <p className="mb-3 text-sm text-kart-muted">You pay for this discount. The same price goes to the members of every gym below.</p>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void save(price.on); }}>
        <div className="grid gap-3 sm:grid-cols-3">
          {box("percent", "Percent off (up to 50)")}
          {box("maxDiscount", "Most it can take off one order (₹)")}
          {box("minOrder", "Smallest order (₹)", "Any order")}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="submit" disabled={busy} className={btnPrimary}>Save</button>
          <button type="button" disabled={busy} onClick={() => void save(!price.on)} className={btnGhost}>{price.on ? "Turn off" : "Save and turn on"}</button>
          {note && <span role={note.bad ? "alert" : "status"} className={`text-sm font-semibold ${note.bad ? "text-red-700" : "text-kart-green-dark"}`}>{note.text}</span>}
        </div>
      </form>
    </Card>
  );
}

function AddGym({ run }: { run: Run }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const bad = await run("/api/admin/gyms", "POST", { name, code });
    setBusy(false);
    setError(bad);
    if (!bad) {
      setName("");
      setCode("");
    }
  };
  return (
    <Card title="Add a gym">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className={label}>
          Gym&apos;s name
          <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className={`${inputCls} mt-1`} />
        </label>
        <label className={label}>
          Code members type (can&apos;t be changed later)
          <input required minLength={4} maxLength={15} value={code} placeholder="For example FITGYM" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} className={`${inputCls} mt-1`} />
        </label>
        <button type="submit" disabled={busy} className={btnPrimary}>Add gym</button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    </Card>
  );
}

function GymCard({ g, run }: { g: Gym; run: Run }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const call = async (method: string, body?: unknown) => {
    setBusy(true);
    setError(await run(`/api/admin/gyms/${g.id}`, method, body));
    setBusy(false);
  };
  return (
    <li>
      <Card className={g.active ? "" : "opacity-80"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            <b className="text-lg">{g.name}</b> <span className="ml-1 rounded-md bg-kart-offwhite px-2 py-0.5 font-bold tracking-wide">{g.code}</span>
            <span className="block text-sm text-kart-muted">
              {g.members} {g.members === 1 ? "member" : "members"} · {g.orders} {g.orders === 1 ? "order" : "orders"} · {rupee(g.given)} given{g.active ? "" : " · stopped"}
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {ask ? (
              <>
                <span className="text-sm font-semibold">Remove {g.name}? Its members lose the group price.</span>
                <button type="button" disabled={busy} onClick={() => void call("DELETE")} className="h-10 rounded-lg bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50">Yes, remove</button>
                <button type="button" onClick={() => setAsk(false)} className={btnGhost}>No</button>
              </>
            ) : (
              <>
                <button type="button" disabled={busy} onClick={() => void call("PATCH", { active: !g.active })} className={btnGhost}>{g.active ? "Stop" : "Start again"}</button>
                <button type="button" onClick={() => setAsk(true)} className={`${btnGhost} text-red-700`}>Remove</button>
              </>
            )}
          </div>
        </div>
        {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      </Card>
    </li>
  );
}
