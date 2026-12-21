"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { rupee } from "@/lib/format";
import { useAdminAuth } from "@/lib/store/admin-auth";
import { useNow } from "@/lib/store/orders";
import { useCounterBills, type BillLine, type PayMode } from "@/lib/store/counter-bills";
import { btnGhost, btnPrimary, Card, inputCls, inputFit, PageHead, StockPill, useAdminCatalog } from "./ui";

// Store counter billing for walk-in customers: add items, take payment, print the bill.
export function CounterBilling() {
  const { products } = useAdminCatalog();
  const bills = useCounterBills((s) => s.bills);
  const saveBill = useCounterBills((s) => s.saveBill);
  const cashier = useAdminAuth((s) => s.name) ?? "Admin";
  const router = useRouter();
  const now = useNow();
  const [q, setQ] = useState("");
  const [lines, setLines] = useState<BillLine[]>([]);
  const [discount, setDiscount] = useState("");
  const [payment, setPayment] = useState<PayMode>("Cash");
  const [customer, setCustomer] = useState("");
  const [received, setReceived] = useState("");

  const s = q.trim().toLowerCase();
  const hits = s
    ? products.filter((p) => [p.name, p.brand, String(p.id)].some((f) => f.toLowerCase().includes(s))).slice(0, 8)
    : [];
  const stockOf = (id: number) => products.find((p) => p.id === id)?.stock ?? 0;

  const add = (id: number) => {
    const p = products.find((x) => x.id === id);
    if (!p) return;
    setLines((ls) => {
      const have = ls.find((l) => l.productId === id);
      if (have) return ls.map((l) => (l.productId === id ? { ...l, qty: l.qty + 1 } : l));
      return [...ls, { productId: p.id, name: p.name, icon: p.icon, unit: p.unit, price: p.price, mrp: p.mrp, qty: 1 }];
    });
    setQ("");
  };
  const setQty = (id: number, qty: number) =>
    setLines((ls) => (qty <= 0 ? ls.filter((l) => l.productId !== id) : ls.map((l) => (l.productId === id ? { ...l, qty } : l))));

  const subtotal = lines.reduce((t, l) => t + l.price * l.qty, 0);
  const disc = Math.min(subtotal, Math.max(0, Math.round(Number(discount) || 0)));
  const total = subtotal - disc;
  const change = payment === "Cash" && Number(received) >= total ? Number(received) - total : null;

  const finish = () => {
    if (!lines.length) return;
    const bill = saveBill({ lines, discount: disc, payment, customer: customer.trim() || undefined, cashier }, stockOf);
    setLines([]);
    setDiscount("");
    setCustomer("");
    setReceived("");
    router.push(`/admin/invoice?bill=${bill.id}`);
  };

  const todayStart = now ? new Date(now).setHours(0, 0, 0, 0) : 0;
  const today = bills.filter((b) => b.at >= todayStart);

  return (
    <>
      <PageHead
        title="Counter billing"
        sub={`Bill walk-in customers. Today: ${today.length} bills · ${rupee(today.reduce((t, b) => t + b.total, 0))}`}
      />
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Card>
          <div className="relative">
            <input
              autoFocus
              type="search"
              aria-label="Add item"
              placeholder="Type item name or ID, then press Enter"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && hits[0] && add(hits[0].id)}
              className={`${inputCls} h-12 text-base`}
            />
            {hits.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-kart-line bg-white shadow-kart-lg">
                {hits.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => add(p.id)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-kart-mint">
                      <span className="text-xl" aria-hidden>
                        {p.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.name}</span>
                        <span className="text-xs text-kart-muted">
                          {p.unit} · {rupee(p.price)}
                        </span>
                      </span>
                      <StockPill qty={p.stock} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {lines.length === 0 ? (
            <p className="py-12 text-center text-kart-muted">Search above to add items to the bill.</p>
          ) : (
            <ul className="mt-3 divide-y divide-kart-line">
              {lines.map((l) => (
                <li key={l.productId} className="flex items-center gap-3 py-2">
                  <span className="text-2xl" aria-hidden>
                    {l.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{l.name}</p>
                    <p className="text-xs text-kart-muted">
                      {l.unit} · {rupee(l.price)}
                      {l.qty > stockOf(l.productId) && <span className="font-bold text-red-700"> · only {stockOf(l.productId)} on shelf</span>}
                    </p>
                  </div>
                  <div className="flex items-center overflow-hidden rounded-lg border border-kart-line">
                    <button type="button" aria-label="One less" onClick={() => setQty(l.productId, l.qty - 1)} className="h-9 w-9 font-bold hover:bg-kart-offwhite">
                      −
                    </button>
                    <span className="w-8 text-center font-bold tabular-nums">{l.qty}</span>
                    <button type="button" aria-label="One more" onClick={() => setQty(l.productId, l.qty + 1)} className="h-9 w-9 font-bold hover:bg-kart-offwhite">
                      +
                    </button>
                  </div>
                  <span className="w-16 text-right font-bold tabular-nums">{rupee(l.price * l.qty)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Payment">
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between">
              <dt>Items</dt>
              <dd className="tabular-nums">{rupee(subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt>Discount (₹)</dt>
              <dd>
                <input type="number" min={0} aria-label="Discount" value={discount} onChange={(e) => setDiscount(e.target.value)} className={`${inputFit} h-9 w-24 text-right`} />
              </dd>
            </div>
            <div className="flex justify-between border-t border-kart-line pt-2 text-xl font-extrabold">
              <dt>To pay</dt>
              <dd className="tabular-nums">{rupee(total)}</dd>
            </div>
          </dl>
          <div role="radiogroup" aria-label="Paid by" className="mt-4 grid grid-cols-3 gap-2">
            {(["Cash", "UPI", "Card"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={payment === m}
                onClick={() => setPayment(m)}
                className={`h-11 rounded-lg border-2 font-bold ${payment === m ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line"}`}
              >
                {m === "Cash" ? "💵" : m === "UPI" ? "📱" : "💳"} {m}
              </button>
            ))}
          </div>
          {payment === "Cash" && (
            <label className="mt-3 flex items-center justify-between gap-2 text-sm">
              Cash received
              <input type="number" min={0} value={received} onChange={(e) => setReceived(e.target.value)} className={`${inputFit} h-9 w-28 text-right`} />
            </label>
          )}
          {change !== null && total > 0 && <p className="mt-2 text-right font-bold text-kart-green-dark">Give back {rupee(change)}</p>}
          <label className="mt-3 block text-sm">
            Customer name or phone (optional)
            <input value={customer} onChange={(e) => setCustomer(e.target.value)} className={`${inputCls} mt-1`} />
          </label>
          <button type="button" disabled={!lines.length} onClick={finish} className={`${btnPrimary} mt-4 h-12 w-full text-base`}>
            Save and print bill
          </button>
          {lines.length > 0 && (
            <button type="button" onClick={() => setLines([])} className={`${btnGhost} mt-2 w-full`}>
              Clear bill
            </button>
          )}
        </Card>
      </div>

      {bills.length > 0 && (
        <Card title="Recent bills" className="mt-4">
          <ul className="divide-y divide-kart-line text-sm">
            {bills.slice(0, 10).map((b) => (
              <li key={b.id} className="flex items-center gap-3 py-2">
                <b className="w-16">{b.id}</b>
                <span className="flex-1 text-kart-muted">
                  {new Date(b.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })} ·{" "}
                  {b.lines.reduce((n, l) => n + l.qty, 0)} items · {b.payment}
                </span>
                <span className="font-bold tabular-nums">{rupee(b.total)}</span>
                <Link href={`/admin/invoice?bill=${b.id}`} className="font-bold text-kart-green hover:underline">
                  Print
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
