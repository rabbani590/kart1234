"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { rupee } from "@/lib/format";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/backend";
import { platformFeesByShop } from "@/lib/admin/platform-fees";
import { platformFeeOf } from "@/lib/pricing";
import type { Order } from "@/lib/orders";
import { useCounterBills, type CounterBill } from "@/lib/store/counter-bills";
import { useNow } from "@/lib/store/orders";
import { PrintButton, Printable, STORE } from "./print";
import { inputFit, useAdminOrders } from "./ui";

const ymd = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

type ServerReport = { orders: (Order & { storeStatus: string })[]; counterBills: CounterBill[] };

function useServerReport(day: string) {
  const [report, setReport] = useState<{ day: string; data: ServerReport } | null>(null);
  useEffect(() => {
    if (!day) return;
    let stop = false;
    void apiFetch<ServerReport>(`/api/admin/reports/sales?date=${day}`).then((r) => {
      if (!stop && r.ok) setReport({ day, data: r.data });
    });
    return () => {
      stop = true;
    };
  }, [day]);
  return report?.day === day ? report.data : null;
}

// End-of-day sales report: online orders and counter bills for one day, ready to print.
export function SalesReport() {
  const params = useSearchParams();
  const router = useRouter();
  const now = useNow();
  const orders = useAdminOrders();
  const bills = useCounterBills((s) => s.bills);
  const day = params.get("date") ?? (now ? ymd(now) : "");
  // Every device's orders and counter bills for the day, from the server (India time).
  const server = useServerReport(day);
  if (!day) return null;

  const start = new Date(`${day}T00:00:00`).getTime();
  const end = start + 86400000;
  const inDay = (ms: number) => ms >= start && ms < end;
  const online = server
    ? server.orders.map((o) => ({ ...o, status: o.cancelledAt ? "cancelled" : o.storeStatus }))
    : orders.filter((o) => inDay(o.placedAt));
  const done = online.filter((o) => o.status !== "cancelled");
  const cancelled = online.length - done.length;
  const counter = server ? server.counterBills : bills.filter((b) => inDay(b.at));

  const onlineTotal = done.reduce((t, o) => t + o.total, 0);
  const counterTotal = counter.reduce((t, b) => t + b.total, 0);
  const delivery = done.reduce((t, o) => t + o.delivery + o.handling, 0);
  const platformFees = done.reduce((t, o) => t + platformFeeOf(o), 0);
  const shopFees = platformFeesByShop(done);
  const discounts = counter.reduce((t, b) => t + b.discount, 0);

  const byPay = new Map<string, number>();
  const payKey = (p: string) => (/cash/i.test(p) ? "Cash" : /upi/i.test(p) ? "UPI" : /card/i.test(p) ? "Card" : /wallet/i.test(p) ? "Wallet" : "Other");
  done.forEach((o) => byPay.set(payKey(o.payment), (byPay.get(payKey(o.payment)) ?? 0) + o.total));
  counter.forEach((b) => byPay.set(b.payment, (byPay.get(b.payment) ?? 0) + b.total));

  const items = new Map<string, { name: string; unit: string; qty: number; amount: number }>();
  const addLine = (l: { productId: number; name: string; unit: string; qty: number; price: number }) => {
    const e = items.get(String(l.productId)) ?? { name: l.name, unit: l.unit, qty: 0, amount: 0 };
    e.qty += l.qty;
    e.amount += l.qty * l.price;
    items.set(String(l.productId), e);
  };
  done.forEach((o) => o.lines.forEach(addLine));
  counter.forEach((b) => b.lines.forEach(addLine));
  const itemRows = [...items.values()].sort((a, b) => b.amount - a.amount);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-extrabold">Sales report</h1>
          <p className="text-sm text-kart-muted">Online orders and counter bills for one day.</p>
        </div>
        <div className="flex gap-2">
          <input
            type="date"
            aria-label="Day"
            value={day}
            onChange={(e) => e.target.value && router.replace(`/admin/report?date=${e.target.value}`, { scroll: false })}
            className={`${inputFit} w-auto`}
          />
          <PrintButton label="🖨 Print report" />
        </div>
      </div>

      <Printable className="rounded-2xl border border-kart-line bg-white p-6 text-sm shadow-kart print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-kart-line pb-3">
          <div>
            <p className="text-xl font-extrabold">{STORE.branch} · Daily sales</p>
            <p className="text-kart-muted">{STORE.address}</p>
          </div>
          <p className="font-bold">{new Date(start).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[
            ["Total sales", rupee(onlineTotal + counterTotal)],
            ["Online orders", `${done.length} · ${rupee(onlineTotal)}`],
            ["Counter bills", `${counter.length} · ${rupee(counterTotal)}`],
            ["Platform fees", rupee(platformFees)],
            ["Cancelled", String(cancelled)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-kart-line p-3">
              <p className="text-xs font-bold text-kart-muted uppercase">{k}</p>
              <p className="text-lg font-extrabold">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div>
            <h2 className="mb-1 font-extrabold">By payment</h2>
            <table className="w-full">
              <tbody>
                {[...byPay.entries()].map(([k, v]) => (
                  <tr key={k} className="border-b border-kart-line">
                    <td className="py-1">{k}</td>
                    <td className="py-1 text-right tabular-nums">{rupee(v)}</td>
                  </tr>
                ))}
                {byPay.size === 0 && (
                  <tr>
                    <td className="py-1 text-kart-muted">No sales</td>
                  </tr>
                )}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-kart-muted">
              Includes {rupee(delivery)} delivery and handling fees. Counter discounts given: {rupee(discounts)}.
            </p>
            {shopFees.length > 0 && (
              <>
                <h2 className="mt-4 mb-1 font-extrabold">Platform fees from local shop orders</h2>
                <table className="w-full">
                  <tbody>
                    {shopFees.map((s) => (
                      <tr key={s.id} className="border-b border-kart-line">
                        <td className="py-1">{s.name}</td>
                        <td className="py-1 text-kart-muted">{s.orders} {s.orders === 1 ? "order" : "orders"}</td>
                        <td className="py-1 text-right tabular-nums">{rupee(s.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
          <div>
            <h2 className="mb-1 font-extrabold">Bills</h2>
            <table className="w-full">
              <tbody>
                {[...online.map((o) => ({ id: o.id, at: o.placedAt, total: o.total, note: o.status === "cancelled" ? "Cancelled" : "Online" })),
                  ...counter.map((b) => ({ id: b.id, at: b.at, total: b.total, note: "Counter" }))]
                  .sort((a, b) => a.at - b.at)
                  .map((r) => (
                    <tr key={r.id} className="border-b border-kart-line">
                      <td className="py-1">{new Date(r.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</td>
                      <td className="py-1">{r.id}</td>
                      <td className={`py-1 ${r.note === "Cancelled" ? "text-red-700" : "text-kart-muted"}`}>{r.note}</td>
                      <td className={`py-1 text-right tabular-nums ${r.note === "Cancelled" ? "line-through" : ""}`}>{rupee(r.total)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>

        <h2 className="mt-5 mb-1 font-extrabold">Items sold</h2>
        <table className="w-full">
          <thead className="text-left text-xs text-kart-muted uppercase">
            <tr className="border-b border-kart-line">
              <th className="py-1">Item</th>
              <th className="py-1 text-right">Qty</th>
              <th className="py-1 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {itemRows.map((r) => (
              <tr key={r.name + r.unit} className="border-b border-kart-line">
                <td className="py-1">
                  {r.name} <span className="text-kart-muted">({r.unit})</span>
                </td>
                <td className="py-1 text-right tabular-nums">{r.qty}</td>
                <td className="py-1 text-right tabular-nums">{rupee(r.amount)}</td>
              </tr>
            ))}
            {itemRows.length === 0 && (
              <tr>
                <td className="py-3 text-kart-muted">Nothing sold on this day.</td>
              </tr>
            )}
          </tbody>
        </table>
      </Printable>
    </>
  );
}
