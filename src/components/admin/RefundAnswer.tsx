"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/backend";
import type { Order } from "@/lib/orders";
import { useOrders } from "@/lib/store/orders";

// No refund is paid until the store says yes: approve or decline what the customer reported.
export function RefundAnswer({ orderId, issueId }: { orderId: string; issueId: string }) {
  const merge = useOrders((s) => s.mergeServerOrders);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const answer = async (action: "approve" | "decline") => {
    setBusy(true);
    const r = await apiFetch<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(orderId)}/issues/${encodeURIComponent(issueId)}`, { body: { action } });
    setBusy(false);
    if (r.ok) merge([r.data.order]);
    setError(r.ok ? "" : r.error);
  };
  return (
    <span className="my-1 flex flex-wrap items-center gap-2">
      <button type="button" disabled={busy} onClick={() => void answer("approve")} className="rounded-lg bg-kart-green px-3 py-1.5 font-bold text-white disabled:opacity-50">
        Refund
      </button>
      <button type="button" disabled={busy} onClick={() => void answer("decline")} className="rounded-lg border-[1.5px] border-kart-line px-3 py-1.5 font-bold disabled:opacity-50">
        Decline
      </button>
      {error && <span role="alert" className="font-semibold text-red-700">{error}</span>}
    </span>
  );
}
