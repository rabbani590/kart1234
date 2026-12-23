"use client";

import { LunchPeople } from "@/components/lunch/LunchPeople";
import { useState } from "react";
import { orderSlotLabel } from "@/lib/delivery-slot";
import { rupee } from "@/lib/format";
import { togetherNote, waitsForNeighbours } from "@/lib/together";
import { itemCount, type Fulfilment, type Order, type OrderLine, type PackLine } from "@/lib/orders";
import {
  handled,
  lineDone,
  lineOf,
  locationOf,
  mmss,
  packStage,
  pickCounts,
  pickRoute,
  pendingSubs,
  refundOf,
  substitutesFor,
  SUB_REPLY_SECONDS,
  PACK_TARGET_SECONDS,
  type Staff,
} from "@/lib/packer";
import { useNow, useOrders } from "@/lib/store/orders";
import { useOrderStatus, type StoreStatus } from "@/lib/store/order-status";
import { HandOver } from "@/components/admin/HandOver";
import type { Product } from "@/lib/types";

export function PickOrder({ id, staff, onBack }: { id: string; staff: Staff; onBack: () => void }) {
  const order = useOrders((s) => s.orders.find((o) => o.id === id));
  if (!order?.fulfilment) {
    return (
      <div className="mt-6 rounded-3xl bg-white p-8 text-center">
        <b className="block text-lg">This order is no longer in the store queue</b>
        <BackButton onBack={onBack} />
      </div>
    );
  }
  return <Picking order={order} staff={staff} onBack={onBack} />;
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="mt-4 rounded-xl border border-kart-line bg-white px-4 py-2.5 text-sm font-bold hover:bg-kart-mint"
    >
      ← Back to orders
    </button>
  );
}

function Picking({ order, staff, onBack }: { order: Order; staff: Staff; onBack: () => void }) {
  const update = useOrders((s) => s.updateFulfilment);
  const setStatus = useOrderStatus((s) => s.setStatus);
  const now = useNow();
  const [subFor, setSubFor] = useState<OrderLine | null>(null);
  const [bags, setBags] = useState(1);
  const f = order.fulfilment!;
  const stage = packStage(order);
  const { done, total } = pickCounts(order);
  const allDone = done === total;
  const waiting = pendingSubs(order);
  const waitedOut =
    waiting.length > 0 &&
    !!now &&
    waiting.every((l) => now - (f.lines[l.productId]?.sub?.askedAt ?? 0) >= SUB_REPLY_SECONDS * 1000);
  const editable = stage === "picking";
  const refund = refundOf(order);

  // Keeps the admin panel's status in step with what the packer did.
  const change = (fn: (f: Fulfilment) => Fulfilment, status?: StoreStatus) => {
    update(order.id, fn);
    if (status) setStatus(order.id, status, staff.name);
  };
  const setLine = (productId: number, fn: (pl: PackLine) => PackLine | null) =>
    change((cur) => {
      const lines = { ...cur.lines };
      const next = fn(lineOf(cur, productId));
      if (next) lines[productId] = next;
      else delete lines[productId];
      return { ...cur, lines };
    });

  const elapsed = f.startedAt && now ? ((f.packedAt ?? now) - f.startedAt) / 1000 : 0;
  const over = elapsed > PACK_TARGET_SECONDS;

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="rounded-xl bg-white px-3 py-2 text-sm font-bold hover:bg-kart-mint">
          ← Orders
        </button>
        {f.startedAt && (
          <span
            className={`rounded-xl px-3 py-1.5 text-right tabular-nums ${over ? "bg-red-50 text-red-700" : "bg-kart-mint text-kart-green-dark"}`}
            aria-label="Pack timer"
          >
            <span className="block text-[11px] font-semibold uppercase">
              {f.packedAt ? "Packed in" : `Pack timer · target ${mmss(PACK_TARGET_SECONDS)}`}
            </span>
            <b className="text-2xl">{mmss(elapsed)}</b>
          </span>
        )}
      </div>

      <section className="mt-3 rounded-2xl bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-extrabold">#{order.id}</h1>
          <span className="text-sm text-kart-muted">
            {itemCount(order)} {itemCount(order) === 1 ? "item" : "items"} · placed{" "}
            {new Date(order.placedAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
          </span>
        </div>
        {order.pickup && <p className="mt-2 rounded-xl bg-kart-mint px-3 py-2 text-sm font-bold text-kart-green-dark">🏪 The customer collects this order. No rider.</p>}
        {togetherNote(order, now) && <p className="mt-2 rounded-xl bg-violet-50 px-3 py-2 text-sm font-bold text-violet-900">{togetherNote(order, now)}</p>}
        {order.slot && <p className="mt-2 rounded-xl bg-sky-50 px-3 py-2 text-sm font-bold text-sky-900">🗓 {order.pickup ? "Collects" : "Deliver"} {orderSlotLabel(order.slot, now)}</p>}
        {order.note && <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">📝 {order.note}</p>}
        {order.forOther && (
          <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">
            👵 Sent by family for {order.forOther.name}. Rider calls +91 {order.forOther.phone} before arriving.
            {order.forOther.hidePrices && " Do NOT put the printed bill in the bag."}
          </p>
        )}
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-kart-offwhite">
          <div className="h-full rounded-full bg-kart-green transition-all" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <p className="mt-1.5 text-sm font-semibold">
          {done} of {total} {total === 1 ? "product" : "products"} done
          {refund > 0 && <span className="text-red-700"> · refund {rupee(refund)}</span>}
        </p>
      </section>

      {stage === "new" && !waitsForNeighbours(order, now) && (
        <button
          type="button"
          onClick={() => change((cur) => ({ ...cur, startedAt: Date.now(), packer: staff.name }), "picking")}
          className="mt-4 w-full rounded-2xl bg-kart-green py-4 text-lg font-bold text-white hover:bg-kart-green-dark"
        >
          Start picking · timer starts
        </button>
      )}

      <ol className="mt-4 grid gap-3">
        {pickRoute(order).map((l) => (
          <PickLine
            key={l.productId}
            line={l}
            pl={lineOf(f, l.productId)}
            editable={editable}
            onPick={(n) => setLine(l.productId, (pl) => ({ ...pl, picked: n }))}
            onMissing={() => setSubFor(l)}
            onReset={() => setLine(l.productId, () => null)}
          />
        ))}
      </ol>
      {order.lunch && <LunchPeople lunch={order.lunch} className="mt-4" />}

      {subFor && (
        <MissingSheet
          line={subFor}
          left={subFor.qty - handled(lineOf(f, subFor.productId))}
          onClose={() => setSubFor(null)}
          onMissing={(n) => {
            setLine(subFor.productId, (pl) => ({ ...pl, missing: (pl.missing ?? 0) + n }));
            setSubFor(null);
          }}
          onSubstitute={(p, n) => {
            setLine(subFor.productId, (pl) => ({
              ...pl,
              // The customer approves the replacement on their tracking page.
              sub: {
                productId: p.id,
                name: p.name,
                icon: p.icon,
                unit: p.unit,
                qty: (pl.sub?.qty ?? 0) + n,
                price: p.price,
                status: "pending",
                askedAt: Date.now(),
              },
            }));
            setSubFor(null);
          }}
        />
      )}

      {/* Bottom action bar */}
      {stage !== "new" && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-kart-line bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-4xl">
            {stage === "picking" && (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5" role="group" aria-label="Bags used">
                  <span className="mr-1 text-sm font-bold">Bags</span>
                  {[1, 2, 3].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={bags === n}
                      onClick={() => setBags(n)}
                      className={`h-11 w-11 rounded-xl border-[1.5px] font-bold ${
                        bags === n ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={!allDone || (waiting.length > 0 && !waitedOut)}
                  onClick={() =>
                    change((cur) => {
                      // No reply in time: leave the replacement out and refund it.
                      const lines = { ...cur.lines };
                      for (const [id, pl] of Object.entries(lines))
                        if (pl.sub?.status === "pending") lines[Number(id)] = { ...pl, sub: { ...pl.sub, status: "rejected" } };
                      return { ...cur, lines, packedAt: Date.now(), bags };
                    }, "packed")
                  }
                  className="flex-1 rounded-xl bg-kart-green py-3.5 text-lg font-bold text-white hover:bg-kart-green-dark disabled:bg-kart-line disabled:text-kart-muted"
                >
                  {!allDone
                    ? `${total - done} left to pick`
                    : waiting.length && !waitedOut
                      ? "Waiting for customer to approve…"
                      : waiting.length
                        ? "No reply · pack without replacement"
                        : "Mark packed"}
                </button>
              </div>
            )}
            {stage === "packed" && order.pickup && <HandOver order={order} by={staff.name} onDone={onBack} />}
            {stage === "packed" && !order.pickup && (
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-kart-mint text-2xl">🛵</span>
                  <div className="min-w-0 text-sm leading-tight">
                    <b className="block truncate">{order.rider.name || "No rider yet"}</b>
                    <span className="text-kart-muted">
                      {order.rider.vehicle && `${order.rider.vehicle} · `}{f.bags ?? 1} bag{(f.bags ?? 1) > 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    change((cur) => ({ ...cur, handedAt: Date.now() }), "out");
                    onBack();
                  }}
                  className="w-full rounded-xl bg-kart-green px-6 py-3.5 text-lg font-bold text-white hover:bg-kart-green-dark sm:w-auto"
                >
                  Handed to rider
                </button>
              </div>
            )}
            {stage === "handed" && (
              <p className="py-2 text-center font-semibold text-kart-green-dark">
                {order.pickup ? "Collected by the customer at" : `Out for delivery${order.rider.name ? ` with ${order.rider.name}` : ""} since`}{" "}
                {new Date(f.handedAt!).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function PickLine({
  line,
  pl,
  editable,
  onPick,
  onMissing,
  onReset,
}: {
  line: OrderLine;
  pl: PackLine;
  editable: boolean;
  onPick: (n: number) => void;
  onMissing: () => void;
  onReset: () => void;
}) {
  const loc = locationOf(line.productId);
  const done = lineDone(line, pl);
  const others = (pl.missing ?? 0) + (pl.sub?.qty ?? 0);
  const maxPick = line.qty - others;

  return (
    <li
      className={`rounded-2xl border-2 bg-white p-3 sm:p-4 ${done ? "border-kart-green bg-kart-mint/40" : "border-transparent"}`}
    >
      <div className="flex gap-3">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-kart-offwhite text-4xl">{line.icon}</span>
        <div className="min-w-0 flex-1">
          <span className="inline-block rounded-lg bg-kart-green-deep px-2 py-0.5 text-xs font-bold text-white">
            {loc.label}
          </span>
          <b className="mt-1 block leading-snug">{line.name}</b>
          <span className="text-sm text-kart-muted">
            {line.extras?.length || line.size ? <b className="text-kart-ink">{line.unit}</b> : line.unit} · {rupee(line.price)}
          </span>
        </div>
        <div className="text-right">
          <span className="block text-[11px] font-semibold text-kart-muted uppercase">Qty</span>
          <b className={`text-3xl tabular-nums ${line.qty > 1 ? "text-amber-600" : ""}`}>×{line.qty}</b>
        </div>
      </div>

      {(pl.picked > 0 || pl.missing || pl.sub) && (
        <div className="mt-2 space-y-1 text-sm">
          {pl.picked > 0 && <p className="font-semibold text-kart-green-dark">✓ {pl.picked} picked</p>}
          {pl.missing ? <p className="font-semibold text-red-700">✕ {pl.missing} not available · refund {rupee(pl.missing * line.price)}</p> : null}
          {pl.sub && (
            <p className={`font-semibold ${pl.sub.status === "rejected" ? "text-red-700 line-through" : "text-amber-700"}`}>
              ⇄ Replaced {pl.sub.qty} with {pl.sub.icon} {pl.sub.name} ({pl.sub.unit})
              {pl.sub.status === "pending" && <span className="ml-1 no-underline">· ⏳ waiting for customer</span>}
              {pl.sub.status === "approved" && <span className="ml-1 text-kart-green-dark">· ✓ customer approved</span>}
              {pl.sub.status === "rejected" && <span className="ml-1">· customer said no, refund</span>}
            </p>
          )}
        </div>
      )}

      {editable && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {line.qty - others > 1 && !done ? (
            <div className="flex items-center rounded-xl border-[1.5px] border-kart-green">
              <button
                type="button"
                aria-label="One less"
                onClick={() => onPick(Math.max(0, pl.picked - 1))}
                className="h-12 w-12 text-2xl font-bold text-kart-green"
              >
                −
              </button>
              <span className="w-16 text-center font-bold tabular-nums">
                {pl.picked}/{maxPick}
              </span>
              <button
                type="button"
                aria-label="One more"
                onClick={() => onPick(Math.min(maxPick, pl.picked + 1))}
                className="h-12 w-12 text-2xl font-bold text-kart-green"
              >
                +
              </button>
            </div>
          ) : null}
          {!done && (
            <button
              type="button"
              onClick={() => onPick(maxPick)}
              className="h-12 flex-1 rounded-xl bg-kart-green px-4 font-bold text-white hover:bg-kart-green-dark"
            >
              ✓ Picked{maxPick > 1 ? ` all ${maxPick}` : ""}
            </button>
          )}
          {!done && (
            <button
              type="button"
              onClick={onMissing}
              className="h-12 rounded-xl border-[1.5px] border-kart-line px-4 text-sm font-bold hover:bg-red-50"
            >
              Not available
            </button>
          )}
          {(done || pl.picked > 0 || others > 0) && (
            <button type="button" onClick={onReset} className="h-12 px-3 text-sm font-bold text-kart-muted underline">
              Undo
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function MissingSheet({
  line,
  left,
  onClose,
  onMissing,
  onSubstitute,
}: {
  line: OrderLine;
  left: number;
  onClose: () => void;
  onMissing: (n: number) => void;
  onSubstitute: (p: Product, n: number) => void;
}) {
  const options = substitutesFor(line.productId);
  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-[rgba(6,30,16,0.45)] sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${line.name} not available`}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <b className="block text-lg">
              {line.icon} {line.name} not available
            </b>
            <span className="text-sm text-kart-muted">
              {left} of {line.qty} still to find
            </span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="h-10 w-10 rounded-full text-xl hover:bg-kart-offwhite">
            ✕
          </button>
        </div>

        {options.length > 0 && (
          <>
            <h2 className="mt-4 mb-2 text-sm font-bold">Replace with</h2>
            <ul className="grid gap-2">
              {options.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onSubstitute(p, left)}
                    className="flex w-full items-center gap-3 rounded-2xl border-[1.5px] border-kart-line p-3 text-left hover:border-kart-green hover:bg-kart-mint"
                  >
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-3xl">{p.icon}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-sm">{p.name}</b>
                      <span className="text-xs text-kart-muted">
                        {p.unit} · {rupee(p.price)} · {locationOf(p.id).label}
                      </span>
                    </span>
                    <span className="text-sm font-bold text-kart-green">×{left}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        <button
          type="button"
          onClick={() => onMissing(left)}
          className="mt-4 w-full rounded-xl border-[1.5px] border-red-200 bg-red-50 py-3.5 font-bold text-red-700 hover:bg-red-100"
        >
          Mark {left} missing · refund {rupee(left * line.price)}
        </button>
      </div>
    </div>
  );
}
