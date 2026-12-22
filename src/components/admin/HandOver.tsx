"use client";

import { useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/backend";
import { paysLater, type Order } from "@/lib/orders";
import { refundOf } from "@/lib/packer";
import { rupee } from "@/lib/format";
import { useOrders } from "@/lib/store/orders";
import { useOrderStatus } from "@/lib/store/order-status";
import { btnGhost, btnPrimary, inputFit } from "./ui";

// Store pickup: the customer is at the counter. Check their code and hand over the bag.
export function HandOver({ order, by, onDone }: { order: Order; by: string; onDone?: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const give = async (withCode: boolean) => {
    if (busy) return;
    setBusy(true);
    const r = await apiFetch<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(order.id)}/status`, { body: { status: "delivered", ...(withCode ? { code } : {}) } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    useOrders.getState().mergeServerOrders([r.data.order]);
    useOrderStatus.getState().setStatus(order.id, "delivered", by);
    onDone?.();
  };

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void give(true);
      }}
      className="rounded-xl bg-kart-mint p-3 text-sm"
    >
      <b className="block">🏪 The customer collects this order</b>
      {paysLater(order) && <p className="font-semibold text-amber-800">Take {rupee(order.total - refundOf(order))} from the customer.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          aria-label="Customer's code"
          placeholder="Customer's code"
          inputMode="numeric"
          maxLength={4}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className={`${inputFit} w-40`}
        />
        <button type="submit" disabled={busy || code.length !== 4} className={btnPrimary}>
          Hand over
        </button>
        <button type="button" disabled={busy} onClick={() => void give(false)} className={btnGhost}>
          No code, hand over
        </button>
      </div>
      {error && <p role="alert" className="mt-2 font-semibold text-red-700">{error}</p>}
    </form>
  );
}
