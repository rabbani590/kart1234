"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";

export type People = {
  customers: number;
  shops: { total: number; on: number; byKind: { kind: string; name: string; count: number }[] };
  branches: number;
  riders: { total: number; canLogIn: number; online: number };
};

export function Tile({ label, value, note, href }: { label: string; value: string; note?: string; href?: string }) {
  const cls = "block rounded-2xl border border-kart-line bg-white p-4 shadow-kart";
  const inner = (
    <>
      <span className="block text-sm text-kart-muted">{label}</span>
      <span className="mt-1 block text-2xl font-extrabold">{value}</span>
      {note && <span className="mt-0.5 block text-xs text-kart-muted">{note}</span>}
    </>
  );
  return href ? <Link href={href} className={`${cls} hover:border-kart-green`}>{inner}</Link> : <div className={cls}>{inner}</div>;
}

/** How many customers, shops, stores and riders there are now. */
export function PeopleTiles({ people: p }: { people: People }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Tile label="Customers" value={p.customers.toLocaleString("en-IN")} note="Everyone who has logged in" />
      <Tile label="Local shops" value={String(p.shops.total)} note={p.shops.total ? `${p.shops.on} on · ${p.shops.byKind.map((k) => `${k.name} ${k.count}`).join(", ")}` : "None added yet"} href="/admin/shops" />
      <Tile label="Pakkinti Basket stores" value={String(p.branches)} note={p.branches === 1 ? "The main store" : "With the main store"} href="/admin/stores" />
      <Tile label="Riders" value={String(p.riders.total)} note={p.riders.total ? `${p.riders.canLogIn} can log in · ${p.riders.online} online now` : "None added yet"} href="/admin/riders" />
    </div>
  );
}

export function PeopleTotals() {
  const [people, setPeople] = useState<People | null>(null);
  useEffect(() => {
    let stop = false;
    void apiFetch<{ people?: People }>("/api/admin/dashboard").then((r) => {
      if (!stop && r.ok) setPeople(r.data.people ?? null);
    });
    return () => {
      stop = true;
    };
  }, []);
  return people && <PeopleTiles people={people} />;
}
