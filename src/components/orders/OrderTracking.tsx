"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BackButton } from "@/components/layout/BackButton";
import { useNow } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";
import { useServerOrder } from "@/lib/store-sync";
import { BankRefunds, CancelButton, CancelledNote, IssueList, ReportIssueButton, SubstitutionApprovals } from "./OrderActions";
import { canCancel, formatOrderDate, itemCount, orderProgress, stepsOf, stepStartedAt, type Order } from "@/lib/orders";
import { orderSlotLabel } from "@/lib/delivery-slot";
import { rupee } from "@/lib/format";
import { apiFetch } from "@/lib/backend";
import { deliveryPoints, type DeliveryPlaces } from "@/lib/live-map";
import { LiveMap } from "@/components/map/LiveMap";
import { BillDetails, LoadingCard, PickupCard, NotFoundCard, OrderLines, OrderShopCard, ReorderButton, StatusBadge, useOrder } from "./shared";
import { RateOrderButton } from "@/components/reviews/RateOrder";
import { ReceiptButton } from "./ReceiptButton";
import { TogetherCard } from "@/components/together/TogetherCard";
import { clockIST, sharesDelivery, waitsForNeighbours } from "@/lib/together";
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
  const live = !p.delivered && !p.cancelled;
  const steps = stepsOf(order);
  // Only orders on the server have a real rider.
  const rider = useRiderNow(order.id, live && p.step >= 2 && order.riderAssigned === true);
  const minutes = rider?.etaMinutes ?? Math.max(1, Math.ceil(p.secondsLeft / 60));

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
        <StatusBadge progress={p} order={order} />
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
            <b className="block text-xl">{t(steps[3].label)} 🎉</b>
            <span className="text-sm opacity-90">{t(order.pickup ? "Thank you for shopping with us!" : "Your order reached you. Thanks for shopping with Pakkinti Basket.")}</span>
          </>
        ) : (
          <div className="flex items-end justify-between gap-4">
            <div>
              {waitsForNeighbours(order, now) ? (
                <>
                  <span className="text-sm opacity-90">{t("Waiting for your neighbours")}</span>
                  <b className="block text-2xl">{t("Open until {time}", { time: clockIST(order.together!.closesAt) })}</b>
                  <span className="text-sm opacity-90">{t("We pack and deliver after that.")}</span>
                </>
              ) : order.pickup ? (
                <>
                  <b className="block text-2xl">{t(steps[p.step].label)}</b>
                  <span className="text-sm opacity-90">
                    {order.slot && p.step < 2 ? `${t("Collection time")}: ${orderSlotLabel(order.slot, now, t)}` : t(p.step < 2 ? "We send you a message when you can come" : steps[p.step].note)}
                  </span>
                </>
              ) : order.shop && p.step < 2 ? (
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
                  <span className="text-sm opacity-90">{t(steps[p.step].note)}</span>
                </>
              ) : (
                <>
                  <span className="text-sm opacity-90">{t("Estimated time")}</span>
                  <b className="block text-3xl">{t("About {n} min", { n: minutes })}</b>
                  <span className="text-sm opacity-90">{t(steps[p.step].note)}</span>
                </>
              )}
            </div>
            <span className="text-5xl" aria-hidden>
              {order.pickup ? "🏪" : p.step >= 2 ? "🛵" : "🛍️"}
            </span>
          </div>
        )}
      </section>

      {order.pickup ? !p.cancelled && <PickupCard order={order} code={live ? order.deliveryCode : undefined} /> : <OrderShopCard order={order} />}

      {live && order.deliveryCode && !order.pickup && (
        <section className="mt-4 flex items-center justify-between gap-4 rounded-2xl border-[1.5px] border-kart-green bg-kart-mint p-4">
          <div>
            <b className="block">{t("Delivery code")}</b>
            <span className="text-sm text-kart-muted">{t("Tell this code to the rider only when you get your order.")}</span>
          </div>
          <span className="text-3xl font-extrabold tracking-[0.2em] text-kart-green-deep tabular-nums">{order.deliveryCode}</span>
        </section>
      )}

      <TogetherCard order={order} now={now} />

      <SubstitutionApprovals order={order} />

      {order.forOther && live && (
        <div className="mt-4">
          <ShareWithParents name={order.forOther.name} phone={order.forOther.phone} orderId={order.id} hidePrices={order.forOther.hidePrices} />
        </div>
      )}

      {rider && <RiderMap data={rider} />}

      {/* Steps */}
      <ol className="mt-4 rounded-2xl border border-kart-line bg-white p-4">
        {steps.map((s, i) => {
          const done = !p.cancelled && i <= p.step;
          const current = live && i === p.step;
          return (
            <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
              {i < steps.length - 1 && (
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
      {order.pickup ? null : !p.cancelled && order.riderAssigned === false ? (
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
        {!order.pickup && (
          <>
            <b className="block">{t("Delivering to")}</b>
            <span className="text-kart-muted">{order.address}</span>
          </>
        )}
        {order.note && <span className="mt-1 block">📝 {order.note}</span>}
        <b className={order.pickup ? "block" : "mt-3 block"}>{t("Payment")}</b>
        <span className="text-kart-muted">{t(order.payment)}</span>
      </section>

      <IssueList order={order} />
      <BankRefunds order={order} />

      <h2 className="mt-6 mb-2 text-lg font-bold">{t("Items")}</h2>
      <OrderLines order={order} />
      <div className="mt-4">
        <BillDetails order={order} />
      </div>

      {live && sharesDelivery(order) && p.step < 2 && (
        <p className="mt-5 text-sm text-kart-muted">{t("Your neighbours share this delivery, so it can't be cancelled here any more. Please call the store if something is wrong.")}</p>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        {canCancel(p) && !sharesDelivery(order) && <CancelButton order={order} />}
        <RateOrderButton order={order} />
        <ReceiptButton order={order} />
        <ReportIssueButton order={order} />
        {!live && <ReorderButton order={order} />}
        <Link
          href={`/account/complaints?order=${encodeURIComponent(order.id)}`}
          className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold hover:bg-kart-mint"
        >
          {t("Get help with this order")}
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

type RiderNow = DeliveryPlaces & { assigned: boolean; etaMinutes: number | null };

/** The rider's live position while the order is on the way. null when there is nothing to show. */
function useRiderNow(id: string, active: boolean) {
  const [now, setNow] = useState<RiderNow | null>(null);
  useEffect(() => {
    if (!active) return;
    let stop = false;
    const pull = async () => {
      const r = await apiFetch<RiderNow>(`/api/orders/${encodeURIComponent(id)}/rider`);
      if (stop) return;
      if (r.ok) setNow(r.data);
      else if (r.status === 401 || r.status === 404) setNow(null); // offline for a moment: keep the last picture
    };
    void pull();
    const timer = setInterval(pull, 10_000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [id, active]);
  return active && now?.assigned ? now : null;
}

function RiderMap({ data }: { data: RiderNow }) {
  const t = useT();
  const points = useMemo(() => deliveryPoints(data, t), [data, t]);
  return (
    <section className="mt-4" aria-label={t("Rider on the map")}>
      <LiveMap points={points} />
      <p className="mt-1.5 px-1 text-xs text-kart-muted">
        {!data.location && `${t("The rider's phone isn't sending its location right now.")} `}
        {data.drop && !data.drop.exact && t("Your house isn't marked on the map, so it shows the middle of your area.")}
      </p>
    </section>
  );
}
