"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LiveMap } from "@/components/map/LiveMap";
import { apiFetch } from "@/lib/backend";
import type { MapPoint } from "@/lib/live-map";
import type { GeoPoint } from "@/lib/types";
import { Card, PageHead, timeAgo } from "./ui";

type Delivery = {
  id: string;
  stage: string;
  since: number;
  area: string;
  address: string;
  rider: { id: string; name: string; phone: string };
  location: (GeoPoint & { at: number }) | null;
  pickup: GeoPoint & { name: string };
  drop: (GeoPoint & { exact: boolean }) | null;
};

const STAGES: Record<string, string> = { accepted: "Going to the store", at_store: "At the store", picked: "On the way", arrived: "At the customer" };

// Every order a rider has right now, on one map.
export function DeliveriesMap() {
  const [list, setList] = useState<Delivery[] | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const load = useCallback(async () => {
    const r = await apiFetch<{ deliveries: Delivery[] }>("/api/admin/deliveries");
    if (r.ok) setList(r.data.deliveries);
    setError(r.ok ? "" : r.error);
    setNow(Date.now());
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
    const timer = setInterval(load, 10_000);
    return () => clearInterval(timer);
  }, [load]);

  const points = useMemo(() => {
    const all = new Map<string, MapPoint>(); // riders with two orders, and the store, show once
    for (const d of list ?? []) {
      const shop = `shop:${d.pickup.lat},${d.pickup.lng}`;
      all.set(shop, { id: shop, kind: "shop", lat: d.pickup.lat, lng: d.pickup.lng, label: d.pickup.name });
      if (d.drop) all.set(d.id, { id: d.id, kind: "home", lat: d.drop.lat, lng: d.drop.lng, label: `#${d.id}${d.drop.exact ? "" : ` · ${d.area} (village)`}` });
      if (d.location) all.set(d.rider.id, { id: d.rider.id, kind: "rider", lat: d.location.lat, lng: d.location.lng, label: d.rider.name });
    }
    return [...all.values()];
  }, [list]);

  return (
    <>
      <PageHead title="Live map" sub="Where riders are with their orders. It updates every 10 seconds." />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {list === null && !error && <p className="text-kart-muted">Loading…</p>}
      {list?.length === 0 && <p className="rounded-2xl border border-kart-line bg-white p-6 text-center text-kart-muted">No rider has an order right now.</p>}
      {!!list?.length && (
        <>
          <LiveMap points={points} className="h-[55vh] min-h-72" />
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {list.map((d) => (
              <Card key={d.id} title={`#${d.id}`} action={<span className="rounded-full bg-kart-mint px-2.5 py-0.5 text-xs font-bold text-kart-green-dark">{STAGES[d.stage] ?? d.stage}</span>}>
                <p className="text-sm">
                  <b>{d.rider.name}</b> · <a href={`tel:+91${d.rider.phone}`} className="font-semibold text-kart-green hover:underline">{d.rider.phone}</a>
                </p>
                <p className="mt-1 text-sm text-kart-muted">{d.address}</p>
                <p className="mt-1 text-xs text-kart-muted">
                  {d.location ? `Location from ${timeAgo(d.location.at, now)}` : "No location from the rider's phone in the last 5 minutes"}
                  {d.drop && !d.drop.exact && " · house not marked, so the map shows the village"}
                </p>
                <Link href={`/admin/orders?open=${d.id}`} className="mt-2 inline-block text-sm font-semibold text-kart-green hover:underline">Open order</Link>
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
