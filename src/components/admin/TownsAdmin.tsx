"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LiveMap } from "@/components/map/LiveMap";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { pullSettings } from "@/lib/store-sync";
import type { ServiceArea } from "@/lib/types";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

type Town = ServiceArea & { cityTe: string; added: boolean; paused: boolean; fee: number };
type View = { mandals: string[]; areas: Town[] };

/** Towns and villages we deliver to. New ones show in the shop, the app and WhatsApp ordering at once. */
export function TownsAdmin() {
  const [data, setData] = useState<View | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Town | "new" | null>(null);
  const [note, setNote] = useState("");
  const load = useCallback(async () => {
    const r = await apiFetch<View>("/api/admin/areas");
    if (r.ok) setData(r.data);
    setError(r.ok ? "" : r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const saved = async (text: string) => {
    setEditing(null);
    setNote(text);
    await Promise.all([load(), pullSettings()]);
  };
  const remove = async (a: Town) => {
    const r = await apiFetch(`/api/admin/areas/${a.id}`, { method: "DELETE" });
    if (r.ok) await saved(`${a.name} is removed. Customers can't pick it any more.`);
    else setNote(r.error);
  };

  return (
    <div className="max-w-4xl">
      <PageHead
        title="Towns"
        sub="Where Pakkinti Basket delivers. A town you add shows in the shop, the app and WhatsApp ordering within a minute."
        action={editing === null && <button type="button" className={btnPrimary} onClick={() => setEditing("new")}>Add a town</button>}
      />
      {note && <p role="status" className="mb-4 rounded-2xl bg-kart-mint p-3 text-sm font-semibold text-kart-green-deep">{note}</p>}
      {error && <p role="alert" className="mb-4 text-sm font-semibold text-red-700">{error}</p>}
      {editing && data && (
        <TownForm key={editing === "new" ? "new" : editing.id} town={editing === "new" ? null : editing} mandals={data.mandals} onSaved={saved} onCancel={() => setEditing(null)} />
      )}
      {!data && !error && <p className="p-10 text-center text-kart-muted">Loading…</p>}
      <div className="grid gap-4">
        {data?.mandals.map((m) => (
          <Card key={m} title={m}>
            <ul className="divide-y divide-kart-line">
              {data.areas.filter((a) => a.city === m).map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-bold">
                      {a.name} <span className="font-normal text-kart-muted">{a.pincode}</span>
                      {a.paused && <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">Paused</span>}
                    </p>
                    <p className="text-xs text-kart-muted">
                      About {a.etaMinutes} min · {a.fee ? `${rupee(a.fee)} extra delivery fee` : "no extra delivery fee"}
                      {a.villagesOnly && " · listed villages only"}
                    </p>
                    {a.villages.length > 0 && <p className="text-xs text-kart-muted">{a.villages.map(([v]) => v).join(", ")}</p>}
                  </div>
                  {a.added && (
                    <div className="flex gap-2">
                      <button type="button" className={btnGhost} onClick={() => { setNote(""); setEditing(a); window.scrollTo(0, 0); }}>Edit</button>
                      <RemoveButton onConfirm={() => remove(a)} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-xs text-kart-muted">Pause an area or change its fee for any town on the Hours, zones &amp; fees page. The first towns can&apos;t be edited here.</p>
    </div>
  );
}

/** Asks once more in place, without a browser pop-up. */
function RemoveButton({ onConfirm }: { onConfirm: () => void }) {
  const [sure, setSure] = useState(false);
  return sure ? (
    <button type="button" className="h-10 rounded-lg bg-red-600 px-4 text-sm font-bold text-white" onClick={onConfirm} onBlur={() => setSure(false)}>Really remove?</button>
  ) : (
    <button type="button" className={btnGhost} onClick={() => setSure(true)}>Remove</button>
  );
}

const VUYYURU = { lat: 16.3667, lng: 80.8442 };

function TownForm({ town, mandals, onSaved, onCancel }: { town: Town | null; mandals: string[]; onSaved: (note: string) => Promise<void>; onCancel: () => void }) {
  const [f, setF] = useState({
    name: town?.name ?? "",
    city: town?.city ?? "",
    cityTe: town?.cityTe ?? "",
    pincode: town?.pincode ?? "",
    etaMinutes: String(town?.etaMinutes ?? 30),
    fee: String(town?.fee ?? 15),
    villages: (town?.villages ?? []).map(([en, te]) => (te && te !== en ? `${en} = ${te}` : en)).join("\n"),
    villagesOnly: town?.villagesOnly ?? false,
    paused: town?.paused ?? false,
  });
  const [place, setPlace] = useState(town ? `${town.lat}, ${town.lng}` : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (x: Partial<typeof f>) => setF((s) => ({ ...s, ...x }));
  const spot = parsePlace(place);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!spot) return setError("Tap the town on the map, or paste its location from Google Maps.");
    setBusy(true);
    const body = {
      name: f.name.trim(),
      city: f.city.trim() || f.name.trim(),
      cityTe: f.cityTe.trim(),
      pincode: f.pincode,
      etaMinutes: Number(f.etaMinutes),
      fee: Number(f.fee),
      paused: f.paused,
      villagesOnly: f.villagesOnly,
      villages: f.villages.split("\n").map((l) => l.split("=").map((x) => x.trim())).filter(([en]) => en).map(([en, te = ""]) => [en, te]),
      ...spot,
    };
    const r = await apiFetch(town ? `/api/admin/areas/${town.id}` : "/api/admin/areas", { method: town ? "PATCH" : "POST", body });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    await onSaved(town ? `${body.name} is saved.` : `${body.name} is added. ${f.paused ? "It is paused: customers see it but can't order yet." : "Customers there can order now."}`);
  };

  return (
    <Card title={town ? `Edit ${town.name}` : "Add a town"} className="mb-4">
      <form onSubmit={submit} onChange={() => setError("")} className="grid gap-3 sm:grid-cols-2">
        <Labelled label="Town or area name">
          <input className={inputCls} required maxLength={24} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Gudivada" />
        </Labelled>
        <Labelled label="Pincode">
          <input className={inputCls} required inputMode="numeric" pattern="[1-9][0-9]{5}" title="6 digits" value={f.pincode} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })} placeholder="521301" />
        </Labelled>
        <Labelled label="Mandal (blank: same as the name)">
          <input className={inputCls} list="town-mandals" maxLength={24} value={f.city} onChange={(e) => set({ city: e.target.value })} />
          <datalist id="town-mandals">{mandals.map((m) => <option key={m} value={m} />)}</datalist>
        </Labelled>
        <Labelled label="Mandal in Telugu (optional)">
          <input className={inputCls} maxLength={40} value={f.cityTe} onChange={(e) => set({ cityTe: e.target.value })} placeholder="గుడివాడ" />
        </Labelled>
        <Labelled label="Usual delivery time (minutes)">
          <input className={inputCls} type="number" required min={5} max={240} value={f.etaMinutes} onChange={(e) => set({ etaMinutes: e.target.value })} />
        </Labelled>
        <Labelled label="Extra delivery fee (₹)">
          <input className={inputCls} type="number" required min={0} max={200} value={f.fee} onChange={(e) => set({ fee: e.target.value })} />
        </Labelled>
        <div className="sm:col-span-2">
          <Labelled label="Villages, one on each line. Add the Telugu name after = if you know it.">
            <textarea className={`${inputCls} h-28 py-2`} value={f.villages} onChange={(e) => set({ villages: e.target.value })} placeholder={"Lingavaram = లింగవరం\nMotur"} />
          </Labelled>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-kart-green" checked={f.villagesOnly} onChange={(e) => set({ villagesOnly: e.target.checked })} />
            Deliver only to these villages, not to the whole pincode
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-kart-green" checked={f.paused} onChange={(e) => set({ paused: e.target.checked })} />
            Not open yet: show the town but don&apos;t take orders
          </label>
        </div>
        <div className="sm:col-span-2">
          <p className="mb-1 text-sm font-semibold">Tap the middle of the town on the map</p>
          <LiveMap
            points={spot ? [{ id: "home", kind: "home", ...spot, label: f.name || "Town" }] : []}
            center={VUYYURU}
            onPick={(p) => {
              setPlace(`${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`);
              setError("");
            }}
          />
          <Labelled label="Or paste the location from Google Maps">
            <input className={inputCls} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="16.43500, 80.99300" />
          </Labelled>
        </div>
        {error && <p role="alert" className="text-sm font-semibold text-red-700 sm:col-span-2">{error}</p>}
        <div className="flex gap-2 sm:col-span-2">
          <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : town ? "Save" : "Add town"}</button>
          <button type="button" className={btnGhost} onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </Card>
  );
}

const Labelled = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block text-sm font-semibold">
    <span className="mb-1 block">{label}</span>
    {children}
  </label>
);

function parsePlace(s: string) {
  const m = /(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/.exec(s);
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
}
