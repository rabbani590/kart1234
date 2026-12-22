"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/backend";
import { useRiders } from "@/lib/riders-client";
import { isOpenStatus } from "@/lib/store/order-status";
import { useOrders } from "@/lib/store/orders";
import type { Order } from "@/lib/orders";
import { inputCls, type AdminOrder } from "./ui";

// Who delivers this order, and a list to give it to someone else.
export function OrderRider({ order: o }: { order: AdminOrder }) {
  const d = o.dispatch;
  const real = o.riderAssigned !== false;
  const canAssign = o.riderAssigned !== undefined && isOpenStatus(o.status) && (!d?.pickedAt || !!d.failed);
  return (
    <div className="mt-1 text-xs text-kart-muted">
      <p>{real ? `Rider: ${[o.rider.name, o.rider.vehicle].filter(Boolean).join(" · ")}` : "No rider yet"}</p>
      {d?.failed && <p className="mt-1 rounded-lg bg-red-50 px-2 py-1 font-semibold text-red-700">Not delivered: {d.failed.reason}. Pick another rider or cancel the order.</p>}
      {d?.noCodeReason && <p className="font-semibold text-amber-700">Delivered without the code: {d.noCodeReason}</p>}
      {canAssign && <Assign order={o} />}
    </div>
  );
}

function Assign({ order: o }: { order: AdminOrder }) {
  const { riders } = useRiders();
  const merge = useOrders((s) => s.mergeServerOrders);
  const [error, setError] = useState("");
  const assign = async (riderId: string) => {
    const r = await apiFetch<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(o.id)}/rider`, { method: "PUT", body: { riderId: riderId || null } });
    if (r.ok) merge([r.data.order]);
    setError(r.ok ? "" : r.error);
  };
  return (
    <>
      <select aria-label="Give to rider" className={`${inputCls} mt-1`} value={o.dispatch && !o.dispatch.failed ? o.dispatch.riderId : ""} onChange={(e) => void assign(e.target.value)}>
        <option value="">Any rider (on offer)</option>
        {riders
          ?.filter((r) => r.active)
          .map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.id} {r.online ? "" : "(offline)"}
            </option>
          ))}
      </select>
      {error && <p role="alert" className="mt-1 font-semibold text-red-700">{error}</p>}
    </>
  );
}
