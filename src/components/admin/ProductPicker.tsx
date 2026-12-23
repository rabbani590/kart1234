"use client";

import { useState } from "react";
import { rupee } from "@/lib/format";
import { inputCls, useAdminCatalog } from "./ui";

const small = "grid size-9 shrink-0 place-items-center rounded-lg border border-kart-line bg-white font-bold hover:bg-kart-offwhite disabled:opacity-30";

/** An ordered list of products with a search to add more. With `qty`, each one also has a number of pieces. */
export function ProductPicker({ ids, onChange, max, find, empty, qty }: {
  ids: number[];
  onChange: (ids: number[]) => void;
  max: number;
  find: string; // what the search box is for
  empty: string;
  qty?: { of: (id: number) => number; set: (id: number, n: number) => void; max: number };
}) {
  const { products } = useAdminCatalog();
  const [q, setQ] = useState("");
  const word = q.trim().toLowerCase();
  const found = word ? products.filter((p) => !ids.includes(p.id) && `${p.name} ${p.brand ?? ""}`.toLowerCase().includes(word)).slice(0, 8) : [];
  const move = (id: number, by: number) => {
    const next = [...ids];
    const i = next.indexOf(id);
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      {ids.length === 0 && <p className="rounded-xl bg-kart-offwhite p-3 text-sm text-kart-muted">{empty}</p>}
      {ids.length > 0 && (
        <ol className="divide-y divide-kart-line rounded-xl border border-kart-line">
          {ids.map((id, i) => {
            const p = products.find((x) => x.id === id);
            const name = p?.name ?? "This product";
            return (
              <li key={id} className="flex flex-wrap items-center justify-end gap-2 p-2 text-sm">
                <span className="text-2xl" aria-hidden>{p?.icon ?? "❔"}</span>
                <span className="min-w-36 flex-1">
                  <b className="block truncate">{p?.name ?? "Not sold any more"}</b>
                  <span className="text-xs text-kart-muted">{p ? `${p.unit} · ${rupee(p.price)}${p.stock <= 0 ? " · out of stock" : ""}` : "Remove it to show this to customers again"}</span>
                </span>
                {qty && (
                  <span className="flex items-center gap-1">
                    <button type="button" className={small} disabled={qty.of(id) <= 1} aria-label={`One less ${name}`} onClick={() => qty.set(id, qty.of(id) - 1)}>−</button>
                    <b className="w-6 text-center">{qty.of(id)}</b>
                    <button type="button" className={small} disabled={qty.of(id) >= qty.max} aria-label={`One more ${name}`} onClick={() => qty.set(id, qty.of(id) + 1)}>+</button>
                  </span>
                )}
                <button type="button" className={small} disabled={i === 0} aria-label={`Move ${name} up`} onClick={() => move(id, -1)}>↑</button>
                <button type="button" className={small} disabled={i === ids.length - 1} aria-label={`Move ${name} down`} onClick={() => move(id, 1)}>↓</button>
                <button type="button" className={small} aria-label={`Remove ${name}`} onClick={() => onChange(ids.filter((x) => x !== id))}>✕</button>
              </li>
            );
          })}
        </ol>
      )}
      {ids.length < max ? (
        <div>
          <input
            type="search"
            className={inputCls}
            aria-label={find}
            placeholder="Find a product to add"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          />
          {word && found.length === 0 && <p className="mt-2 text-sm text-kart-muted">No product matches. Add it first under Products.</p>}
          {found.length > 0 && (
            <ul className="mt-2 divide-y divide-kart-line rounded-xl border border-kart-line">
              {found.map((p) => (
                <li key={p.id}>
                  <button type="button" className="flex w-full items-center gap-2 p-2 text-left text-sm hover:bg-kart-mint" onClick={() => { onChange([...ids, p.id]); setQ(""); }}>
                    <span className="text-2xl" aria-hidden>{p.icon}</span>
                    <span className="min-w-0 flex-1 truncate"><b>{p.name}</b> <span className="text-kart-muted">{p.unit}</span></span>
                    <span className="font-bold text-kart-green">Add</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : <p className="text-sm text-kart-muted">You have chosen {max}, the most it can hold.</p>}
    </div>
  );
}
