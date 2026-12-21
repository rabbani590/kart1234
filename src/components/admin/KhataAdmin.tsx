"use client";

import { useState } from "react";
import { useKhataNow } from "@/components/khata/useKhataNow";
import { formatOrderDate } from "@/lib/orders";
import { rupee } from "@/lib/format";
import { useKhata } from "@/lib/store/khata";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

const STATUS: Record<string, string> = {
  none: "No khata",
  pending: "Waiting for approval",
  approved: "Active",
  paused: "Paused",
};

// Credit book for trusted regulars. Frontend demo: one customer per browser.
export function KhataAdmin() {
  const k = useKhataNow();
  const actions = useKhata();
  const [limit, setLimit] = useState("");
  const [cash, setCash] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);
  if (!k.ready) return <p className="p-10 text-center text-kart-muted">Loading…</p>;

  return (
    <div className="max-w-4xl">
      <PageHead title="Khata (credit book)" sub="Customers who buy now and pay at the end of the month. Approve requests, set limits and record cash payments." />
      {k.status === "none" ? (
        <Card>
          <p className="text-sm text-kart-muted">
            No khata requests yet. Customers apply from Account › Khata. Anyone with 3 or more delivered orders is approved at once with a ₹2,000 limit.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Card title={k.name || "Customer"} action={<span className="rounded-full bg-kart-mint px-2.5 py-0.5 text-xs font-bold text-kart-green-dark">{STATUS[k.status]}</span>}>
            <dl className="grid grid-cols-2 gap-y-1.5 text-sm">
              <dt className="text-kart-muted">Phone</dt>
              <dd className="font-semibold">{k.phone || "–"}</dd>
              <dt className="text-kart-muted">Monthly limit</dt>
              <dd className="font-semibold">{rupee(k.limit)}</dd>
              <dt className="text-kart-muted">Due now</dt>
              <dd className="font-extrabold text-red-600">{rupee(k.due)}</dd>
              <dt className="text-kart-muted">Overdue (last month)</dt>
              <dd className="font-semibold">{rupee(k.overdue)}</dd>
              <dt className="text-kart-muted">Total paid</dt>
              <dd className="font-semibold">{rupee(k.paid)}</dd>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              {k.status === "pending" && (
                <button type="button" className={btnPrimary} onClick={() => actions.approve()}>
                  Approve with {rupee(k.limit)} limit
                </button>
              )}
              {k.status === "approved" && (
                <button type="button" className={btnGhost} onClick={actions.pause}>
                  Pause khata
                </button>
              )}
              {k.status === "paused" && (
                <button type="button" className={btnPrimary} onClick={actions.resume}>
                  Resume khata
                </button>
              )}
              {confirmClose ? (
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  {k.due > 0 ? `${rupee(k.due)} is still due. Close anyway?` : "Close this khata?"}
                  <button
                    type="button"
                    className="h-10 rounded-lg bg-red-600 px-3 font-bold text-white hover:bg-red-700"
                    onClick={() => {
                      actions.close();
                      setConfirmClose(false);
                    }}
                  >
                    Yes, close
                  </button>
                  <button type="button" className={btnGhost} onClick={() => setConfirmClose(false)}>
                    No
                  </button>
                </span>
              ) : (
                <button type="button" className={btnGhost} onClick={() => setConfirmClose(true)}>
                  Close account
                </button>
              )}
            </div>
            <form
              className="mt-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (Number(limit) >= 0 && limit) actions.setLimit(Number(limit));
                setLimit("");
              }}
            >
              <input className={inputCls} inputMode="numeric" placeholder="New monthly limit ₹" value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} aria-label="New monthly limit" />
              <button type="submit" className={btnGhost}>Set</button>
            </form>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (Number(cash) > 0) actions.pay(Number(cash), "Cash at store");
                setCash("");
              }}
            >
              <input className={inputCls} inputMode="numeric" placeholder="Cash received ₹" value={cash} onChange={(e) => setCash(e.target.value.replace(/\D/g, ""))} aria-label="Cash received" />
              <button type="submit" className={btnPrimary}>Record</button>
            </form>
          </Card>
          <Card title="Ledger">
            <ul className="text-sm">
              {[
                ...k.bought.map((o) => ({ id: o.id, at: o.placedAt, label: `Order #${o.id}`, amount: o.total })),
                ...k.payments.map((p) => ({ id: p.id, at: p.at, label: `Paid · ${p.method}`, amount: -p.amount })),
              ]
                .sort((a, b) => b.at - a.at)
                .map((e) => (
                  <li key={e.id} className="flex justify-between gap-3 border-b border-kart-line py-2 last:border-b-0">
                    <span>
                      <b className="block">{e.label}</b>
                      <span className="text-xs text-kart-muted">{formatOrderDate(e.at)}</span>
                    </span>
                    <span className={`font-bold tabular-nums ${e.amount < 0 ? "text-kart-green-dark" : ""}`}>
                      {e.amount < 0 ? `− ${rupee(-e.amount)}` : rupee(e.amount)}
                    </span>
                  </li>
                ))}
              {!k.bought.length && !k.payments.length && <li className="py-2 text-kart-muted">Nothing on the khata yet.</li>}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
