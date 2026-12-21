"use client";

import Link from "next/link";
import { useOrders, useNow } from "@/lib/store/orders";
import { canCancel, formatOrderDate, itemCount, orderProgress, ORDER_STEPS, stepStartedAt, type Order } from "@/lib/orders";
import { rupee } from "@/lib/format";
import { BillDetails, LoadingCard, NotFoundCard, OrderLines, ReorderButton, StatusBadge, useOrder } from "./shared";
import { useT } from "@/lib/i18n";

export function OrderTracking({ id }: { id: string }) {
  const order = useOrder(id);
  const now = useNow();
  if (order === undefined || !now) return <LoadingCard />;
  if (order === null) return <NotFoundCard />;
  return <Tracking order={order} now={now} />;
}

function Tracking({ order, now }: { order: Order; now: number }) {
  const cancel = useOrders((s) => s.cancelOrder);
  const t = useT();
  const p = orderProgress(order, now);
  const mm = Math.floor(p.secondsLeft / 60);
  const ss = String(p.secondsLeft % 60).padStart(2, "0");
  const live = !p.delivered && !p.cancelled;

  return (
    <div className="mx-auto mt-5 max-w-3xl pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">{t("Track order")}</h1>
          <p className="text-sm text-kart-muted">
            #{order.id} · {formatOrderDate(order.placedAt)} · {t("{n} items", { n: itemCount(order) })} ·{" "}
            {rupee(order.total)}
          </p>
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
            <span className="text-sm opacity-90">{t("Any amount paid online will be refunded in 3 to 5 days.")}</span>
          </>
        ) : p.delivered ? (
          <>
            <b className="block text-xl">{t("Delivered")} 🎉</b>
            <span className="text-sm opacity-90">{t("Your order reached you. Thanks for shopping with Kart.")}</span>
          </>
        ) : p.arrived ? (
          <>
            <b className="block text-xl">{t("Your rider is at your door")} 🛵</b>
            <span className="text-sm opacity-90">{t("Share your delivery OTP to receive the order.")}</span>
          </>
        ) : (
          <div className="flex items-end justify-between gap-4">
            <div>
              <span className="text-sm opacity-90">{t("Arriving in")}</span>
              <b className="block text-4xl tabular-nums">
                {mm}:{ss} <span className="text-lg font-semibold">{t("min")}</span>
              </b>
              <span className="text-sm opacity-90">{t(ORDER_STEPS[p.step].note)}</span>
            </div>
            <span className="text-5xl" aria-hidden>
              {p.step >= 2 ? "🛵" : "🛍️"}
            </span>
          </div>
        )}
      </section>

      {/* Rider-app deliveries end with this code, entered by the rider at the door */}
      {live && order.dispatch && order.otp && (
        <section className="mt-4 flex items-center justify-between gap-3 rounded-2xl border-2 border-dashed border-kart-green bg-kart-mint p-4">
          <div>
            <b className="block">{t("Delivery OTP")}</b>
            <span className="text-sm text-kart-muted">{t("Share it with the rider only when you have your bag.")}</span>
          </div>
          <b className="text-3xl tracking-[0.3em] text-kart-green-dark tabular-nums">{order.otp}</b>
        </section>
      )}

      {/* Mock map: store → home with the rider moving along the route */}
      {live && <RouteMap fraction={p.step >= 2 ? (p.fraction * 10 - 3) / 7 : 0} />}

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
                    : t(s.note)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Rider */}
      {!p.cancelled && (
        <section className="mt-4 flex items-center gap-3 rounded-2xl border border-kart-line bg-white p-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-kart-mint text-2xl">🧑‍✈️</span>
          <div className="min-w-0 flex-1">
            <b className="block">{order.rider.name}</b>
            <span className="text-sm text-kart-muted">
              ★ {order.rider.rating} · {order.rider.vehicle}
            </span>
            <p className="text-xs text-kart-muted">
              {t(riderNote(order, p.step))}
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
        <b className="mt-3 block">{t("Payment")}</b>
        <span className="text-kart-muted">{t(order.payment)}</span>
      </section>

      <h2 className="mt-6 mb-2 text-lg font-bold">{t("Items")}</h2>
      <OrderLines order={order} />
      <div className="mt-4">
        <BillDetails order={order} />
      </div>

      <div className="mt-5 flex flex-wrap gap-3">
        {canCancel(p) && (
          <button
            type="button"
            onClick={() => cancel(order.id)}
            className="rounded-xl border border-kart-line px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50"
          >
            {t("Cancel order")}
          </button>
        )}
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

function RouteMap({ fraction }: { fraction: number }) {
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
        <text x="40" y="140" textAnchor="middle" fontSize="12" fill="#5F7268">{t("Kart store")}</text>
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

// What the rider is doing, from the rider app when one is delivering this order.
function riderNote(order: Order, step: number) {
  const d = order.dispatch;
  if (d?.arrivedAt) return "At your door";
  if (step >= 2) return "Your delivery partner";
  if (d?.reachedStoreAt) return "At the store, picking up your order";
  if (d?.acceptedAt) return "Accepted your order, heading to the store";
  return "Will pick up your order once packed";
}
