"use client";

import Link from "next/link";
import { useNow, useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { formatOrderDate, itemCount, orderProgress } from "@/lib/orders";
import { rupee } from "@/lib/format";
import { LoadingCard, ReorderButton, StatusBadge } from "./shared";

export function OrdersList() {
  const hydrated = useOrdersHydrated();
  const orders = useOrders((s) => s.orders);
  const now = useNow();

  if (!hydrated) return <LoadingCard />;
  if (!orders.length) {
    return (
      <div className="rounded-3xl bg-kart-offwhite px-6 py-12 text-center">
        <div className="text-6xl">🧺</div>
        <b className="mt-2 block text-lg">No orders yet</b>
        <p className="text-kart-muted">Your past orders will show up here.</p>
        <Link
          href="/"
          className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark"
        >
          Start shopping
        </Link>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {orders.map((o) => {
        const p = now ? orderProgress(o, now) : null;
        const live = p && !p.delivered && !p.cancelled;
        return (
          <li key={o.id} className="rounded-2xl border border-kart-line bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Link href={`/account/orders/${o.id}`} className="font-bold hover:text-kart-green">
                  Order #{o.id}
                </Link>
                <p className="text-sm text-kart-muted">
                  {formatOrderDate(o.placedAt)} · {itemCount(o)} items · {rupee(o.total)}
                </p>
              </div>
              <StatusBadge progress={p} />
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
              {o.lines.slice(0, 6).map((l) => (
                <span
                  key={l.productId}
                  title={l.name}
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl"
                >
                  {l.icon}
                </span>
              ))}
              {o.lines.length > 6 && (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-sm font-bold text-kart-muted">
                  +{o.lines.length - 6}
                </span>
              )}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {live ? (
                <Link
                  href={`/order/${o.id}`}
                  className="rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white hover:bg-kart-green-dark"
                >
                  Track order
                </Link>
              ) : (
                <ReorderButton order={o} />
              )}
              <Link
                href={`/account/orders/${o.id}`}
                className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint"
              >
                View details
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
