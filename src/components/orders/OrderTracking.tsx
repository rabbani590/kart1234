"use client";

import Link from "next/link";
import { BackButton } from "@/components/layout/BackButton";
import { useNow } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";
import { useServerOrder } from "@/lib/store-sync";
import { CancelButton, CancelledNote, IssueList, ReportIssueButton, SubstitutionApprovals } from "./OrderActions";
import { canCancel, formatOrderDate, itemCount, orderProgress, ORDER_STEPS, stepStartedAt, type Order } from "@/lib/orders";
import { orderSlotLabel } from "@/lib/delivery-slot";
import { rupee } from "@/lib/format";
import { BillDetails, LoadingCard, NotFoundCard, OrderLines, OrderShopCard, ReorderButton, StatusBadge, useOrder } from "./shared";
import { useT } from "@/lib/i18n";
import { ShareWithParents } from "@/components/easy/ShareWithParents";

export function OrderTracking({ id }: { id: string }) {
  const order = useOrder(id);
  const now = useNow();
  const loggedIn = useUser((s) => !!s.user);
  // Orders the store handles: keep the status in step with what the store sets.
  useServerOrder(id, loggedIn && !!order?.fulfilment && !order.cancelledAt && (!order.fulfilment.deliveredAt || !!order.issues?.some((i) => i.status === "review")));
  if (order === undefined || !now) return <LoadingCard />;
  if (order === null) return <NotFoundCard />;
  return <Tracking order={order} now={now} />;
}

// A local shop packs it, and it may not be groceries.
const SHOP_NOTES: Record<string, string> = { packed: "The shop is getting your order ready", delivered: "Enjoy your order!" };

function Tracking({ order, now }: { order: Order; now: number }) {
  const t = useT();
  const p = orderProgress(order, now);
  const mm = Math.floor(p.secondsLeft / 60);
  const ss = String(p.secondsLeft % 60).padStart(2, "0");
  const live = !p.delivered && !p.cancelled;

  return (
    <div className="mx-auto mt-5 max-w-3xl pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-3">
          <BackButton fallback="/account/orders" label="Back to my orders" />
          <div>
          <h1 className="text-2xl font-extrabold">{t("Track order")}</h1>
          <p className="text-sm text-kart-muted">
            #{order.id} · {formatOrderDate(order.placedAt)} · {t(itemCount(order) > 1 ? "{n} items" : "{n} item", { n: itemCount(order) })} ·{" "}
            {rupee(order.total)}
          </p>
          </div>
        </div>
        <StatusBadge progress={p} />
      </div>

      {/* ETA banner */}
      <section
        className={`mt-4 overflow-hidden rounded-3xl p-5 text-white ${p.cancelled ? "bg-kart-muted" : "bg-kart-green"}`}
        aria-live="polite"
      >
        {p.cancelled ? (
          <>
            <b className="block text-xl">{t("Order cancelled")}</b>
            <span className="text-sm opacity-90">
              <CancelledNote order={order} />
            </span>
          </>
        ) : p.delivered ? (
          <>
            <b className="block text-xl">{t("Delivered")} 🎉</b>
            <span className="text-sm opacity-90">{t("Your order reached you. Thanks for shopping with Pakkinti Basket.")}</span>
          </>
        ) : (
          <div className="flex items-end justify-between gap-4">
            <div>
              {order.shop && p.step < 2 ? (
                // Cooking or packing takes a shop as long as it takes: no countdown until the rider has it.
                <>
                  <b className="block text-xl">{t("{shop} is getting your order ready", { shop: order.shop.name })}</b>
                  <span className="text-sm opacity-90">{t("Arrives in about {n} minutes", { n: Math.ceil(p.secondsLeft / 60) })}</span>
                </>
              ) : order.slot && p.step < 2 ? (
                // Booked for later: the time they picked, not a countdown.
                <>
                  <span className="text-sm opacity-90">{t("Delivery time")}</span>
                  <b className="block text-2xl">{orderSlotLabel(order.slot, now, t)}</b>
                  <span className="text-sm opacity-90">{t(ORDER_STEPS[p.step].note)}</span>
                </>
              ) : (
                <>
                  <span className="text-sm opacity-90">{t("Arriving in")}</span>
                  <b className="block text-4xl tabular-nums">
                    {mm}:{ss} <span className="text-lg font-semibold">{t("min")}</span>
                  </b>
                  <span className="text-sm opacity-90">{t(ORDER_STEPS[p.step].note)}</span>
                </>
              )}
            </div>
            <span className="text-5xl" aria-hidden>
              {p.step >= 2 ? "🛵" : "🛍️"}
            </span>
          </div>
        )}
      </section>

      <OrderShopCard order={order} />

      {live && order.deliveryCode && (
        <section className="mt-4 flex items-center justify-between gap-4 rounded-2xl border-[1.5px] border-kart-green bg-kart-mint p-4">
          <div>
            <b className="block">{t("Delivery code")}</b>
            <span className="text-sm text-kart-muted">{t("Tell this code to the rider only when you get your order.")}</span>
          </div>
          <span className="text-3xl font-extrabold tracking-[0.2em] text-kart-green-deep tabular-nums">{order.deliveryCode}</span>
        </section>
      )}

      <SubstitutionApprovals order={order} />

      {order.forOther && live && (
        <div className="mt-4">
          <ShareWithParents name={order.forOther.name} phone={order.forOther.phone} orderId={order.id} hidePrices={order.forOther.hidePrices} />
        </div>
      )}

      {/* Mock map: store → home with the rider moving along the route */}
      {live && <RouteMap from={order.shop?.name} fraction={p.step >= 2 ? (p.fraction * 10 - 3) / 7 : 0} />}

      {/* Steps */}
      <ol className="mt-4 rounded-2xl border border-kart-line bg-white p-4">
        {ORDER_STEPS.map((s, i) => {
          const done = !p.cancelled && i <= p.step;
          const current = live && i === p.step;
          return (
            <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
              {i < ORDER_STEPS.length - 1 && (
                <span
                  className={`absolute top-7 left-[13px] h-[calc(100%-24px)] w-0.5 ${
                    !p.cancelled && i < p.step ? "bg-kart-green" : "bg-kart-line"
                  }`}
                />
              )}
              <span
                className={`relative grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  done ? "bg-kart-green text-white" : "bg-kart-line text-kart-muted"
                } ${current ? "ring-4 ring-kart-mint-2" : ""}`}
              >
                {done ? "✓" : i + 1}
              </span>
              <div>
                <b className={done ? "" : "text-kart-muted"}>{t(s.label)}</b>
                <p className="text-sm text-kart-muted">
                  {done
                    ? new Date(stepStartedAt(order, i)).toLocaleTimeString("en-IN", {
                        hour: "numeric",
                        minute: "2-digit",
                      })
                    : t((order.shop && SHOP_NOTES[s.key]) || s.note)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Rider */}
      {!p.cancelled && order.riderAssigned === false ? (
        // Orders from the server name a rider only once a real one has taken the order.
        !p.delivered && (
          <section className="mt-4 flex items-center gap-3 rounded-2xl border border-kart-line bg-white p-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-kart-mint text-2xl">🛵</span>
            <p className="text-sm text-kart-muted">{t("Your rider's name and phone number will show here.")}</p>
          </section>
        )
      ) : !p.cancelled && (
        <section className="mt-4 flex items-center gap-3 rounded-2xl border border-kart-line bg-white p-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-kart-mint text-2xl">🧑‍✈️</span>
          <div className="min-w-0 flex-1">
            <b className="block">{order.rider.name}</b>
            <span className="text-sm text-kart-muted">
              {[order.rider.rating && `★ ${order.rider.rating}`, order.rider.vehicle].filter(Boolean).join(" · ")}
            </span>
            <p className="text-xs text-kart-muted">
              {t(p.step >= 2 ? "Your delivery partner" : "Will pick up your order once packed")}
            </p>
          </div>
          {live && (
            <a
              href={`tel:${order.rider.phone.replace(/\s/g, "")}`}
              className="rounded-xl border-[1.5px] border-kart-green bg-kart-mint px-4 py-2 text-sm font-bold text-kart-green hover:bg-kart-green hover:text-white"
            >
              {t("Call")}
            </a>
          )}
        </section>
      )}

      <section className="mt-4 rounded-2xl border border-kart-line bg-white p-4 text-sm">
        <b className="block">{t("Delivering to")}</b>
        <span className="text-kart-muted">{order.address}</span>
        {order.note && <span className="mt-1 block">📝 {order.note}</span>}
        <b className="mt-3 block">{t("Payment")}</b>
        <span className="text-kart-muted">{t(order.payment)}</span>
      </section>

      <IssueList order={order} />

      <h2 className="mt-6 mb-2 text-lg font-bold">{t("Items")}</h2>
      <OrderLines order={order} />
      <div className="mt-4">
        <BillDetails order={order} />
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {canCancel(p) && <CancelButton order={order} />}
        <ReportIssueButton order={order} />
        {!live && <ReorderButton order={order} />}
        <Link
          href="/help"
          className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint"
        >
          {t("Need help?")}
        </Link>
        <Link
          href="/account/orders"
          className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint"
        >
          {t("All orders")}
        </Link>
      </div>
    </div>
  );
}

function RouteMap({ fraction, from }: { fraction: number; from?: string }) {
  const t = useT();
  const f = Math.max(0, Math.min(1, fraction));
  // Rider position on the quadratic curve store (40,110) → (300,-10) → home (560,110).
  const u = 1 - f;
  const x = u * u * 40 + 2 * u * f * 300 + f * f * 560;
  const y = u * u * 110 + 2 * u * f * -10 + f * f * 110;
  return (
    <div className="mt-4 overflow-hidden rounded-3xl border border-kart-line bg-kart-offwhite">
      <svg viewBox="0 0 600 160" className="block h-40 w-full" role="img" aria-label={t("Rider route from store to your home")}>
        <defs>
          <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
            <path d="M30 0H0V30" fill="none" stroke="#E3EBE6" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="600" height="160" fill="url(#grid)" />
        <path d="M40 110 Q300 -10 560 110" fill="none" stroke="#D2F0DE" strokeWidth="10" strokeLinecap="round" />
        <path
          d="M40 110 Q300 -10 560 110"
          fill="none"
          stroke="#0E9F4F"
          strokeWidth="4"
          strokeDasharray="8 8"
          strokeLinecap="round"
        />
        <text x="10" y="140" fontSize="12" fill="#5F7268">{from ?? t("Pakkinti Basket store")}</text>
        <text x="40" y="117" textAnchor="middle" fontSize="22">🏪</text>
        <text x="560" y="140" textAnchor="middle" fontSize="12" fill="#5F7268">{t("Home")}</text>
        <text x="560" y="117" textAnchor="middle" fontSize="22">🏠</text>
        <g style={{ transition: "transform 1s linear" }} transform={`translate(${x} ${y})`}>
          <circle r="18" fill="#0E9F4F" opacity="0.15" />
          <text y="8" textAnchor="middle" fontSize="22">🛵</text>
        </g>
      </svg>
    </div>
  );
}
