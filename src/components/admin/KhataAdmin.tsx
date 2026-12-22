"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { formatOrderDate } from "@/lib/orders";
import { rupee } from "@/lib/format";
import type { KhataInfo } from "@/lib/store/khata";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

type Khata = KhataInfo & { userId: string };
type Change = (path: string, method: string, body: unknown) => Promise<void>;

const STATUS: Record<string, string> = {
  none: "Closed",
  pending: "Waiting for approval",
  approved: "Active",
  paused: "Paused",
};

// Credit book for trusted regulars: every customer who asked for a khata, from the server.
export function KhataAdmin() {
  const [list, setList] = useState<Khata[] | null>(null);
  const [needLogin, setNeedLogin] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await apiFetch<{ khatas: Khata[] }>("/api/admin/khata");
    if (r.ok) setList(r.data.khatas);
    setNeedLogin(!r.ok && (r.status === 401 || r.status === 403));
    setError(r.ok || r.status === 401 ? "" : r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const change: Change = async (path, method, body) => {
    const r = await apiFetch(`/api/admin/khata/${path}`, { method, body });
    await load();
    if (!r.ok) setError(r.error);
  };

  return (
    <div className="max-w-4xl">
      <PageHead title="Khata (credit book)" sub="Customers who buy now and pay at the end of the month. Approve requests, set limits and record cash payments." />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {needLogin ? (
        <StoreLogin onDone={load} />
      ) : !list ? (
        !error && <p className="p-10 text-center text-kart-muted">Loading…</p>
      ) : !list.length ? (
        <Card>
          <p className="text-sm text-kart-muted">
            No khata requests yet. Customers apply from Account › Khata. Anyone with 3 or more delivered orders is approved at once with a ₹2,000 limit.
          </p>
        </Card>
      ) : (
        <div className="grid gap-6">
          <p className="text-sm text-kart-muted">
            {list.length} {list.length === 1 ? "customer" : "customers"} · {rupee(list.reduce((n, k) => n + k.due, 0))} due in total
          </p>
          {list.map((k) => (
            <KhataCard key={k.userId} k={k} change={change} />
          ))}
        </div>
      )}
    </div>
  );
}

function KhataCard({ k, change }: { k: Khata; change: Change }) {
  const [limit, setLimit] = useState("");
  const [cash, setCash] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);
  const act = (action: string) => void change(k.userId, "PATCH", { action });

  return (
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
            <button type="button" className={btnPrimary} onClick={() => act("approve")}>
              Approve with {rupee(k.limit)} limit
            </button>
          )}
          {k.status === "approved" && (
            <button type="button" className={btnGhost} onClick={() => act("pause")}>
              Pause khata
            </button>
          )}
          {k.status === "paused" && (
            <button type="button" className={btnPrimary} onClick={() => act("resume")}>
              Resume khata
            </button>
          )}
          {k.status !== "none" &&
            (confirmClose ? (
              <span className="flex flex-wrap items-center gap-2 text-sm">
                {k.due > 0 ? `${rupee(k.due)} is still due. Close anyway?` : "Close this khata?"}
                <button
                  type="button"
                  className="h-10 rounded-lg bg-red-600 px-3 font-bold text-white hover:bg-red-700"
                  onClick={() => {
                    act("close");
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
            ))}
        </div>
        {k.status !== "none" && (
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (limit) void change(k.userId, "PATCH", { limit: Number(limit) });
              setLimit("");
            }}
          >
            <input className={inputCls} inputMode="numeric" placeholder="New monthly limit ₹" value={limit} onChange={(e) => setLimit(e.target.value.replace(/\D/g, ""))} aria-label="New monthly limit" />
            <button type="submit" className={btnGhost}>Set</button>
          </form>
        )}
        {k.due > 0 && (
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (Number(cash) > 0) void change(`${k.userId}/payments`, "POST", { amount: Number(cash) });
              setCash("");
            }}
          >
            <input className={inputCls} inputMode="numeric" placeholder="Cash received ₹" value={cash} onChange={(e) => setCash(e.target.value.replace(/\D/g, ""))} aria-label="Cash received" />
            <button type="submit" className={btnPrimary}>Record</button>
          </form>
        )}
      </Card>
      <Card title="Ledger">
        <ul className="max-h-72 overflow-y-auto text-sm">
          {[
            ...k.purchases.map((o) => ({ id: o.id, at: o.placedAt, label: `Order #${o.id}`, amount: o.total })),
            ...k.payments.map((p) => ({ id: p.id, at: p.at, label: p.method.startsWith("Refund") ? p.method : `Paid · ${p.method}`, amount: -p.amount })),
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
          {!k.purchases.length && !k.payments.length && <li className="py-2 text-kart-muted">Nothing on the khata yet.</li>}
        </ul>
      </Card>
    </div>
  );
}

// Money owed by customers is private, so this page needs the server's own admin login.
function StoreLogin({ onDone }: { onDone: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = await apiFetch("/api/admin/login", { body: { email, password } });
    if (r.ok) await onDone();
    else setError(r.error);
  };
  return (
    <Card title="Sign in to open the khata book">
      <form onSubmit={submit} className="grid max-w-sm gap-3">
        <input className={inputCls} type="email" autoComplete="username" placeholder="Admin email" aria-label="Admin email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={inputCls} type="password" autoComplete="current-password" placeholder="Password" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
        <button type="submit" className={btnPrimary}>Sign in</button>
      </form>
    </Card>
  );
}
