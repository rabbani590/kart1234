"use client";

import { useState } from "react";
import { rupee } from "@/lib/format";
import { itemCount, RIDE_MINUTES, type Dispatch, type Order } from "@/lib/orders";
import { isBagReady, isCashOrder, mapsLink, riderStage, STORE, type RiderAccount } from "@/lib/rider";
import { useNow, useOrders } from "@/lib/store/orders";
import { useOrderStatus, type StoreStatus } from "@/lib/store/order-status";

const STEPS = ["Accept", "Store", "Pick up", "Deliver"];
const stepIndex = { assigned: 0, accepted: 1, "at-store": 2, picked: 3, arrived: 3, delivered: 4, cancelled: 0 } as const;

export function RiderJob({ id, rider, onBack }: { id: string; rider: RiderAccount; onBack: () => void }) {
  const order = useOrders((s) => s.orders.find((o) => o.id === id));
  if (!order?.dispatch || order.dispatch.riderId !== rider.id) {
    return (
      <div className="mt-6 rounded-3xl bg-white p-8 text-center">
        <b className="block text-lg">This delivery is no longer yours</b>
        <Back onBack={onBack} />
      </div>
    );
  }
  return <Job order={order} rider={rider} onBack={onBack} />;
}

function Back({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" onClick={onBack} className="mt-4 rounded-xl bg-white px-4 py-2.5 text-sm font-bold hover:bg-kart-mint">
      ← Deliveries
    </button>
  );
}

function Job({ order, rider, onBack }: { order: Order; rider: RiderAccount; onBack: () => void }) {
  const updateOrder = useOrders((s) => s.updateOrder);
  const setStatus = useOrderStatus((s) => s.setStatus);
  const now = useNow();
  const stage = riderStage(order);
  const d = order.dispatch!;
  const f = order.fulfilment;

  // Rider steps also keep the admin panel's order status in step.
  const patch = (fn: (o: Order) => Order, status?: StoreStatus) => {
    updateOrder(order.id, fn);
    if (status) setStatus(order.id, status, rider.name);
  };
  const setDispatch = (change: Partial<Dispatch>, status?: StoreStatus) =>
    patch((o) => ({ ...o, dispatch: { ...o.dispatch!, ...change } }), status);

  const rideFraction = f?.handedAt && now ? Math.min(1, (now - f.handedAt) / (RIDE_MINUTES * 60_000)) : 0;

  return (
    <>
      <Back onBack={onBack} />

      <section className="mt-3 rounded-2xl bg-white p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h1 className="text-2xl font-extrabold">#{order.id}</h1>
          <b className="text-kart-green-dark">{rupee(d.payout + (order.tip ?? 0))}</b>
        </div>
        <p className="text-sm text-kart-muted">
          {itemCount(order)} items · {f?.bags ?? 1} bag{(f?.bags ?? 1) > 1 ? "s" : ""} · {d.distanceKm} km
          {order.tip ? ` · tip ${rupee(order.tip)}` : ""}
        </p>
        <ol className="mt-3 grid grid-cols-4 gap-1 text-center text-[11px] font-bold">
          {STEPS.map((s, i) => {
            const done = i < stepIndex[stage];
            const cur = i === stepIndex[stage];
            return (
              <li key={s}>
                <span
                  className={`mb-1 block h-1.5 rounded-full ${done ? "bg-kart-green" : cur ? "bg-kart-lime" : "bg-kart-line"}`}
                />
                <span className={done || cur ? "text-kart-ink" : "text-kart-muted"}>{s}</span>
              </li>
            );
          })}
        </ol>
      </section>

      {stage === "cancelled" && (
        <p className="mt-4 rounded-2xl bg-red-50 p-4 font-semibold text-red-700">
          This order was cancelled. Don&apos;t pick it up. If you already have the bag, return it to the store.
        </p>
      )}

      {stage === "delivered" && (
        <div className="mt-4 rounded-3xl bg-kart-green p-6 text-center text-white">
          <div className="text-5xl">🎉</div>
          <b className="mt-1 block text-xl">Delivered</b>
          <span className="text-sm opacity-90">You earned {rupee(d.payout + (order.tip ?? 0))} on this trip</span>
        </div>
      )}

      {(stage === "assigned" || stage === "accepted") && (
        <Place
          title="Pick up from"
          name={STORE.name}
          address={STORE.address}
          link={`https://www.google.com/maps/search/?api=1&query=${STORE.lat},${STORE.lng}`}
        />
      )}
      {(stage === "at-store" || stage === "picked" || stage === "arrived") && (
        <Place title="Deliver to" name={order.address.split("·")[0].trim()} address={order.address} link={mapsLink(order.address)} />
      )}

      {(stage === "picked" || stage === "arrived") && <RiderMap fraction={stage === "arrived" ? 1 : rideFraction} />}

      {isCashOrder(order) && stage !== "delivered" && stage !== "cancelled" && (
        <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm font-bold text-amber-800">💵 Cash order: collect {rupee(order.total)}</p>
      )}

      {/* Bottom action */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-kart-line bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-xl">
          {stage === "assigned" && (
            <Action onClick={() => setDispatch({ acceptedAt: Date.now() })}>Accept order</Action>
          )}
          {stage === "accepted" && (
            <Action onClick={() => setDispatch({ reachedStoreAt: Date.now() })}>I&apos;m at the store</Action>
          )}
          {stage === "at-store" &&
            (isBagReady(order, now) ? (
              <Action
                onClick={() =>
                  patch((o) => ({ ...o, fulfilment: { ...o.fulfilment!, handedAt: Date.now() } }), "out")
                }
              >
                Picked up {f?.bags ?? 1} bag{(f?.bags ?? 1) > 1 ? "s" : ""} · start trip
              </Action>
            ) : (
              <p className="py-3 text-center font-semibold text-kart-muted">
                ⏳ {f?.packer && f.packer !== "Kart store" ? `${f.packer} is packing` : "Packing"} the order…
              </p>
            ))}
          {stage === "picked" && (
            <Action onClick={() => setDispatch({ arrivedAt: Date.now() })}>I&apos;ve arrived at the door</Action>
          )}
          {stage === "arrived" && (
            <OtpForm
              order={order}
              onDone={() =>
                patch(
                  (o) => ({
                    ...o,
                    fulfilment: { ...o.fulfilment!, deliveredAt: Date.now() },
                    dispatch: { ...o.dispatch!, ...(isCashOrder(o) ? { cashCollected: o.total } : {}) },
                  }),
                  "delivered",
                )
              }
            />
          )}
          {(stage === "delivered" || stage === "cancelled") && <Action onClick={onBack}>Back to deliveries</Action>}
        </div>
      </div>
    </>
  );
}

function Action({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-xl bg-kart-green py-4 text-lg font-bold text-white hover:bg-kart-green-dark"
    >
      {children}
    </button>
  );
}

function Place({ title, name, address, link }: { title: string; name: string; address: string; link: string }) {
  return (
    <section className="mt-3 rounded-2xl bg-white p-4">
      <span className="text-xs font-bold text-kart-muted uppercase">{title}</span>
      <b className="block">{name}</b>
      <p className="text-sm text-kart-muted">{address}</p>
      <a
        href={link}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex items-center gap-2 rounded-xl border-[1.5px] border-kart-green bg-kart-mint px-4 py-2.5 text-sm font-bold text-kart-green-dark"
      >
        🧭 Navigate in Google Maps
      </a>
    </section>
  );
}

function OtpForm({ order, onDone }: { order: Order; onDone: () => void }) {
  const [otp, setOtp] = useState("");
  const [cash, setCash] = useState(false);
  const [error, setError] = useState("");
  const needCash = isCashOrder(order);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (otp !== order.otp) return setError("Wrong OTP. Ask the customer to read it from their Kart app.");
        onDone();
      }}
    >
      <label htmlFor="otp" className="text-sm font-bold">
        Customer&apos;s delivery OTP
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="otp"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          value={otp}
          onChange={(e) => {
            setOtp(e.target.value.replace(/\D/g, ""));
            setError("");
          }}
          placeholder="••••"
          className="w-32 rounded-xl border-[1.5px] border-kart-line px-3 py-3 text-center text-2xl tracking-[0.4em] outline-none focus:border-kart-green"
        />
        <button
          type="submit"
          disabled={otp.length !== 4 || (needCash && !cash)}
          className="flex-1 rounded-xl bg-kart-green py-3 text-lg font-bold text-white hover:bg-kart-green-dark disabled:bg-kart-line disabled:text-kart-muted"
        >
          Complete delivery
        </button>
      </div>
      {needCash && (
        <label className="mt-2 flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={cash} onChange={(e) => setCash(e.target.checked)} className="h-5 w-5 accent-kart-green" />
          I collected {rupee(order.total)} in cash
        </label>
      )}
      {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      <p className="mt-1 text-xs text-kart-muted">Demo: the customer sees the OTP on their order tracking page.</p>
    </form>
  );
}

// Simple route drawing: store → customer, the rider moving along it.
export function RiderMap({ fraction }: { fraction: number }) {
  const f = Math.max(0, Math.min(1, fraction));
  const u = 1 - f;
  const x = u * u * 40 + 2 * u * f * 300 + f * f * 560;
  const y = u * u * 130 + 2 * u * f * 10 + f * f * 60;
  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-kart-line bg-white">
      <svg viewBox="0 0 600 170" className="block h-44 w-full" role="img" aria-label="Route from the store to the customer">
        <defs>
          <pattern id="rgrid" width="34" height="34" patternUnits="userSpaceOnUse">
            <path d="M34 0H0V34" fill="none" stroke="#E3EBE6" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="600" height="170" fill="url(#rgrid)" />
        <path d="M40 130 Q300 10 560 60" fill="none" stroke="#D2F0DE" strokeWidth="12" strokeLinecap="round" />
        <path d="M40 130 Q300 10 560 60" fill="none" stroke="#0E9F4F" strokeWidth="4" strokeDasharray="8 8" />
        <text x="40" y="137" textAnchor="middle" fontSize="24">🏪</text>
        <text x="40" y="160" textAnchor="middle" fontSize="12" fill="#5F7268">Store</text>
        <text x="560" y="67" textAnchor="middle" fontSize="24">🏠</text>
        <text x="560" y="92" textAnchor="middle" fontSize="12" fill="#5F7268">Customer</text>
        <g style={{ transition: "transform 1s linear" }} transform={`translate(${x} ${y})`}>
          <circle r="20" fill="#0E9F4F" opacity="0.18" />
          <text y="8" textAnchor="middle" fontSize="24">🛵</text>
        </g>
      </svg>
      <p className="border-t border-kart-line px-4 py-2 text-sm font-semibold">
        {f >= 1 ? "You're at the customer's location" : `About ${Math.max(1, Math.ceil((1 - f) * RIDE_MINUTES))} min to the customer`}
      </p>
    </div>
  );
}
