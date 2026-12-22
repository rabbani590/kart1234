"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { useStores } from "./StoresAdmin";
import { btnGhost, btnPrimary, Card, inputCls, inputFit, PageHead } from "./ui";

type Packer = { id: string; name: string; storeId: string; active: boolean; createdAt: number };
type ShopChoice = { id: string; name: string };

const digits = (s: string) => s.replace(/\D/g, "").slice(0, 6);

function usePackers() {
  const [packers, setPackers] = useState<Packer[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await apiFetch<{ packers: Packer[] }>("/api/admin/packers");
    if (r.ok) setPackers(r.data.packers);
    setError(r.ok ? "" : r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);
  return { packers, error, load };
}

// Packers: the admin adds them with a PIN and the store they work in, changes the PIN, moves or blocks them.
export function PackersAdmin() {
  const { packers, error, load } = usePackers();
  const { data: stores } = useStores();
  const shops: ShopChoice[] = stores ? [stores.mainStore, ...stores.stores.filter((s) => s.active)] : [{ id: "main", name: "Main store" }];
  const [added, setAdded] = useState("");

  return (
    <div className="max-w-4xl">
      <PageHead title="Packers" sub="Packers log in to the packer screen (/packer) with the staff ID and PIN you give them here. They see only their own store's orders." />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      <AddPacker
        shops={shops}
        onAdded={(p, pin) => {
          setAdded(`${p.name} can log in now. Staff ID: ${p.id}, PIN: ${pin}. Write the PIN down, it isn't shown again.`);
          void load();
        }}
      />
      {added && <p role="status" className="mt-4 rounded-xl bg-kart-mint p-3 text-sm font-semibold text-kart-green-deep">{added}</p>}
      <div className="mt-4 space-y-4">
        {packers === null && !error && <p className="text-kart-muted">Loading…</p>}
        {packers?.length === 0 && <p className="text-kart-muted">No packers yet. Add the first one above.</p>}
        {packers?.map((p) => <PackerCard key={p.id} p={p} shops={shops} reload={load} />)}
      </div>
    </div>
  );
}

function AddPacker({ shops, onAdded }: { shops: ShopChoice[]; onAdded: (p: Packer, pin: string) => void }) {
  const blank = { name: "", pin: "", storeId: "main" };
  const [f, setF] = useState(blank);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await apiFetch<{ packer: Packer }>("/api/admin/packers", { body: f });
    if (!r.ok) return setError(r.error);
    setError("");
    setF(blank);
    onAdded(r.data.packer, f.pin);
  };
  return (
    <Card title="Add a packer">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
        <input className={inputCls} required placeholder="Name" aria-label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className={inputCls} required inputMode="numeric" placeholder="PIN (4 to 6 digits)" aria-label="PIN" value={f.pin} onChange={(e) => setF({ ...f, pin: digits(e.target.value) })} />
        <select className={inputCls} aria-label="Works in" value={f.storeId} onChange={(e) => setF({ ...f, storeId: e.target.value })}>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>Works in {s.name}</option>
          ))}
        </select>
        <button type="submit" className={`${btnPrimary} sm:col-span-3 sm:justify-self-start`}>Add packer</button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
    </Card>
  );
}

function PackerCard({ p, shops, reload }: { p: Packer; shops: ShopChoice[]; reload: () => Promise<void> }) {
  const [pin, setPin] = useState("");
  const [msg, setMsg] = useState("");
  const send = async (body: unknown, done: string) => {
    const r = await apiFetch(`/api/admin/packers/${p.id}`, { method: "PATCH", body });
    setMsg(r.ok ? done : r.error);
    await reload();
    return r.ok;
  };
  return (
    <Card
      title={`${p.name} · ${p.id}`}
      action={
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${p.active ? "bg-kart-green text-white" : "bg-red-50 text-red-700"}`}>{p.active ? "Can log in" : "Blocked"}</span>
      }
    >
      <div className="flex flex-wrap gap-3">
        <select className={inputFit} aria-label={`Store ${p.name} works in`} value={p.storeId} onChange={(e) => void send({ storeId: e.target.value }, "Moved. They now see that store's orders.")}>
          {shops.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (pin && (await send({ pin }, "New PIN saved. The packer must log in again."))) setPin("");
          }}
        >
          <input className={inputFit} inputMode="numeric" placeholder="New PIN" aria-label={`New PIN for ${p.name}`} value={pin} onChange={(e) => setPin(digits(e.target.value))} />
          <button type="submit" className={btnGhost}>Change PIN</button>
        </form>
        <button type="button" className={btnGhost} onClick={() => void send({ active: !p.active }, p.active ? "Blocked and logged out." : "Can log in again.")}>
          {p.active ? "Block" : "Unblock"}
        </button>
      </div>
      {msg && <p role="status" className="mt-3 text-sm font-semibold">{msg}</p>}
    </Card>
  );
}
