"use client";

// The coming week of daily deliveries and tiffins of one store: what to buy or cook, and for whom.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { dayText, type ComingDay } from "@/lib/repeats";
import { useNow } from "@/lib/store/orders";
import { btnGhost, Card, inputFit, PageHead } from "./ui";

type Data = { storeId: string; stores: { id: string; name: string; plans: number }[]; days: ComingDay[] };
const same = (x: string) => x;

export function ComingAdmin() {
  const now = useNow();
  const [storeId, setStoreId] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const take = (r: Awaited<ReturnType<typeof apiFetch<Data>>>) => {
    setError(r.ok ? "" : r.error);
    if (r.ok) setData(r.data);
  };
  const load = useCallback(async () => take(await apiFetch<Data>(`/api/admin/coming${storeId ? `?storeId=${storeId}` : ""}`)), [storeId]);
  useEffect(() => {
    void (async () => load())();
  }, [load]);
  const setOff = async (d: ComingDay) => {
    const n = d.windows.reduce((sum, w) => sum + w.deliveries, 0);
    if (!d.off && !window.confirm(`No daily deliveries on ${dayText(d.date, now, same)}? ${n} ${n === 1 ? "customer is" : "customers are"} told that evening, and pay nothing for that day.`)) return;
    take(await apiFetch<Data>(`/api/admin/coming/${d.date}`, { method: "PUT", body: { off: !d.off, storeId: data!.storeId } }));
  };

  return (
    <div>
      <PageHead
        title="Daily deliveries"
        sub="Milk, eggs and tiffins that come by themselves. The orders for a day are made after 8 PM the evening before."
        action={
          data && data.stores.length > 1 ? (
            <select aria-label="Store" className={inputFit} value={data.storeId} onChange={(e) => setStoreId(e.target.value)}>
              {data.stores.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.plans})</option>)}
            </select>
          ) : undefined
        }
      />
      {error && <p role="alert" className="mb-3 font-semibold text-red-700">{error}</p>}
      {!data && !error && <p className="text-kart-muted">Loading…</p>}
      <div className="grid gap-4">
        {data?.days.map((d) => (
          <Card key={d.date} title={dayText(d.date, now, same)} action={!d.made && <button type="button" className={btnGhost} onClick={() => void setOff(d)}>{d.off ? "Deliver on this day" : "No deliveries on this day"}</button>}>
            {d.off && <p className="font-semibold text-red-700">No daily deliveries on this day. Customers are told and pay nothing.</p>}
            {!d.off && !d.windows.length && <p className="text-sm text-kart-muted">Nothing planned.</p>}
            {d.windows.map((w) => (
              <div key={w.window} className="border-t border-kart-line py-3 first-of-type:border-0 first-of-type:pt-0">
                <p className="font-bold">{w.window} · {w.deliveries} {w.deliveries === 1 ? "delivery" : "deliveries"} <span className="text-sm font-medium text-kart-muted">{w.areas.map((a) => `${a.name} ${a.deliveries}`).join(", ")}</span></p>
                <ul className="mt-1.5 flex flex-wrap gap-2">
                  {w.items.map((i) => (
                    <li key={i.productId} className={`rounded-xl px-3 py-1.5 text-sm ${i.stock !== null && i.stock < i.qty && !d.made ? "bg-red-50 text-red-800" : "bg-kart-offwhite"}`}>
                      {i.icon} <b>{i.qty} ×</b> {i.name}, {i.unit}
                      {i.stock !== null && !d.made && <span className="text-xs"> · {i.stock} in stock</span>}
                    </li>
                  ))}
                </ul>
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer font-semibold text-kart-green-dark">For whom</summary>
                  <ul className="mt-1 grid gap-1">
                    {w.customers?.map((c, i) => (
                      <li key={i}><b>{c.name}</b>, {c.phone} · {c.area} · {c.items}{c.orderId && <> · <Link className="font-semibold text-kart-green-dark underline" href={`/admin/orders?open=${c.orderId}`}>#{c.orderId}</Link></>}</li>
                    ))}
                  </ul>
                </details>
              </div>
            ))}
          </Card>
        ))}
      </div>
    </div>
  );
}
