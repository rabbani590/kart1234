"use client";

import Link from "next/link";
import { useNow } from "@/lib/store/orders";
import { formatOrderDate, itemCount, orderProgress } from "@/lib/orders";
import { IssueList, ReportIssueButton } from "./OrderActions";
import { BillDetails, LoadingCard, NotFoundCard, OrderLines, OrderShopCard, ReorderButton, StatusBadge, useOrder } from "./shared";
import { RateOrderButton } from "@/components/reviews/RateOrder";
import { ReceiptButton } from "./ReceiptButton";
import { useT } from "@/lib/i18n";

export function OrderDetail({ id }: { id: string }) {
  const order = useOrder(id);
  const now = useNow();
  const t = useT();
  if (order === undefined) return <LoadingCard />;
  if (order === null) return <NotFoundCard />;
  const p = now ? orderProgress(order, now) : null;
  const live = p && !p.delivered && !p.cancelled;

  return (
    <div className="pb-10">
      <Link href="/account/orders" className="text-sm font-semibold text-kart-green hover:underline">
        ‹ {t("All orders")}
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">{t("Order #{id}", { id: order.id })}</h1>
          <p className="text-sm text-kart-muted">
            {formatOrderDate(order.placedAt)} · {t(itemCount(order) > 1 ? "{n} items" : "{n} item", { n: itemCount(order) })}
            {order.orderedBy && <> · 👤 {t("Ordered by {name}", { name: order.orderedBy.name })}</>}
          </p>
        </div>
        <StatusBadge progress={p} order={order} />
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        {live ? (
          <Link
            href={`/order/${order.id}`}
            className="rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white hover:bg-kart-green-dark"
          >
            {t("Track order")}
          </Link>
        ) : (
          <ReorderButton order={order} />
        )}
        <RateOrderButton order={order} />
        <ReceiptButton order={order} />
        <ReportIssueButton order={order} />
        <Link href="/help" className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint">
          {t("Get help")}
        </Link>
      </div>

      <OrderShopCard order={order} />

      <IssueList order={order} />

      <h2 className="mt-6 mb-2 text-lg font-bold">{t("Items")}</h2>
      <OrderLines order={order} />

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <BillDetails order={order} />
        <div className="rounded-2xl border border-kart-line bg-white p-4 text-sm">
          <h2 className="mb-2 text-base font-bold">{t("Order details")}</h2>
          <dl className="grid gap-y-2">
            <dt className="text-kart-muted">{t("Order id")}</dt>
            <dd>#{order.id}</dd>
            <dt className="text-kart-muted">{t("Payment")}</dt>
            <dd>{t(order.payment)}</dd>
            <dt className="text-kart-muted">{t(order.pickup ? "Collected from" : "Delivered to")}</dt>
            <dd>{order.address}</dd>
            {!order.pickup && <><dt className="text-kart-muted">{t("Delivery partner")}</dt>
            <dd>
              {order.riderAssigned === false ? "–" : [order.rider.name, order.rider.rating && `★ ${order.rider.rating}`].filter(Boolean).join(" · ")}
            </dd></>}
          </dl>
        </div>
      </div>
    </div>
  );
}
