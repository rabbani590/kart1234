"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { products as baseProducts } from "@/lib/data/products";
import { rupee } from "@/lib/format";
import { DELIVERY_MINUTES, formatOrderDate, itemCount, ORDER_STEPS } from "@/lib/orders";
import { useAdminAuth } from "@/lib/store/admin-auth";
import { isOpenStatus, NEXT_STATUS, STATUS_LABEL, STORE_STATUSES, useOrderStatus, type StoreStatus } from "@/lib/store/order-status";
import { useNow, useOrders } from "@/lib/store/orders";
import { btnGhost, btnPrimary, Card, PageHead, StatusPill, timeAgo, useAdminOrders, type AdminOrder } from "./ui";

const ACTION_LABEL: Partial<Record<StoreStatus, string>> = {
  accepted: "Accept order",
  picking: "Start picking",
  packed: "Mark packed",
  out: "Hand to rider",
  delivered: "Mark delivered",
};

// Ride time after handover, so "delivered" also reads as delivered for the customer.
const RIDE_MS = (DELIVERY_MINUTES - ORDER_STEPS[2].at) * 60000;

type Tab = "open" | "all" | StoreStatus;

export function OrdersAdmin() {
  const orders = useAdminOrders();
  const params = useSearchParams();
  const router = useRouter();
  const tab = (params.get("status") as Tab) || "open";
  const [expanded, setExpanded] = useState<string | null>(params.get("open"));
  const placeOrder = useOrders((s) => s.placeOrder);
  const now = useNow();

  const shown = orders.filter((o) => (tab === "all" ? true : tab === "open" ? isOpenStatus(o.status) : o.status === tab));
  const count = (t: Tab) => orders.filter((o) => (t === "all" ? true : t === "open" ? isOpenStatus(o.status) : o.status === t)).length;
  const tabs: Tab[] = ["open", ...STORE_STATUSES, "all"];

  // Demo helper: a customer order from a few random products, as if placed on the shop.
  const simulate = () => {
    const items: Record<number, number> = {};
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const p = baseProducts[Math.floor(Math.random() * baseProducts.length)];
      items[p.id] = (items[p.id] ?? 0) + 1 + Math.floor(Math.random() * 2);
    }
    const o = placeOrder({ items, payment: Math.random() < 0.5 ? "UPI · PhonePe" : "Cash on delivery" });
    setExpanded(o.id);
    router.replace("/admin/orders", { scroll: false });
  };

  return (
    <>
      <PageHead
        title="Orders"
        sub="Incoming orders from the shop. Move each one along as the store works on it."
        action={
          <button type="button" onClick={simulate} className={btnGhost}>
            + Test order
          </button>
        }
      />

      <div role="tablist" aria-label="Order status" className="no-scrollbar mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => router.replace(t === "open" ? "/admin/orders" : `/admin/orders?status=${t}`, { scroll: false })}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold ${
              tab === t ? "bg-kart-green text-white" : "border border-kart-line bg-white hover:border-kart-green"
            }`}
          >
            {t === "open" ? "Open" : t === "all" ? "All" : STATUS_LABEL[t]} <span className="tabular-nums opacity-80">{count(t)}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Card>
          <p className="py-10 text-center text-kart-muted">No orders here. Orders placed on the shop in this browser show up here.</p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((o) => (
            <li key={o.id}>
              <OrderCard order={o} now={now} open={expanded === o.id} onToggle={() => setExpanded(expanded === o.id ? null : o.id)} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function OrderCard({ order: o, now, open, onToggle }: { order: AdminOrder; now: number; open: boolean; onToggle: () => void }) {
  const setStatus = useOrderStatus((s) => s.setStatus);
  const staff = useAdminAuth((s) => s.name) ?? "Admin";
  const [confirmCancel, setConfirmCancel] = useState(false);
  const next = NEXT_STATUS[o.status];
  const canCancel = o.status !== "out" && isOpenStatus(o.status);

  // Also stamp the order's fulfilment, which the customer's tracking screen follows.
  const advance = (to: StoreStatus) => {
    const now = Date.now();
    useOrders.getState().updateFulfilment(o.id, (f) => {
      const g = { ...f, packer: f.packer ?? staff };
      if (to === "picking" || to === "packed" || to === "out" || to === "delivered") g.startedAt ??= now;
      if (to === "packed" || to === "out" || to === "delivered") g.packedAt ??= now;
      if (to === "out") g.handedAt ??= now;
      if (to === "delivered") g.handedAt = Math.min(g.handedAt ?? now, now - RIDE_MS);
      return g;
    });
    setStatus(o.id, to, staff);
  };

  const cancel = () => {
    const at = Date.now();
    useOrders.setState((s) => ({ orders: s.orders.map((x) => (x.id === o.id ? { ...x, cancelledAt: at } : x)) }));
    setStatus(o.id, "cancelled", staff);
    setConfirmCancel(false);
  };

  return (
    <Card className={o.status === "new" ? "border-kart-warn" : ""}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-left">
        <div className="min-w-0 flex-1">
          <p className="font-extrabold">
            #{o.id} <span className="font-normal text-kart-muted">· {timeAgo(o.placedAt, now)}</span>
          </p>
          <p className="truncate text-sm text-kart-muted">
            {itemCount(o)} items · {o.payment} · {o.address}
          </p>
        </div>
        <span className="font-extrabold tabular-nums">{rupee(o.total)}</span>
        <StatusPill status={o.status} />
        <span aria-hidden className={`text-kart-muted transition-transform ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>

      {open && (
        <div className="mt-4 grid gap-4 border-t border-kart-line pt-4 md:grid-cols-[3fr_2fr]">
          <div>
            <h3 className="mb-2 text-xs font-bold text-kart-muted uppercase">Items</h3>
            <ul className="divide-y divide-kart-line">
              {o.lines.map((l) => (
                <li key={l.productId} className="flex items-center gap-3 py-2 text-sm">
                  <span className="text-2xl" aria-hidden>
                    {l.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{l.name}</p>
                    <p className="text-xs text-kart-muted">{l.unit}</p>
                  </div>
                  <span className="font-bold">× {l.qty}</span>
                  <span className="w-16 text-right tabular-nums">{rupee(l.price * l.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-1 border-t border-kart-line pt-2 text-sm">
              <Row k="Items" v={rupee(o.subtotal)} />
              <Row k="Delivery" v={o.delivery ? rupee(o.delivery) : "Free"} />
              <Row k="Handling" v={rupee(o.handling)} />
              <Row k="Total" v={rupee(o.total)} bold />
            </dl>
          </div>
          <div className="space-y-4">
            <div>
              <h3 className="mb-1 text-xs font-bold text-kart-muted uppercase">Delivery</h3>
              <p className="text-sm">{o.address}</p>
              <p className="text-xs text-kart-muted">Placed {formatOrderDate(o.placedAt)}</p>
              <p className="text-xs text-kart-muted">
                Rider: {o.rider.name} · {o.rider.vehicle}
              </p>
            </div>
            {o.history.length > 0 && (
              <div>
                <h3 className="mb-1 text-xs font-bold text-kart-muted uppercase">History</h3>
                <ol className="space-y-0.5 text-xs">
                  {o.history.map((h, i) => (
                    <li key={i}>
                      <b>{STATUS_LABEL[h.status]}</b> · {new Date(h.at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                      {h.by && <span className="text-kart-muted"> by {h.by}</span>}
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {next && (
                <button type="button" onClick={() => advance(next)} className={btnPrimary}>
                  {ACTION_LABEL[next]}
                </button>
              )}
              {canCancel &&
                (confirmCancel ? (
                  <span className="flex items-center gap-2 text-sm">
                    Cancel this order?
                    <button type="button" onClick={cancel} className="h-10 rounded-lg bg-red-600 px-3 font-bold text-white hover:bg-red-700">
                      Yes, cancel
                    </button>
                    <button type="button" onClick={() => setConfirmCancel(false)} className={btnGhost}>
                      No
                    </button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirmCancel(true)} className={`${btnGhost} text-red-700`}>
                    Cancel order
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-extrabold" : ""}`}>
      <dt>{k}</dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  );
}
