"use client";

import { orderSlotLabel } from "@/lib/delivery-slot";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { useState } from "react";
import { products } from "@/lib/data/products";
import { packFrom, togetherNote, waitsForNeighbours } from "@/lib/together";
import { itemCount, type Order } from "@/lib/orders";
import { mmss, packStage, pickCounts, PACK_TARGET_SECONDS, type PackStage, type Staff, waitText } from "@/lib/packer";
import { useNow, useOrders } from "@/lib/store/orders";

const TABS: { key: PackStage; label: string }[] = [
  { key: "new", label: "New" },
  { key: "picking", label: "Picking" },
  { key: "packed", label: "Ready" },
  { key: "handed", label: "Handed over" },
];

export function PackerQueue({ staff, onOpen }: { staff: Staff; onOpen: (id: string) => void }) {
  const orders = useOrders((s) => s.orders);
  const placeOrder = useOrders((s) => s.placeOrder);
  const now = useNow();
  const [tab, setTab] = useState<PackStage>("new");

  // Only orders placed while a packer was on shift come to the store queue.
  const storeOrders = orders.filter((o) => o.fulfilment && !o.cancelledAt);
  const byStage = (k: PackStage) =>
    storeOrders
      .filter((o) => packStage(o) === k)
      .sort((a, b) => (k === "handed" ? b.placedAt - a.placedAt : a.placedAt - b.placedAt));
  const list = byStage(tab);

  const addTestOrder = () => {
    const items: Record<number, number> = {};
    const pool = [...products].sort(() => Math.random() - 0.5).slice(0, 3 + Math.floor(Math.random() * 3));
    for (const p of pool) items[p.id] = 1 + Math.floor(Math.random() * 2);
    placeOrder({ items, payment: "Cash on delivery" });
    setTab("new");
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Hi {staff.name} 👋</h1>
          <p className="text-sm text-kart-muted">Oldest orders first. Aim to pack each one in {PACK_TARGET_SECONDS / 60} minutes.</p>
        </div>
        {SAMPLE_DATA && <button
          type="button"
          onClick={addTestOrder}
          className="rounded-xl border border-kart-line bg-white px-3 py-2 text-sm font-bold hover:bg-kart-mint"
        >
          + Test order
        </button>}
      </div>

      <div role="tablist" className="mt-4 grid grid-cols-4 gap-1.5 rounded-2xl bg-white p-1.5">
        {TABS.map((t) => {
          const n = byStage(t.key).length;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-xl px-1 py-2.5 text-xs font-bold sm:text-sm ${
                tab === t.key ? "bg-kart-green text-white" : "text-kart-muted hover:bg-kart-mint"
              }`}
            >
              {t.label}
              <span
                className={`ml-1.5 inline-block min-w-6 rounded-full px-1.5 py-0.5 text-xs ${
                  tab === t.key ? "bg-white/25" : "bg-kart-offwhite"
                }`}
              >
                {n}
              </span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <div className="mt-4 rounded-3xl bg-white px-6 py-12 text-center">
          <div className="text-5xl">{tab === "new" ? "🛒" : "✅"}</div>
          <b className="mt-2 block text-lg">{tab === "new" ? "No new orders" : "Nothing here"}</b>
          {tab === "new" && (
            <p className="mx-auto mt-1 max-w-sm text-sm text-kart-muted">
              Orders customers place in the shop on this device appear here while you are signed in.{SAMPLE_DATA && " Use “+ Test order” to try it out."}
            </p>
          )}
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {list.map((o) => (
            <li key={o.id}>
              <OrderCard order={o} now={now} onOpen={() => onOpen(o.id)} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function OrderCard({ order, now, onOpen }: { order: Order; now: number; onOpen: () => void }) {
  const stage = packStage(order);
  const f = order.fulfilment!;
  const { done, total } = pickCounts(order);
  const waited = now ? Math.max(0, (now - packFrom(order)) / 1000) : 0;
  const packing = f.startedAt && now ? (now - f.startedAt) / 1000 : 0;
  const late = stage === "new" ? waited > 60 : stage === "picking" && packing > PACK_TARGET_SECONDS;
  const waits = waitsForNeighbours(order, now);
  const shared = togetherNote(order, now);
  const action = waits ? "Not yet" : { new: "Start picking", picking: "Continue", packed: order.pickup ? "Hand to customer" : "Hand to rider", handed: "View" }[stage];

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`w-full rounded-2xl border-2 bg-white p-4 text-left transition hover:shadow-kart-lg ${
        late ? "border-amber-400" : "border-transparent"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <b className="text-lg">#{order.id}</b>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
            late ? "bg-amber-50 text-amber-700" : "bg-kart-mint text-kart-green-dark"
          }`}
        >
          {stage === "new" && waits && "Neighbours joining"}
          {stage === "new" && !waits && `Waiting ${waitText(waited)}`}
          {stage === "picking" && `Packing ${mmss(packing)}`}
          {stage === "packed" && `${f.bags ?? 1} bag${(f.bags ?? 1) > 1 ? "s" : ""} ready`}
          {stage === "handed" && `${order.pickup ? "Collected" : "Out"} ${new Date(f.handedAt!).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}`}
        </span>
      </div>
      {order.pickup && <p className="mt-1 text-sm font-bold text-kart-green-dark">🏪 Customer collects it</p>}
      {shared && <p className="mt-1 text-sm font-bold text-violet-900">{shared}</p>}
      {order.slot && <p className="mt-1 text-sm font-bold text-sky-900">🗓 {order.pickup ? "Collects" : "Deliver"} {orderSlotLabel(order.slot, now)}</p>}
      <p className="mt-1 text-sm text-kart-muted">
        {itemCount(order)} {itemCount(order) === 1 ? "item" : "items"} · {order.lines.length} {order.lines.length === 1 ? "product" : "products"}{stage === "picking" ? ` · ${done}/${total} picked` : ""}
        {f.packer ? ` · ${f.packer}` : ""}
      </p>
      <div className="mt-3 flex gap-1.5 overflow-hidden text-2xl" aria-hidden>
        {order.lines.slice(0, 7).map((l) => (
          <span key={l.productId} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-kart-offwhite">
            {l.icon}
          </span>
        ))}
        {order.lines.length > 7 && (
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-kart-offwhite text-xs font-bold text-kart-muted">
            +{order.lines.length - 7}
          </span>
        )}
      </div>
      <span
        className={`mt-3 block rounded-xl py-2.5 text-center font-bold ${
          stage === "handed" || waits ? "bg-kart-offwhite text-kart-muted" : "bg-kart-green text-white"
        }`}
      >
        {action}
      </span>
    </button>
  );
}
