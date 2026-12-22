"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import type { Coupon } from "@/lib/checkout/coupons";
import { rupee } from "@/lib/format";
import { shortDate } from "@/lib/format-date";
import { btnGhost, btnPrimary, Card, inputCls, PageHead } from "./ui";

type AdminCoupon = Coupon & { active: boolean; from?: string; maxUses?: number; uses: number; given: number; state: "on" | "off" | "scheduled" | "ended" | "used-up" };

const STATE = {
  on: { label: "Working now", cls: "bg-kart-mint text-kart-green-dark" },
  off: { label: "Off", cls: "bg-kart-offwhite text-kart-muted" },
  scheduled: { label: "Starts later", cls: "bg-sky-100 text-sky-900" },
  ended: { label: "Ended", cls: "bg-kart-offwhite text-kart-muted" },
  "used-up": { label: "Used up", cls: "bg-kart-warn/15 text-[#8a5a00]" },
};

// Coupons customers can use at checkout. There are none until the store makes one.
export function CouponsAdmin() {
  const [list, setList] = useState<AdminCoupon[] | null>(null);
  const [form, setForm] = useState<AdminCoupon | "new" | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const r = await apiFetch<{ coupons: AdminCoupon[] }>("/api/admin/coupons");
    if (r.ok) setList(r.data.coupons);
    setError(r.ok ? "" : r.error);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const saved = () => {
    setForm(null);
    void load();
  };

  return (
    <div className="max-w-4xl">
      <PageHead
        title="Coupons"
        sub="Customers type the code at checkout. One coupon per order, and each works once per customer. Not for orders from local shops."
        action={
          form !== "new" && (
            <button type="button" onClick={() => setForm("new")} className={btnPrimary}>
              + New coupon
            </button>
          )
        }
      />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p>}
      {form === "new" && <CouponForm onDone={saved} onClose={() => setForm(null)} />}
      {!list ? (
        !error && <p className="p-10 text-center text-kart-muted">Loading…</p>
      ) : !list.length ? (
        form !== "new" && (
          <Card>
            <p className="py-8 text-center text-kart-muted">No coupons yet. Customers see no offers until you make one.</p>
          </Card>
        )
      ) : (
        <ul className="grid gap-3">
          {list.map((c) => (
            <li key={c.code}>
              {form !== "new" && form?.code === c.code ? <CouponForm coupon={c} onDone={saved} onClose={() => setForm(null)} /> : <CouponCard c={c} onEdit={() => setForm(c)} onChanged={load} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CouponCard({ c, onEdit, onChanged }: { c: AdminCoupon; onEdit: () => void; onChanged: () => Promise<void> }) {
  const [ask, setAsk] = useState<"delete" | "tell" | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const url = `/api/admin/coupons/${encodeURIComponent(c.code)}`;

  const run = async (method: string, body?: unknown) => {
    setBusy(true);
    const r = await apiFetch(url, { method, body });
    setBusy(false);
    if (!r.ok) return setNote({ bad: true, text: r.error });
    setNote(null);
    await onChanged();
  };
  const tell = async () => {
    setBusy(true);
    const r = await apiFetch<{ customers: number }>("/api/admin/notifications", { body: { title: c.title, body: `${c.description}. Use code ${c.code} at checkout.` } });
    setBusy(false);
    setAsk(null);
    setNote(r.ok ? { bad: false, text: `Sent to ${r.data.customers} ${r.data.customers === 1 ? "customer" : "customers"}.` } : { bad: true, text: r.error });
  };

  const days = c.from && c.until ? `${shortDate(c.from)} to ${shortDate(c.until)}` : c.until ? `Until ${shortDate(c.until)}` : c.from ? `From ${shortDate(c.from)}` : "No end date";
  const s = STATE[c.state];
  return (
    <Card className={c.state === "on" ? "" : "opacity-80"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <b className="text-lg tracking-wide">{c.code}</b>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${s.cls}`}>{s.label}</span>
          </p>
          <p className="font-semibold">{c.title}</p>
          <p className="text-sm text-kart-muted">
            {c.description} · {days}
          </p>
        </div>
        <p className="text-sm">
          Used <b>{c.uses}</b>
          {c.maxUses ? ` of ${c.maxUses}` : ""} {c.uses === 1 && !c.maxUses ? "time" : "times"} · <b>{rupee(c.given)}</b> given
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {ask ? (
          <>
            <span className="basis-full text-sm font-semibold">
              {ask === "delete" ? `Delete ${c.code}? Orders that used it keep their discount.` : `Send a message about ${c.code} to every customer? This can't be taken back.`}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void (ask === "delete" ? run("DELETE") : tell())}
              className={ask === "delete" ? "h-10 rounded-lg bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50" : btnPrimary}
            >
              {ask === "delete" ? "Yes, delete" : "Yes, send"}
            </button>
            <button type="button" onClick={() => setAsk(null)} className={btnGhost}>
              No
            </button>
          </>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={() => void run("PATCH", { active: !c.active })} className={btnGhost}>
              {c.active ? "Turn off" : "Turn on"}
            </button>
            <button type="button" onClick={onEdit} className={btnGhost}>
              Edit
            </button>
            {c.state === "on" && (
              <button type="button" onClick={() => setAsk("tell")} className={btnGhost}>
                Tell customers
              </button>
            )}
            <button type="button" onClick={() => setAsk("delete")} className={`${btnGhost} text-red-700`}>
              Delete
            </button>
          </>
        )}
      </div>
      {note && <p role={note.bad ? "alert" : "status"} className={`mt-2 text-sm font-semibold ${note.bad ? "text-red-700" : "text-kart-green-dark"}`}>{note.text}</p>}
    </Card>
  );
}

const digits = (s: string) => s.replace(/\D/g, "");

function CouponForm({ coupon: c, onDone, onClose }: { coupon?: AdminCoupon; onDone: () => void; onClose: () => void }) {
  const [f, setF] = useState({
    code: c?.code ?? "",
    kind: c?.kind ?? ("flat" as Coupon["kind"]),
    value: c?.value ? String(c.value) : "",
    maxDiscount: c?.maxDiscount ? String(c.maxDiscount) : "",
    minOrder: c?.minOrder ? String(c.minOrder) : "",
    from: c?.from ?? "",
    until: c?.until ?? "",
    maxUses: c?.maxUses ? String(c.maxUses) : "",
    firstOrder: c?.firstOrder ?? false,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<typeof f>) => setF((x) => ({ ...x, ...change }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const num = (s: string) => (s ? Number(s) : null);
    const body = {
      ...(c ? {} : { code: f.code }),
      kind: f.kind,
      value: f.kind === "free-delivery" ? null : num(f.value),
      maxDiscount: f.kind === "percent" ? num(f.maxDiscount) : null,
      minOrder: num(f.minOrder) ?? 0,
      from: f.from || null,
      until: f.until || null,
      maxUses: num(f.maxUses),
      firstOrder: f.firstOrder,
    };
    setBusy(true);
    const r = await apiFetch(c ? `/api/admin/coupons/${encodeURIComponent(c.code)}` : "/api/admin/coupons", { method: c ? "PATCH" : "POST", body });
    setBusy(false);
    if (r.ok) onDone();
    else setError(r.error);
  };

  const label = "block text-sm font-semibold";
  return (
    <Card title={c ? `Edit ${c.code}` : "New coupon"} className="mb-4">
      <form onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          {!c && (
            <label className={label}>
              Code customers type
              <input required maxLength={15} value={f.code} placeholder="For example DIWALI50" onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} className={`${inputCls} mt-1`} />
            </label>
          )}
          <label className={label}>
            What it gives
            <select value={f.kind} onChange={(e) => set({ kind: e.target.value as Coupon["kind"] })} className={`${inputCls} mt-1`}>
              <option value="flat">Rupees off</option>
              <option value="percent">Percent off</option>
              <option value="free-delivery">Free delivery</option>
            </select>
          </label>
          {f.kind !== "free-delivery" && (
            <label className={label}>
              {f.kind === "flat" ? "Rupees off (₹)" : "Percent off (%)"}
              <input required inputMode="numeric" value={f.value} onChange={(e) => set({ value: digits(e.target.value) })} className={`${inputCls} mt-1`} />
            </label>
          )}
          {f.kind === "percent" && (
            <label className={label}>
              Most it can take off (₹)
              <input required inputMode="numeric" value={f.maxDiscount} onChange={(e) => set({ maxDiscount: digits(e.target.value) })} className={`${inputCls} mt-1`} />
            </label>
          )}
          <label className={label}>
            Smallest order (₹)
            <input required={f.kind === "flat"} inputMode="numeric" value={f.minOrder} placeholder={f.kind === "flat" ? "" : "Any order"} onChange={(e) => set({ minOrder: digits(e.target.value) })} className={`${inputCls} mt-1`} />
          </label>
          <label className={label}>
            First day (optional)
            <input type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} className={`${inputCls} mt-1`} />
          </label>
          <label className={label}>
            Last day (optional)
            <input type="date" value={f.until} min={f.from || undefined} onChange={(e) => set({ until: e.target.value })} className={`${inputCls} mt-1`} />
          </label>
          <label className={label}>
            Stop after this many uses (optional)
            <input inputMode="numeric" value={f.maxUses} placeholder="No limit" onChange={(e) => set({ maxUses: digits(e.target.value) })} className={`${inputCls} mt-1`} />
          </label>
          <label className="flex items-center gap-2 self-end py-2.5 text-sm font-semibold">
            <input type="checkbox" checked={f.firstOrder} onChange={(e) => set({ firstOrder: e.target.checked })} className="size-4 accent-kart-green" />
            Only for a customer&apos;s first order
          </label>
        </div>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
        <div className="mt-4 flex gap-2">
          <button type="submit" disabled={busy} className={btnPrimary}>
            {c ? "Save changes" : "Create coupon"}
          </button>
          <button type="button" onClick={onClose} className={btnGhost}>
            Cancel
          </button>
        </div>
      </form>
    </Card>
  );
}
