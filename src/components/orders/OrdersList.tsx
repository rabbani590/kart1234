"use client";

import Link from "next/link";
import { useNow, useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { formatOrderDate, itemCount, orderProgress } from "@/lib/orders";
import { rupee } from "@/lib/format";
import { LoadingCard, ReorderButton, StatusBadge } from "./shared";
import { RateOrderButton } from "@/components/reviews/RateOrder";
import { useT } from "@/lib/i18n";

export function OrdersList() {
  const hydrated = useOrdersHydrated();
  const orders = useOrders((s) => s.orders);
  const now = useNow();
  const t = useT();

  if (!hydrated) return <LoadingCard />;
  if (!orders.length) {
    return (
      <div className="rounded-3xl bg-kart-offwhite px-6 py-12 text-center">
        <div className="text-6xl">🧺</div>
        <b className="mt-2 block text-lg">{t("No orders yet")}</b>
        <p className="text-kart-muted">{t("Your past orders will show up here.")}</p>
        <Link
          href="/"
          className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark"
        >
          {t("Start shopping")}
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
                  {t("Order #{id}", { id: o.id })}
                </Link>
                {o.pickup && <p className="text-sm font-semibold">🏪 {t("Store pickup")}</p>}
                {o.shop && <p className="text-sm font-semibold">{o.shop.icon} {o.shop.name}</p>}
                <p className="text-sm text-kart-muted">
                  {formatOrderDate(o.placedAt)} · {t(itemCount(o) > 1 ? "{n} items" : "{n} item", { n: itemCount(o) })} · {rupee(o.total)}
                  {o.orderedBy && <> · 👤 {o.orderedBy.name}</>}
                </p>
              </div>
              <StatusBadge progress={p} order={o} />
            </div>
            <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
              {o.lines.slice(0, 6).map((l) => (
                <span
                  key={l.productId}
                  title={t(l.name)}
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
                  {t("Track order")}
                </Link>
              ) : (
                <ReorderButton order={o} />
              )}
              <RateOrderButton order={o} />
              <Link
                href={`/account/orders/${o.id}`}
                className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint"
              >
                {t("View details")}
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
