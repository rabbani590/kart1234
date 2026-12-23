"use client";

// Customer actions on an order: approve the packer's replacements, cancel with a
// reason (refund to the Pakkinti wallet), and report missing or damaged items after delivery.
import { pushReplacementAnswer } from "@/lib/store-sync";
import { useState } from "react";
import { rupee } from "@/lib/format";
import { orderProgress, paidOnline, paysLater, stepStartedAt, type Issue, type IssueKind, type Order } from "@/lib/orders";
import { SUB_REPLY_SECONDS } from "@/lib/packer";
import { useNow, useOrders } from "@/lib/store/orders";
import { refreshMoney } from "@/lib/account-sync";
import { apiFetch } from "@/lib/backend";
import { PhotoPicker } from "@/components/complaints/PhotoPicker";
import { useT, useUnit } from "@/lib/i18n";

// ---- Replacements ----

export function SubstitutionApprovals({ order }: { order: Order }) {
  const update = useOrders((s) => s.updateFulfilment);
  const now = useNow();
  const t = useT();
  const unit = useUnit();
  const f = order.fulfilment;
  const pending = order.lines.filter((l) => f?.lines[l.productId]?.sub?.status === "pending");
  if (!pending.length || order.cancelledAt) return null;

  const answer = (productId: number, status: "approved" | "rejected") => {
    pushReplacementAnswer(order.id, productId, status === "approved"); // the packer may be on another phone
    update(order.id, (cur) => {
      const pl = cur.lines[productId];
      if (!pl?.sub || pl.sub.status !== "pending") return cur;
      return { ...cur, lines: { ...cur.lines, [productId]: { ...pl, sub: { ...pl.sub, status } } } };
    });
  };

  return (
    <section className="mt-4 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4" aria-live="polite">
      <b className="block">{t("Approve replacements")}</b>
      <p className="text-sm text-kart-muted">{t("Some items were out of stock. Pick what you'd like instead.")}</p>
      <ul className="mt-3 grid gap-3">
        {pending.map((l) => {
          const sub = f!.lines[l.productId]!.sub!;
          const left = Math.max(0, Math.ceil(SUB_REPLY_SECONDS - (now - (sub.askedAt ?? now)) / 1000));
          const diff = sub.price !== undefined ? sub.price - l.price : 0;
          return (
            <li key={l.productId} className="rounded-xl bg-white p-3">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-2xl line-through opacity-50">{l.icon}</span>
                <span className="text-kart-muted">→</span>
                <span className="text-2xl">{sub.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-kart-muted line-through">{t(l.name)}</p>
                  <b className="block truncate">
                    {t(sub.name)} ({unit(sub.unit)}) × {sub.qty}
                  </b>
                  <span className="text-xs text-kart-muted">
                    {diff < 0
                      ? t("Costs less: we refund {amount}", { amount: rupee(-diff * sub.qty) })
                      : t("Same price as your item, no extra charge")}
                  </span>
                </div>
              </div>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={() => answer(l.productId, "approved")}
                  className="h-10 flex-1 rounded-lg bg-kart-green text-sm font-bold text-white hover:bg-kart-green-dark"
                >
                  {t("Yes, replace")}
                </button>
                <button
                  type="button"
                  onClick={() => answer(l.productId, "rejected")}
                  className="h-10 flex-1 rounded-lg border border-kart-line bg-white text-sm font-bold hover:bg-red-50"
                >
                  {t("No, refund it")}
                </button>
              </div>
              {now > 0 && (
                <p className="mt-1.5 text-xs text-kart-muted">
                  {left > 0
                    ? t("No answer in {n} sec means we refund it.", { n: left })
                    : t("The packer may now go ahead without it.")}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---- Cancel ----

const CANCEL_REASONS = [
  "Ordered by mistake",
  "Want to change items",
  "Delivery is taking too long",
  "Found a better price",
  "Wrong address",
  "Other",
];

export function CancelButton({ order }: { order: Order }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const cancel = useOrders((s) => s.cancelOrder);
  const t = useT();
  const paid = !paysLater(order);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50"
      >
        {t("Cancel order")}
      </button>
      {open && (
        <Sheet title={t("Cancel this order?")} onClose={() => setOpen(false)}>
          <p className="text-sm text-kart-muted">
            {paid
              ? t(paidOnline(order) ? "{amount} goes back to the account you paid from. Banks take up to 10 working days." : "{amount} goes back to your Pakkinti wallet right away.", { amount: rupee(order.total) })
              : t("You haven't paid anything, so there is nothing to refund.")}
          </p>
          <fieldset className="mt-3 grid gap-2">
            <legend className="mb-1 text-sm font-bold">{t("Why are you cancelling?")}</legend>
            {CANCEL_REASONS.map((r) => (
              <label key={r} className="flex items-center gap-2.5 rounded-xl border border-kart-line px-3 py-2.5 text-sm">
                <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-kart-green" />
                {t(r)}
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            onClick={() => {
              cancel(order.id, reason);
              setOpen(false);
            }}
            className="mt-4 h-12 w-full rounded-xl bg-red-600 font-bold text-white hover:bg-red-700"
          >
            {t("Cancel order")}
          </button>
          <button type="button" onClick={() => setOpen(false)} className="mt-2 h-11 w-full rounded-xl font-bold text-kart-muted">
            {t("Keep my order")}
          </button>
        </Sheet>
      )}
    </>
  );
}

export function CancelledNote({ order }: { order: Order }) {
  const t = useT();
  const c = order.cancel;
  if (!c) return <>{t("Any amount paid online will be refunded within 10 working days.")}</>;
  return (
    <>
      {c.by === "store" ? t("The store cancelled this order.") : t("You cancelled this order: {reason}.", { reason: t(c.reason) })}{" "}
      {c.refund
        ? c.refundTo === "source"
          ? t("{amount} is refunded to the account you paid from.", { amount: rupee(c.refund) })
          : t("{amount} was refunded to your Pakkinti wallet.", { amount: rupee(c.refund) })
        : t("No payment was taken.")}
    </>
  );
}

const BANK_REFUND = {
  waiting: "{amount} is going back to the account you paid from. Banks take up to 10 working days.",
  sent: "{amount} is going back to the account you paid from. Banks take up to 10 working days.",
  done: "{amount} was sent back to the account you paid from.",
  wallet: "Your bank could not take back {amount}, so it is in your Pakkinti wallet.",
};

/** Where the refunds of an order paid online have got to. */
export function BankRefunds({ order }: { order: Order }) {
  const t = useT();
  if (!order.bankRefunds?.length) return null;
  return (
    <section className="rounded-2xl border border-kart-line p-4">
      <h3 className="font-bold">{t("Refunds")}</h3>
      <ul className="mt-1.5 space-y-1 text-sm text-kart-muted">
        {order.bankRefunds.map((r) => (
          <li key={r.id}>{r.status === "done" || r.status === "wallet" ? "✅" : "⏳"} {t(BANK_REFUND[r.status], { amount: rupee(r.amount) })}</li>
        ))}
      </ul>
    </section>
  );
}

// ---- Report a problem after delivery ----

export const REPORT_HOURS = 48;

const KINDS: { key: IssueKind; label: string; icon: string }[] = [
  { key: "missing", label: "Missing", icon: "❓" },
  { key: "damaged", label: "Damaged", icon: "💔" },
  { key: "wrong", label: "Wrong item", icon: "🔄" },
  { key: "expired", label: "Expired or bad", icon: "🗓️" },
];

export const issueLabel = (k: IssueKind) => KINDS.find((x) => x.key === k)?.label ?? k;

export function canReport(order: Order, now: number) {
  if (!now || order.cancelledAt) return false;
  const p = orderProgress(order, now);
  return p.delivered && now - stepStartedAt(order, 3) < REPORT_HOURS * 3600_000;
}

export function ReportIssueButton({ order }: { order: Order }) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const t = useT();
  if (!canReport(order, now)) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint"
      >
        {t("Report a problem")}
      </button>
      {open && <ReportSheet order={order} onClose={() => setOpen(false)} />}
    </>
  );
}

function ReportSheet({ order, onClose }: { order: Order; onClose: () => void }) {
  const update = useOrders((s) => s.updateOrder);
  const t = useT();
  const unit = useUnit();
  const reported = (id: number) => (order.issues ?? []).filter((i) => i.productId === id).reduce((n, i) => n + i.qty, 0);
  const lines = order.lines.filter((l) => l.qty - reported(l.productId) > 0);
  const [pid, setPid] = useState<number | null>(lines[0]?.productId ?? null);
  const [qty, setQty] = useState(1);
  const [kind, setKind] = useState<IssueKind>("missing");
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const line = order.lines.find((l) => l.productId === pid);
  const max = line ? line.qty - reported(line.productId) : 0;
  const amount = line ? line.price * Math.min(qty, max) : 0;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const needPhoto = kind === "damaged" || kind === "expired";

  // The server checks the report. The store approves every refund, so the answer comes later.
  async function submit() {
    if (!line || !max || busy) return;
    const q = Math.min(qty, max);
    setBusy(true);
    const r = await apiFetch<{ issue: Issue }>(`/api/orders/${encodeURIComponent(order.id)}/issues`, {
      body: { productId: line.productId, qty: q, kind, note: note.trim() || undefined, ...(photos.length ? { photos } : {}) },
    });
    setBusy(false);
    if (!r.ok) return setError(t(r.error));
    const { issue } = r.data;
    update(order.id, (o) => ({ ...o, issues: [...(o.issues ?? []), issue] }));
    void refreshMoney();
    const auto = issue.status === "refunded";
    const khata = /khata/i.test(order.payment);
    setDone(
      auto
        ? t(khata ? "{amount} is taken off your khata. Sorry about that!" : "{amount} is in your Pakkinti wallet. Sorry about that!", { amount: rupee(issue.refund) })
        : t(khata ? "Thanks. The store will check this within 24 hours. If approved, {amount} comes off your khata." : paidOnline(order) ? "Thanks. The store will check this within 24 hours. If approved, {amount} goes back to the account you paid from." : "Thanks. The store will check this within 24 hours. If approved, {amount} goes to your Pakkinti wallet.", { amount: rupee(issue.refund) }),
    );
  }

  return (
    <Sheet title={t("Report a problem")} onClose={onClose}>
      {done ? (
        <div className="py-4 text-center">
          <div className="text-5xl">✅</div>
          <p className="mt-2 font-semibold">{done}</p>
          <button type="button" onClick={onClose} className="mt-4 h-12 w-full rounded-xl bg-kart-green font-bold text-white">
            {t("Done")}
          </button>
        </div>
      ) : !lines.length ? (
        <p className="py-6 text-center text-sm text-kart-muted">{t("You've already reported every item in this order.")}</p>
      ) : (
        <>
          <p className="text-sm font-bold">{t("Which item?")}</p>
          <ul className="mt-1.5 grid max-h-48 gap-1.5 overflow-y-auto">
            {lines.map((l) => (
              <li key={l.productId}>
                <button
                  type="button"
                  aria-pressed={pid === l.productId}
                  onClick={() => {
                    setPid(l.productId);
                    setQty(1);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl border-[1.5px] p-2 text-left text-sm ${
                    pid === l.productId ? "border-kart-green bg-kart-mint" : "border-kart-line"
                  }`}
                >
                  <span className="text-2xl">{l.icon}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {t(l.name)} · {unit(l.unit)}
                  </span>
                  <span className="text-kart-muted">×{l.qty - reported(l.productId)}</span>
                </button>
              </li>
            ))}
          </ul>

          <p className="mt-3 text-sm font-bold">{t("What went wrong?")}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5">
            {KINDS.map((k) => (
              <button
                key={k.key}
                type="button"
                aria-pressed={kind === k.key}
                onClick={() => setKind(k.key)}
                className={`rounded-xl border-[1.5px] px-2 py-2.5 text-sm font-bold ${
                  kind === k.key ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line"
                }`}
              >
                {k.icon} {t(k.label)}
              </button>
            ))}
          </div>

          {max > 1 && (
            <div className="mt-3 flex items-center justify-between text-sm">
              <span className="font-bold">{t("How many?")}</span>
              <div className="flex items-center rounded-xl border-[1.5px] border-kart-green">
                <button type="button" aria-label={t("One less")} onClick={() => setQty(Math.max(1, qty - 1))} className="h-10 w-10 text-xl font-bold text-kart-green">
                  −
                </button>
                <span className="w-8 text-center font-bold">{Math.min(qty, max)}</span>
                <button type="button" aria-label={t("Add one")} onClick={() => setQty(Math.min(max, qty + 1))} className="h-10 w-10 text-xl font-bold text-kart-green">
                  +
                </button>
              </div>
            </div>
          )}

          {needPhoto && (
            <div className="mt-3 text-sm">
              <p className="mb-1.5 font-bold">{t("Add a photo")}</p>
              <PhotoPicker photos={photos} onChange={setPhotos} />
            </div>
          )}

          <label className="mt-3 block text-sm font-bold" htmlFor="issue-note">
            {t("Anything else? (optional)")}
          </label>
          <textarea
            id="issue-note"
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-xl border-[1.5px] border-kart-line px-3 py-2 text-base outline-none focus:border-kart-green"
          />

          <button
            type="button"
            disabled={busy || !line || (needPhoto && !photos.length)}
            onClick={submit}
            className="mt-3 h-12 w-full rounded-xl bg-kart-green font-bold text-white hover:bg-kart-green-dark disabled:opacity-50"
          >
            {t("Ask for a refund of {amount}", { amount: rupee(amount) })}
          </button>
          {error && <p role="alert" className="mt-2 text-center text-sm font-semibold text-red-600">{error}</p>}
          {needPhoto && !photos.length && <p className="mt-1 text-center text-xs text-kart-muted">{t("A photo helps us refund you faster.")}</p>}
        </>
      )}
    </Sheet>
  );
}

export function IssueList({ order }: { order: Order }) {
  const t = useT();
  if (!order.issues?.length) return null;
  return (
    <section className="mt-4 rounded-2xl border border-kart-line bg-white p-4 text-sm">
      <b className="block">{t("Problems you reported")}</b>
      <ul className="mt-2 grid gap-2">
        {order.issues.map((i) => {
          const l = order.lines.find((x) => x.productId === i.productId);
          return (
            <li key={i.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                {l?.icon} {t(l?.name ?? "Item")} × {i.qty} · {t(issueLabel(i.kind))}
              </span>
              <span className={`shrink-0 font-bold ${i.status === "refunded" ? "text-kart-green-dark" : "text-amber-700"}`}>
                {i.status === "refunded" ? t("{amount} refunded", { amount: rupee(i.refund) }) : i.status === "declined" ? t("Not refunded") : t("Under review")}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const t = useT();
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(6,30,16,0.45)] md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] md:rounded-3xl"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button type="button" aria-label={t("Close")} onClick={onClose} className="grid size-9 place-items-center rounded-full bg-kart-offwhite text-xl">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
