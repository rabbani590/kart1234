"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { btnGhost, Card, inputFit, PageHead } from "./ui";

type Value = string | number | boolean | null;
type Change = {
  id: string;
  at: number;
  by: { role: string; id: string; name: string };
  kind: string;
  what: string;
  storeId?: string;
  fields: { field: string; from: Value; to: Value }[];
};

const KINDS = [
  ["", "Everything"],
  ["price", "Prices"],
  ["product", "Products"],
  ["setting", "Settings and fees"],
  ["town", "Towns"],
  ["store", "Stores"],
  ["promotion", "Promotions"],
];
const FIELD: Record<string, string> = {
  price: "Price", mrp: "MRP", openHour: "Opens at", closeHour: "Closes at", forceClosed: "Closed by hand", surgeOn: "Surge", surgeFee: "Surge fee", surgeReason: "Surge reason",
  autoSurge: "Busy-hour fee", lateFrom: "Late-night from", lateFee: "Late-night fee", storePhone: "Store phone", whatsapp: "WhatsApp number", fee: "Delivery fee", paused: "Paused",
  areaIds: "Areas", active: "Login on", closed: "Closed", checked: "Licence checked", prepMinutes: "Minutes to get ready", legalName: "Name on the licence", gstin: "GST number",
  etaMinutes: "Delivery minutes", city: "Mandal", cityTe: "Mandal in Telugu", villagesOnly: "Listed villages only", radiusKm: "GPS distance (km)", lat: "Map position (north)", lng: "Map position (east)",
};
const MONEY = new Set(["price", "mrp", "surgeFee", "lateFee", "fee", "referrerReward", "friendReward", "minOrder"]);
const label = (f: string) => FIELD[f] ?? f.replace(/([A-Z])/g, " $1").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const show = (field: string, v: Value) => (v === null ? "blank" : typeof v === "boolean" ? (v ? "yes" : "no") : MONEY.has(field) ? `₹${v}` : /Hour$|^lateFrom$/.test(field) ? `${v}:00` : String(v));

/** Who changed which price or setting, from what, to what. */
export function ChangeLog() {
  const [kind, setKind] = useState("");
  const [q, setQ] = useState("");
  const [list, setList] = useState<Change[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState("");

  const query = useCallback(
    (after?: string) => apiFetch<{ changes: Change[]; next: string | null }>(`/api/admin/changes?${new URLSearchParams({ ...(kind && { kind }), ...(q.trim() && { q: q.trim() }), ...(after && { after }), limit: "50" })}`),
    [kind, q],
  );
  useEffect(() => {
    let stop = false;
    const timer = setTimeout(async () => {
      const r = await query();
      if (stop) return;
      setError(r.ok ? "" : r.error);
      if (r.ok) {
        setList(r.data.changes);
        setNext(r.data.next);
      }
    }, 250);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [query]);
  const more = async () => {
    const r = await query(next!);
    if (!r.ok) return setError(r.error);
    setList((l) => [...(l ?? []), ...r.data.changes]);
    setNext(r.data.next);
  };

  return (
    <div className="max-w-4xl">
      <PageHead title="Change log" sub="Every change to prices, products, settings, towns and stores, with who made it. Stock counts are not listed." />
      <div className="mb-4 flex flex-wrap gap-2">
        <select className={inputFit} aria-label="Kind of change" value={kind} onChange={(e) => setKind(e.target.value)}>
          {KINDS.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
        </select>
        <input className={`${inputFit} min-w-0 flex-1`} type="search" placeholder="Product, setting or person" aria-label="Search the log" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <p role="alert" className="mb-3 text-sm font-semibold text-red-700">{error}</p>}
      {!list && !error && <p className="p-10 text-center text-kart-muted">Loading…</p>}
      {list && (
        <Card>
          {list.length === 0 && <p className="py-6 text-center text-sm text-kart-muted">{kind || q ? "No changes match." : "No changes yet. Changes made from now on are listed here."}</p>}
          <ul className="divide-y divide-kart-line">
            {list.map((c) => (
              <li key={c.id} className="py-3 text-sm">
                <div className="flex flex-wrap justify-between gap-x-3">
                  <b>{c.what}</b>
                  <span className="text-xs text-kart-muted">
                    {new Date(c.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} · {c.by.name || c.by.role}
                  </span>
                </div>
                <ul className="mt-1 text-kart-muted">
                  {c.fields.map((f) => (
                    <li key={f.field} className="break-words">
                      {f.field === "added" ? "Added" : f.field === "removed" ? "Removed" : f.from === null ? (
                        <>{label(f.field)}: <b className="text-kart-ink">{show(f.field, f.to)}</b></>
                      ) : (
                        <>{label(f.field)}: {show(f.field, f.from)} → <b className="text-kart-ink">{show(f.field, f.to)}</b></>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {next && <button type="button" className={`${btnGhost} mt-3`} onClick={() => void more()}>Show older changes</button>}
        </Card>
      )}
    </div>
  );
}
