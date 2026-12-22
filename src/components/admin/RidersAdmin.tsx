"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { useRiders, type StoreRider } from "@/lib/riders-client";
import { RiderIncentives } from "./RiderPay";
import { useStores } from "./StoresAdmin";
import { btnGhost, btnPrimary, Card, inputCls, inputFit, PageHead } from "./ui";

type ShopChoice = { id: string; name: string };

const digits = (s: string, max: number) => s.replace(/\D/g, "").slice(0, max);

// Delivery riders: add, change PIN, block, take in cash, and see their pay.
export function RidersAdmin() {
  const { riders, error, load } = useRiders();
  const [added, setAdded] = useState("");
  const { data: stores } = useStores();
  const shops: ShopChoice[] = stores ? [stores.mainStore, ...stores.stores.filter((s) => s.active)] : [];

  return (
    <div className="max-w-4xl">
      <PageHead title="Riders" sub="Riders log in to the Pakkinti Basket Partner app with the rider ID and PIN you give them here." />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      <AddRider
        shops={shops}
        onAdded={(r, pin) => {
          setAdded(`${r.name} can log in now. Rider ID: ${r.id}, PIN: ${pin}. Write the PIN down, it isn't shown again.`);
          void load();
        }}
      />
      {added && <p role="status" className="mt-4 rounded-xl bg-kart-mint p-3 text-sm font-semibold text-kart-green-deep">{added}</p>}
      <RiderIncentives />
      <div className="mt-4 space-y-4">
        {riders === null && !error && <p className="text-kart-muted">Loading…</p>}
        {riders?.map((r) => <RiderCard key={r.id} r={r} reload={load} shops={shops} />)}
      </div>
    </div>
  );
}

function AddRider({ onAdded, shops }: { onAdded: (r: StoreRider, pin: string) => void; shops: ShopChoice[] }) {
  const blank = { name: "", phone: "", vehicle: "", pin: "", storeId: "main" };
  const [f, setF] = useState(blank);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await apiFetch<{ rider: StoreRider }>("/api/admin/riders", { body: f });
    if (!r.ok) return setError(r.error);
    setError("");
    setF(blank);
    onAdded(r.data.rider, f.pin);
  };
  return (
    <Card title="Add a rider">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <input className={inputCls} required placeholder="Name" aria-label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className={inputCls} required inputMode="numeric" placeholder="Phone (10 digits)" aria-label="Phone" value={f.phone} onChange={(e) => setF({ ...f, phone: digits(e.target.value, 10) })} />
        <input className={inputCls} placeholder="Bike number (AP 16 AB 1234)" aria-label="Bike number" value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })} />
        <input className={inputCls} required inputMode="numeric" placeholder="PIN (4 to 6 digits)" aria-label="PIN" value={f.pin} onChange={(e) => setF({ ...f, pin: digits(e.target.value, 6) })} />
        {shops.length > 1 && (
          <select className={`${inputCls} sm:col-span-2`} aria-label="Delivers for" value={f.storeId} onChange={(e) => setF({ ...f, storeId: e.target.value })}>
            {shops.map((s) => (
              <option key={s.id} value={s.id}>Delivers for {s.name}</option>
            ))}
          </select>
        )}
        <button type="submit" className={`${btnPrimary} sm:col-span-2 sm:justify-self-start`}>Add rider</button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    </Card>
  );
}

function RiderCard({ r, reload, shops }: { r: StoreRider; reload: () => Promise<void>; shops: ShopChoice[] }) {
  const [pin, setPin] = useState("");
  const [cash, setCash] = useState("");
  const [msg, setMsg] = useState("");
  const send = async (path: string, method: string, body: unknown, done: string) => {
    const res = await apiFetch(`/api/admin/riders/${r.id}${path}`, { method, body });
    setMsg(res.ok ? done : res.error);
    await reload();
    return res.ok;
  };
  return (
    <Card
      title={`${r.name} · ${r.id}`}
      action={
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${!r.active ? "bg-red-50 text-red-700" : r.online ? "bg-kart-green text-white" : "bg-kart-offwhite text-kart-muted"}`}>
          {!r.active ? "Blocked" : r.online ? "Online" : "Offline"}
        </span>
      }
    >
      <p className="text-sm text-kart-muted">
        <a href={`tel:+91${r.phone}`} className="font-semibold text-kart-green hover:underline">{r.phone}</a>
        {r.vehicle && ` · ${r.vehicle}`}
        {r.demo && " · demo login"}
        {r.openOrders.length > 0 && ` · carrying ${r.openOrders.map((id) => `#${id}`).join(", ")}`}
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <Fact k="Trips today" v={String(r.today.deliveries)} />
        <Fact k="Pay today" v={rupee(r.today.total)} />
        <Fact k={`Last 7 days (${r.week.deliveries} trips)`} v={rupee(r.week.total)} />
        <Fact k={`This month (${r.month.deliveries} trips)`} v={rupee(r.month.total)} />
        <Fact k="Store cash in hand" v={rupee(r.cashInHand)} />
        <Fact k="Pay to give the rider" v={rupee(r.due)} />
      </dl>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link href={`/admin/riders/pay?id=${r.id}`} className={`${btnPrimary} inline-flex items-center`}>Earnings and payments</Link>
        {r.cashInHand > 0 && (
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (Number(cash) > 0 && (await send("/deposits", "POST", { amount: Number(cash) }, `${rupee(Number(cash))} received.`))) setCash("");
            }}
          >
            <input className={inputCls} inputMode="numeric" placeholder="Cash received ₹" aria-label={`Cash received from ${r.name}`} value={cash} onChange={(e) => setCash(digits(e.target.value, 7))} />
            <button type="submit" className={btnPrimary}>Record</button>
          </form>
        )}
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (pin && (await send("", "PATCH", { pin }, "New PIN saved. The rider must log in again."))) setPin("");
          }}
        >
          <input className={inputCls} inputMode="numeric" placeholder="New PIN" aria-label={`New PIN for ${r.name}`} value={pin} onChange={(e) => setPin(digits(e.target.value, 6))} />
          <button type="submit" className={btnGhost}>Change</button>
        </form>
        {shops.length > 1 && (
          <select
            className={inputFit}
            aria-label={`Store ${r.name} delivers for`}
            value={r.storeId ?? "main"}
            onChange={(e) => void send("", "PATCH", { storeId: e.target.value }, "Saved. The rider now gets that store's orders.")}
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        )}
        <button type="button" className={btnGhost} onClick={() => void send("", "PATCH", { active: !r.active }, r.active ? "Rider blocked and logged out." : "Rider can log in again.")}>
          {r.active ? "Block" : "Unblock"}
        </button>
      </div>
      {msg && <p role="status" className="mt-3 text-sm font-semibold">{msg}</p>}
    </Card>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-kart-muted">{k}</dt>
      <dd className="font-extrabold tabular-nums">{v}</dd>
    </div>
  );
}
