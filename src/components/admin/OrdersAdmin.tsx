"use client";

import Link from "next/link";
import { LunchPeople } from "@/components/lunch/LunchPeople";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { products as baseProducts } from "@/lib/data/products";
import { orderSlotLabel } from "@/lib/delivery-slot";
import { rupee } from "@/lib/format";
import { packFrom, togetherNote, waitsForNeighbours } from "@/lib/together";
import { formatOrderDate, itemCount } from "@/lib/orders";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { useAdminAuth } from "@/lib/store/admin-auth";
import { isOpenStatus, NEXT_STATUS, STATUS_LABEL, STORE_STATUSES, type StoreStatus } from "@/lib/store/order-status";
import { advanceOrder, cancelOrder } from "./actions";
import { HandOver } from "./HandOver";
import { OrderRider } from "./OrderRider";
import { RefundAnswer } from "./RefundAnswer";
import { useNow, useOrders } from "@/lib/store/orders";
import { btnGhost, btnPrimary, Card, inputCls, PageHead, StatusPill, timeAgo, useAdminOrders, type AdminOrder } from "./ui";

const ACTION_LABEL: Partial<Record<StoreStatus, string>> = {
  accepted: "Accept order",
  picking: "Start picking",
  packed: "Mark packed",
  out: "Hand to rider",
  delivered: "Mark delivered",
};

type Tab = "open" | "all" | StoreStatus;

export function OrdersAdmin() {
  const orders = useAdminOrders();
  const params = useSearchParams();
  const router = useRouter();
  const tabs: Tab[] = ["open", ...STORE_STATUSES, "all"];
  const asked = params.get("status") as Tab | null;
  const tab: Tab = asked && tabs.includes(asked) ? asked : "open";
  const openParam = params.get("open");
  const [expanded, setExpanded] = useState<string | null>(openParam);
  const [lastOpenParam, setLastOpenParam] = useState(openParam);
  if (openParam !== lastOpenParam) {
    setLastOpenParam(openParam);
    if (openParam) setExpanded(openParam);
  }
  const placeOrder = useOrders((s) => s.placeOrder);
  const now = useNow();

  const [q, setQ] = useState("");
  const staff = useAdminAuth((s) => s.name) ?? "Admin";
  const needle = q.trim().toLowerCase();
  const matches = (o: AdminOrder) =>
    !needle || o.id.toLowerCase().includes(needle) || o.lines.some((l) => l.name.toLowerCase().includes(needle)) || o.address.toLowerCase().includes(needle);
  const shown = orders.filter((o) => matches(o) && (tab === "all" ? true : tab === "open" ? isOpenStatus(o.status) : o.status === tab));
  const newOnes = orders.filter((o) => o.status === "new" && !waitsForNeighbours(o, now));
  const count = (t: Tab) => orders.filter((o) => (t === "all" ? true : t === "open" ? isOpenStatus(o.status) : o.status === t)).length;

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
          <div className="flex flex-wrap gap-2">
            {newOnes.length > 1 && (
              <button type="button" onClick={() => newOnes.forEach((o) => advanceOrder(o.id, "accepted", staff))} className={btnPrimary}>
                Accept all new ({newOnes.length})
              </button>
            )}
            {SAMPLE_DATA && (
              <button type="button" onClick={simulate} className={btnGhost}>
                + Test order
              </button>
            )}
          </div>
        }
      />

      <input
        type="search"
        aria-label="Find an order"
        placeholder="Find by order number, item or address"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className={`${inputCls} mb-3 max-w-md`}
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
          <p className="py-10 text-center text-kart-muted">No orders here. New orders show up here as customers place them.</p>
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
  const staff = useAdminAuth((s) => s.name) ?? "Admin";
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const handOver = !!o.pickup && o.status === "packed"; // the customer comes for it, no rider
  const waits = waitsForNeighbours(o, now); // neighbours can still join
  const shared = togetherNote(o, now);
  const next = handOver || waits ? undefined : NEXT_STATUS[o.status];
  const canCancel = o.status !== "out" && isOpenStatus(o.status);
  const advance = (to: StoreStatus) => advanceOrder(o.id, to, staff);
  const cancel = () => {
    if (!cancelOrder(o.id, staff)) setCancelError("This order can't be cancelled any more.");
    setConfirmCancel(false);
  };
  const waitingMin = o.status === "new" ? Math.floor((now - packFrom(o)) / 60000) : 0;

  return (
    <Card className={o.status === "new" ? "border-kart-warn" : ""}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex min-w-0 flex-1 basis-full flex-wrap items-center gap-x-4 gap-y-1 text-left sm:basis-0">
        <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
          <p className="font-extrabold">
            #{o.id} <span className="font-normal text-kart-muted">· {timeAgo(o.placedAt, now)}</span>
            {o.pickup && <span className="ml-2 inline-block rounded-full bg-kart-mint px-2 py-0.5 text-xs font-bold text-kart-green-dark">🏪 Store pickup</span>}
            {o.slot && <span className="ml-2 inline-block rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-900">🗓 {orderSlotLabel(o.slot, now)}</span>}
            {shared && <span className="ml-2 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-900">{shared}</span>}
            {waitingMin >= 3 && !o.slot && (
              <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">Waiting {waitingMin} min</span>
            )}
          </p>
          <p className="truncate text-sm text-kart-muted">
            {itemCount(o)} {itemCount(o) === 1 ? "item" : "items"} · {o.payment} · {o.address}
          </p>
        </div>
        <span className="font-extrabold tabular-nums">{rupee(o.total)}</span>
        <StatusPill status={o.status} />
        <span aria-hidden className={`ml-auto text-kart-muted transition-transform ${open ? "rotate-180" : ""}`}>
          ▾
        </span>
      </button>
      {next && !open && (
        <button type="button" onClick={() => advance(next)} className={`${btnPrimary} w-full shrink-0 sm:w-auto`}>
          {ACTION_LABEL[next]}
        </button>
      )}
      </div>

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
            {o.lunch && <LunchPeople lunch={o.lunch} className="my-2" />}
            <dl className="mt-2 space-y-1 border-t border-kart-line pt-2 text-sm">
              <Row k="Items" v={rupee(o.subtotal)} />
              {!o.pickup && <Row k="Delivery" v={o.delivery ? rupee(o.delivery) : "Free"} />}
              {o.handling > 0 && <Row k="Handling" v={rupee(o.handling)} />}
              {o.fees?.map((f) => <Row key={f.key} k={f.label} v={rupee(f.amount)} />)}
              {o.tip ? <Row k="Tip" v={rupee(o.tip)} /> : null}
              <Row k="Total" v={rupee(o.total)} bold />
              {o.platformFee?.paidBy === "shop" && <Row k="Platform fee, from the shop" v={rupee(o.platformFee.amount)} />}
            </dl>
          </div>
          <div className="space-y-4">
            <div>
              <h3 className="mb-1 text-xs font-bold text-kart-muted uppercase">Delivery</h3>
              <p className="text-sm">{o.address}</p>
              {o.slot && <p className="mt-1 text-sm font-bold">🗓 Deliver {orderSlotLabel(o.slot, now)}</p>}
              {o.note && <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-sm font-semibold text-amber-900">📝 {o.note}</p>}
              {o.forOther && (
                <p className="mt-1 rounded-lg bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-800">
                  👵 For {o.forOther.name} (+91 {o.forOther.phone}), ordered by family. Call before delivering.
                  {o.forOther.hidePrices && " No bill in the bag."}
                </p>
              )}
              <p className="text-xs text-kart-muted">Placed {formatOrderDate(o.placedAt)}</p>
              {!o.pickup && <OrderRider order={o} />}
            </div>
            {o.cancel && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                Cancelled by {o.cancel.by}: {o.cancel.reason}
                {o.cancel.refund ? ` · ${rupee(o.cancel.refund)} refunded to ${o.cancel.refundTo === "source" ? "the customer's bank" : "wallet"}` : ""}
              </p>
            )}
            {o.bankRefunds?.map((r) => (
              <p key={r.id} className="text-xs font-semibold">
                Bank refund {rupee(r.amount)}: {{ waiting: "not sent yet, we keep trying", sent: "sent to Cashfree", done: "paid back", wallet: "refused by the bank, given in the Pakkinti wallet" }[r.status]}
              </p>
            ))}
            {o.issues?.length ? (
              <div>
                <h3 className="mb-1 text-xs font-bold text-kart-muted uppercase">Customer reported</h3>
                <ul className="space-y-0.5 text-xs">
                  {o.issues.map((i) => (
                    <li key={i.id}>
                      <b>{o.lines.find((l) => l.productId === i.productId)?.name ?? "Item"}</b> × {i.qty} · {i.kind}
                      {i.photos?.map((p, n) => (
                        <a key={p} href={`/api/admin/photos/${p}`} target="_blank" rel="noreferrer" className="font-bold text-kart-green-dark underline">
                          {" "}· photo {n + 1}
                        </a>
                      )) ?? (i.photo ? " · photo (not sent)" : "")}
                      {i.note ? ` · “${i.note}”` : ""} ·{" "}
                      <span className={i.status === "refunded" ? "text-kart-green-dark" : "font-bold text-amber-700"}>
                        {i.status === "refunded" ? `${rupee(i.refund)} refunded` : i.status === "declined" ? "declined" : `asks for ${rupee(i.refund)}`}
                      </span>
                      {i.status === "review" && <RefundAnswer orderId={o.id} issueId={i.id} />}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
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
            {handOver && <HandOver order={o} by={staff} />}
            <div className="flex flex-wrap gap-2">
              <Link href={`/admin/invoice?order=${o.id}`} className={`${btnGhost} grid place-items-center`}>
                🖨 Print bill
              </Link>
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
            {cancelError && (
              <p role="alert" className="text-sm font-semibold text-red-700">
                {cancelError}
              </p>
            )}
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
