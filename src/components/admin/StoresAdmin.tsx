"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import type { ShopKind } from "@/lib/shops";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

export type Area = { id: string; name: string; mandal: string; storeId: string };
export type AdminStore = {
  id: string;
  name: string;
  address: string;
  phone: string;
  areaIds: string[];
  active: boolean;
  closed: boolean;
  createdAt: number;
  owner: { name: string; phone: string; mustChangePassword: boolean; passwordChangedAt: number | null };
};
/** A local shop (restaurant, medical shop...) as the admin sees it. */
export type AdminShop = AdminStore & {
  kind: ShopKind;
  homeAreaId: string;
  licence: string;
  licenceName: string | null;
  legalName: string;
  gstin: string;
  pharmacist: string;
  checked: boolean;
  openHour: number;
  closeHour: number;
  prepMinutes: number;
  lat: number | null;
  lng: number | null;
  problems: string[];
  logo: string;
  photo: string;
  itemCount: number;
};
type MainStore = { id: string; name: string; owner: AdminStore["owner"] | null };
type StoresData = { stores: AdminStore[]; shops: AdminShop[]; mainStore: MainStore; areas: Area[] };

export const digits = (s: string) => s.replace(/\D/g, "").slice(0, 10);

export function useStores() {
  const [data, setData] = useState<StoresData | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await apiFetch<StoresData>("/api/admin/stores");
    if (r.ok) {
      setData(r.data);
      setError("");
    } else setError(r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);
  return { data, error, load };
}

// Shops and their owner logins. Each shop serves the delivery areas ticked for it and sees
// only its own orders, stock and riders; areas no shop has ticked stay with the main shop.
export function StoresAdmin() {
  const { data, error, load } = useStores();
  const [notice, setNotice] = useState("");

  return (
    <div className="max-w-4xl">
      <PageHead
        title="Stores"
        sub="Your own Pakkinti Basket stores. They all sell your product list. Restaurants, medical and other shops are under Local shops. Create a store, tick the areas it delivers to, and give its owner a login for the Pakkinti Basket Partner app (store login)."
      />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-xl bg-kart-mint p-3 text-sm font-semibold text-kart-green-deep">{notice}</p>}
      {data && (
        <>
          <AddStore
            areas={data.areas}
            onAdded={(s, password) => {
              setNotice(`${s.name} is ready. Owner login: phone ${s.owner.phone}, password ${password}. Write the password down, it isn't shown again. The owner picks a new one at first login.`);
              void load();
            }}
          />
          <div className="mt-4 space-y-4">
            <MainStoreCard main={data.mainStore} areas={data.areas.filter((a) => a.storeId === "main")} reload={load} onNotice={setNotice} />
            {data.stores.map((s) => (
              <StoreCard key={s.id} s={s} areas={data.areas} reload={load} onNotice={setNotice} />
            ))}
          </div>
        </>
      )}
      {!data && !error && <p className="text-kart-muted">Loading…</p>}
    </div>
  );
}

function MainStoreCard({ main, areas, reload, onNotice }: { main: MainStore; areas: Area[]; reload: () => Promise<void>; onNotice: (t: string) => void }) {
  const [f, setF] = useState({ name: "", phone: "", password: "" });
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (main.owner && !window.confirm(`Replace ${main.owner.name}'s login? Their phone will be signed out.`)) return;
    const r = await apiFetch<{ store: AdminStore; password: string }>("/api/admin/stores/main/owner", { body: { name: f.name, phone: f.phone, ...(f.password ? { password: f.password } : {}) } });
    if (!r.ok) return setMsg(r.error);
    setMsg("");
    setOpen(false);
    setF({ name: "", phone: "", password: "" });
    onNotice(`Main store owner login ready: phone ${r.data.store.owner.phone}, password ${r.data.password}. Write the password down, it isn't shown again. The owner picks a new one at first login.`);
    await reload();
  };
  const reset = async () => {
    if (!window.confirm("Reset the main store owner's password? Their phone will be signed out.")) return;
    const r = await apiFetch<{ password: string }>("/api/admin/stores/main/reset-login", { body: {} });
    if (!r.ok) return setMsg(r.error);
    onNotice(`New password for the main store: ${r.data.password} (phone ${main.owner?.phone}). Tell the owner; they pick their own at next login.`);
    await reload();
  };
  return (
    <Card
      title={`${main.name} · main`}
      action={!main.owner && <span className="rounded-full bg-kart-warn/15 px-2.5 py-0.5 text-xs font-bold text-[#8a5a00]">No owner login yet</span>}
    >
      <p className="text-sm text-kart-muted">Serves every area no other store has ticked ({areas.length}).</p>
      {main.owner ? (
        <p className="mt-2 text-sm">
          <span className="text-kart-muted">Owner: </span>
          <span className="font-semibold">
            {main.owner.name}, {main.owner.phone}
          </span>
          <span className="text-kart-muted"> · {main.owner.mustChangePassword ? "first-time password, not changed yet" : "password set by the owner"}</span>
        </p>
      ) : (
        <p className="mt-2 text-sm font-semibold">Set up the owner login so the main store&apos;s owner can use the store app.</p>
      )}
      {open ? (
        <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-3">
          <input className={inputCls} required placeholder="Owner name" aria-label="Main store owner name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className={inputCls} required inputMode="numeric" placeholder="Owner mobile (login)" aria-label="Main store owner mobile" value={f.phone} onChange={(e) => setF({ ...f, phone: digits(e.target.value) })} />
          <input className={inputCls} placeholder="Password (blank = make one up)" aria-label="Main store owner password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <div className="flex gap-2 sm:col-span-3">
            <button type="submit" className={btnPrimary}>Save owner login</button>
            <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={main.owner ? btnGhost : btnPrimary} onClick={() => setOpen(true)}>
            {main.owner ? "Change owner" : "Set up owner login"}
          </button>
          {main.owner && (
            <button type="button" className={btnGhost} onClick={reset}>
              Reset password
            </button>
          )}
        </div>
      )}
      {msg && <p className="mt-2 text-sm font-semibold text-red-700">{msg}</p>}
    </Card>
  );
}

/** Tick boxes for delivery areas, grouped by mandal. Areas another store serves are greyed out, unless they can be `shared`. */
export function AreaPicker({ areas, value, onChange, storeId, shared = false }: { areas: Area[]; value: string[]; onChange: (ids: string[]) => void; storeId?: string; shared?: boolean }) {
  const mandals = useMemo(() => [...new Set(areas.map((a) => a.mandal))], [areas]);
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="space-y-3">
      {mandals.map((m) => (
        <fieldset key={m}>
          <legend className="mb-1 text-xs font-bold uppercase tracking-wide text-kart-muted">{m} mandal</legend>
          <div className="flex flex-wrap gap-2">
            {areas
              .filter((a) => a.mandal === m)
              .map((a) => {
                const taken = !shared && a.storeId !== "main" && a.storeId !== storeId;
                const on = value.includes(a.id);
                return (
                  <label
                    key={a.id}
                    title={taken ? `Served by ${a.storeId}` : undefined}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${
                      taken ? "cursor-not-allowed border-kart-line text-kart-muted opacity-60" : on ? "border-kart-green bg-kart-mint font-semibold text-kart-green-deep" : "border-kart-line"
                    }`}
                  >
                    <input type="checkbox" className="accent-kart-green" disabled={taken} checked={on} onChange={() => toggle(a.id)} />
                    {a.name}
                    {taken && <span className="text-xs">({a.storeId})</span>}
                  </label>
                );
              })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

function AddStore({ areas, onAdded }: { areas: Area[]; onAdded: (s: AdminStore, password: string) => void }) {
  const blank = { name: "", address: "", phone: "", ownerName: "", ownerPhone: "", password: "" };
  const [f, setF] = useState(blank);
  const [areaIds, setAreaIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await apiFetch<{ store: AdminStore; password: string }>("/api/admin/stores", {
      body: {
        name: f.name,
        address: f.address,
        phone: f.phone,
        areaIds,
        owner: { name: f.ownerName, phone: f.ownerPhone, ...(f.password ? { password: f.password } : {}) },
      },
    });
    if (!r.ok) return setError(r.error);
    setError("");
    setF(blank);
    setAreaIds([]);
    setOpen(false);
    onAdded(r.data.store, r.data.password);
  };
  if (!open) {
    return (
      <button type="button" className={btnPrimary} onClick={() => setOpen(true)}>
        + Create a store
      </button>
    );
  }
  return (
    <Card title="Create a store">
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={inputCls} required placeholder="Store name (Pakkinti Basket Pamarru)" aria-label="Store name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className={inputCls} inputMode="numeric" placeholder="Store phone for customers (optional)" aria-label="Store phone" value={f.phone} onChange={(e) => setF({ ...f, phone: digits(e.target.value) })} />
          <input className={`${inputCls} sm:col-span-2`} placeholder="Address (optional)" aria-label="Address" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">Owner login</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <input className={inputCls} required placeholder="Owner name" aria-label="Owner name" value={f.ownerName} onChange={(e) => setF({ ...f, ownerName: e.target.value })} />
            <input className={inputCls} required inputMode="numeric" placeholder="Owner mobile (login)" aria-label="Owner mobile" value={f.ownerPhone} onChange={(e) => setF({ ...f, ownerPhone: digits(e.target.value) })} />
            <input className={inputCls} placeholder="Password (blank = make one up)" aria-label="Password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">Delivers to</p>
          <AreaPicker areas={areas} value={areaIds} onChange={setAreaIds} />
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" className={btnPrimary}>Create store</button>
          <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </form>
    </Card>
  );
}

function StoreCard({ s, areas, reload, onNotice }: { s: AdminStore; areas: Area[]; reload: () => Promise<void>; onNotice: (t: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [areaIds, setAreaIds] = useState(s.areaIds);
  const [ownerPhone, setOwnerPhone] = useState(s.owner.phone);
  const [msg, setMsg] = useState("");
  const names = areas.filter((a) => s.areaIds.includes(a.id)).map((a) => a.name);

  const patch = async (body: unknown, done: string) => {
    const r = await apiFetch(`/api/admin/stores/${s.id}`, { method: "PATCH", body });
    setMsg(r.ok ? done : r.error);
    await reload();
    return r.ok;
  };
  const reset = async () => {
    if (!window.confirm(`Reset ${s.owner.name}'s password? Their phone will be signed out.`)) return;
    const r = await apiFetch<{ password: string }>(`/api/admin/stores/${s.id}/reset-login`, { body: {} });
    if (!r.ok) return setMsg(r.error);
    setMsg("");
    onNotice(`New password for ${s.name}: ${r.data.password} (phone ${s.owner.phone}). Tell the owner; they pick their own at next login.`);
    await reload();
  };

  return (
    <Card
      title={`${s.name} · ${s.id}`}
      action={
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${!s.active ? "bg-red-50 text-red-700" : s.closed ? "bg-kart-warn/15 text-[#8a5a00]" : "bg-kart-green text-white"}`}>
          {!s.active ? "Turned off" : s.closed ? "Closed by owner" : "Open"}
        </span>
      }
    >
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="inline text-kart-muted">Owner: </dt>
          <dd className="inline font-semibold">
            {s.owner.name}, {s.owner.phone}
          </dd>
        </div>
        <div>
          <dt className="inline text-kart-muted">Password: </dt>
          <dd className="inline">{s.owner.mustChangePassword ? "first-time password, not changed yet" : "set by the owner"}</dd>
        </div>
        {s.address && (
          <div className="sm:col-span-2">
            <dt className="inline text-kart-muted">Address: </dt>
            <dd className="inline">{s.address}</dd>
          </div>
        )}
        <div className="sm:col-span-2">
          <dt className="inline text-kart-muted">Delivers to: </dt>
          <dd className="inline">{names.length ? names.join(", ") : "no areas yet (gets no orders)"}</dd>
        </div>
      </dl>

      {editing && (
        <div className="mt-4 space-y-3 border-t border-kart-line pt-4">
          <AreaPicker areas={areas} value={areaIds} onChange={setAreaIds} storeId={s.id} />
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm font-semibold" htmlFor={`op-${s.id}`}>
              Owner mobile
            </label>
            <input id={`op-${s.id}`} className={`${inputCls} max-w-48`} inputMode="numeric" value={ownerPhone} onChange={(e) => setOwnerPhone(digits(e.target.value))} />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className={btnPrimary}
              onClick={async () => {
                const body = { areaIds, ...(ownerPhone !== s.owner.phone ? { owner: { phone: ownerPhone } } : {}) };
                if (await patch(body, "Saved.")) setEditing(false);
              }}
            >
              Save
            </button>
            <button type="button" className={btnGhost} onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {!editing && (
          <button
            type="button"
            className={btnGhost}
            onClick={() => {
              setAreaIds(s.areaIds);
              setOwnerPhone(s.owner.phone);
              setEditing(true);
            }}
          >
            Edit areas or owner phone
          </button>
        )}
        <button type="button" className={btnGhost} onClick={reset}>
          Reset password
        </button>
        <button
          type="button"
          className={btnGhost}
          onClick={() => patch({ active: !s.active }, s.active ? "Turned off. Its areas went back to the main store." : "Turned on.")}
        >
          {s.active ? "Turn off store" : "Turn on store"}
        </button>
      </div>
      {msg && <p className="mt-2 text-sm font-semibold text-kart-green-deep">{msg}</p>}
    </Card>
  );
}
