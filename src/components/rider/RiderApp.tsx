"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { rupee } from "@/lib/format";
import { itemCount, type Order } from "@/lib/orders";
import { earningsOf, RIDER_ACCOUNTS, riderStage, type RiderAccount } from "@/lib/rider";
import { useNow, useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { useRiderSession } from "@/lib/store/rider";
import { RiderJob } from "./RiderJob";

const subscribeSession = (cb: () => void) => useRiderSession.persist.onFinishHydration(cb);
const sessionLoaded = () => useRiderSession.persist.hasHydrated();

type Tab = "jobs" | "earnings";

// Delivery rider app. Like the packer screen, it covers the shop's header and tab bar.
// Built for phones: big buttons, one job at a time.
export function RiderApp() {
  const ready = useSyncExternalStore(subscribeSession, sessionLoaded, () => false);
  const ordersReady = useOrdersHydrated();
  const rider = useRiderSession((s) => s.rider);
  const online = useRiderSession((s) => s.online);
  const setOnline = useRiderSession((s) => s.setOnline);
  const signOut = useRiderSession((s) => s.signOut);
  const [tab, setTab] = useState<Tab>("jobs");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    void useRiderSession.persist.rehydrate();
    // Rider and shop are often open side by side in two tabs: follow sign-ins there too.
    const onStorage = (e: StorageEvent) => e.key === "kart-rider" && void useRiderSession.persist.rehydrate();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <div className="fixed inset-0 z-[65] overflow-y-auto bg-kart-offwhite text-kart-ink">
      <header className="sticky top-0 z-10 flex items-center gap-3 bg-kart-ink px-4 py-3 text-white">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-kart-lime text-lg" aria-hidden>
          🛵
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <b className="block">Kart Rider</b>
          <span className="text-xs opacity-80">{rider ? `${rider.name} · ${rider.id}` : "Vuyyuru dark store"}</span>
        </div>
        {rider ? (
          <button
            type="button"
            role="switch"
            aria-checked={online}
            onClick={() => setOnline(!online)}
            className={`flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold ${
              online ? "bg-kart-green text-white" : "bg-white/15 text-white"
            }`}
          >
            <span className={`h-2.5 w-2.5 rounded-full ${online ? "bg-kart-lime" : "bg-white/50"}`} />
            {online ? "Online" : "Offline"}
          </button>
        ) : (
          <Link href="/" className="rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20">
            Shop
          </Link>
        )}
      </header>

      <div className="mx-auto w-full max-w-xl px-4 pt-4 pb-32">
        {!ready || !ordersReady ? (
          <div className="mt-6 h-64 animate-pulse rounded-3xl bg-white" />
        ) : !rider ? (
          <RiderLogin />
        ) : openId ? (
          <RiderJob id={openId} rider={rider} onBack={() => setOpenId(null)} />
        ) : tab === "jobs" ? (
          <Jobs rider={rider} online={online} onOpen={setOpenId} />
        ) : (
          <Earnings rider={rider} onSignOut={signOut} />
        )}
      </div>

      {rider && !openId && (
        <nav
          aria-label="Rider"
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-2 border-t border-kart-line bg-white pb-[env(safe-area-inset-bottom)]"
        >
          {(
            [
              ["jobs", "Deliveries", "📦"],
              ["earnings", "Earnings", "💰"],
            ] as const
          ).map(([key, label, icon]) => (
            <button
              key={key}
              type="button"
              aria-current={tab === key ? "page" : undefined}
              onClick={() => setTab(key)}
              className={`flex flex-col items-center py-2.5 text-xs font-bold ${tab === key ? "text-kart-green" : "text-kart-muted"}`}
            >
              <span className="text-xl" aria-hidden>
                {icon}
              </span>
              {label}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

function RiderLogin() {
  const signIn = useRiderSession((s) => s.signIn);
  const [id, setId] = useState(RIDER_ACCOUNTS[0].id);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!signIn(id, pin)) setError("Rider ID or PIN is wrong. Try again.");
      }}
      className="mx-auto mt-6 max-w-sm rounded-3xl border border-kart-line bg-white p-6"
    >
      <div className="text-5xl">🛵</div>
      <h1 className="mt-2 text-2xl font-extrabold">Start delivering</h1>
      <p className="mt-1 text-sm text-kart-muted">
        Sign in and go online. New orders from the shop are assigned to you, and you deliver them with the customer&apos;s OTP.
      </p>
      <p className="mt-5 text-sm font-bold">Rider</p>
      <div className="mt-1.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Rider">
        {RIDER_ACCOUNTS.map((r) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={id === r.id}
            onClick={() => setId(r.id)}
            className={`rounded-xl border-[1.5px] px-2 py-2.5 text-sm font-bold ${
              id === r.id ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line"
            }`}
          >
            {r.name.split(" ")[0]}
            <span className="block text-xs font-semibold text-kart-muted">{r.id}</span>
          </button>
        ))}
      </div>
      <label className="mt-4 block text-sm font-bold" htmlFor="rider-pin">
        PIN
      </label>
      <input
        id="rider-pin"
        type="password"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={4}
        value={pin}
        onChange={(e) => {
          setPin(e.target.value.replace(/\D/g, ""));
          setError("");
        }}
        className="mt-1.5 w-full rounded-xl border-[1.5px] border-kart-line px-4 py-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-kart-green"
        placeholder="••••"
      />
      {error && <p className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      <button
        type="submit"
        disabled={pin.length !== 4}
        className="mt-5 w-full rounded-xl bg-kart-green py-3.5 text-lg font-bold text-white hover:bg-kart-green-dark disabled:opacity-50"
      >
        Sign in and go online
      </button>
      <p className="mt-3 text-center text-xs text-kart-muted">Demo PIN for every rider: 1234</p>
    </form>
  );
}

const STAGE_LABEL: Record<ReturnType<typeof riderStage>, string> = {
  assigned: "New · accept it",
  accepted: "Go to store",
  "at-store": "At store",
  picked: "On the way",
  arrived: "At the door",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const mine = (orders: Order[], rider: RiderAccount) => orders.filter((o) => o.dispatch?.riderId === rider.id);

function Jobs({ rider, online, onOpen }: { rider: RiderAccount; online: boolean; onOpen: (id: string) => void }) {
  const orders = useOrders((s) => s.orders);
  const now = useNow();
  const all = mine(orders, rider);
  const active = all.filter((o) => !["delivered", "cancelled"].includes(riderStage(o))).sort((a, b) => a.placedAt - b.placedAt);
  // A cancelled trip stays on the list for 30 minutes so the rider sees why it went.
  const cancelled = all.filter((o) => o.cancelledAt && now - o.cancelledAt < 30 * 60_000);
  const today = earningsOf(all.filter((o) => riderStage(o) === "delivered" && sameDay(o.fulfilment?.deliveredAt, now)));

  return (
    <>
      <section className="grid grid-cols-3 gap-2 rounded-2xl bg-white p-3 text-center">
        <Stat label="Today" value={rupee(today.total)} />
        <Stat label="Trips" value={String(today.count)} />
        <Stat label="Cash in hand" value={rupee(today.cash)} />
      </section>

      {!online && (
        <p className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">
          You are offline. Go online (top right) to get new orders.
        </p>
      )}

      <h1 className="mt-5 mb-2 text-lg font-extrabold">Your deliveries</h1>
      {active.length === 0 ? (
        <div className="rounded-3xl bg-white px-6 py-10 text-center">
          <div className="text-5xl">🛵</div>
          <b className="mt-2 block">{online ? "Waiting for orders…" : "No deliveries"}</b>
          <p className="mt-1 text-sm text-kart-muted">
            {online
              ? "Orders placed in the shop while you are online come straight to you. Open the shop in another tab and place one."
              : "Go online to start."}
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {active.map((o) => (
            <JobCard key={o.id} order={o} onOpen={() => onOpen(o.id)} />
          ))}
        </ul>
      )}

      {cancelled.length > 0 && (
        <ul className="mt-4 grid gap-2">
          {cancelled.map((o) => (
            <li key={o.id} className="rounded-2xl border border-red-100 bg-red-50 p-3 text-sm font-semibold text-red-700">
              #{o.id} was cancelled by the {o.cancel?.by === "store" ? "store" : "customer"}. No need to go.
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function JobCard({ order, onOpen }: { order: Order; onOpen: () => void }) {
  const stage = riderStage(order);
  const d = order.dispatch!;
  const isNew = stage === "assigned";
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={`w-full rounded-2xl border-2 bg-white p-4 text-left ${isNew ? "animate-pulse border-kart-green" : "border-transparent"}`}
      >
        <div className="flex items-center justify-between gap-2">
          <b className="text-lg">#{order.id}</b>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-bold ${isNew ? "bg-kart-green text-white" : "bg-kart-mint text-kart-green-dark"}`}
          >
            {STAGE_LABEL[stage]}
          </span>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-kart-muted">{order.address}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
          <span>📦 {itemCount(order)} items</span>
          <span>📍 {d.distanceKm} km</span>
          <span className="text-kart-green-dark">💰 {rupee(d.payout + (order.tip ?? 0))}</span>
          {/on delivery/i.test(order.payment) && <span className="text-amber-700">💵 Collect {rupee(order.total)}</span>}
        </div>
      </button>
    </li>
  );
}

function Earnings({ rider, onSignOut }: { rider: RiderAccount; onSignOut: () => void }) {
  const orders = useOrders((s) => s.orders);
  const now = useNow();
  const done = mine(orders, rider)
    .filter((o) => riderStage(o) === "delivered")
    .sort((a, b) => (b.fulfilment?.deliveredAt ?? 0) - (a.fulfilment?.deliveredAt ?? 0));
  const today = earningsOf(done.filter((o) => sameDay(o.fulfilment?.deliveredAt, now)));
  const all = earningsOf(done);

  return (
    <>
      <section className="rounded-3xl bg-kart-green p-5 text-white">
        <span className="text-sm opacity-90">Today&apos;s earnings</span>
        <b className="block text-4xl">{rupee(today.total)}</b>
        <span className="text-sm opacity-90">
          {today.count} trips · {today.km} km · tips {rupee(today.tips)}
        </span>
      </section>

      <section className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-white p-4">
          <span className="text-xs font-semibold text-kart-muted uppercase">Cash to deposit</span>
          <b className="block text-xl">{rupee(today.cash)}</b>
          <span className="text-xs text-kart-muted">Hand this in at the store</span>
        </div>
        <div className="rounded-2xl bg-white p-4">
          <span className="text-xs font-semibold text-kart-muted uppercase">All time</span>
          <b className="block text-xl">{rupee(all.total)}</b>
          <span className="text-xs text-kart-muted">{all.count} trips</span>
        </div>
      </section>

      <p className="mt-3 rounded-2xl bg-white p-4 text-sm text-kart-muted">
        Pay per trip: ₹25 base + ₹6 per km, plus 100% of the customer&apos;s tip.
      </p>

      <h2 className="mt-5 mb-2 font-extrabold">Trips</h2>
      {done.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-kart-muted">No deliveries yet.</p>
      ) : (
        <ul className="rounded-2xl bg-white px-4">
          {done.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 border-b border-kart-line py-3 text-sm last:border-0">
              <div className="min-w-0">
                <b className="block">#{o.id}</b>
                <span className="text-kart-muted">
                  {new Date(o.fulfilment!.deliveredAt!).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  · {o.dispatch!.distanceKm} km{o.tip ? ` · tip ${rupee(o.tip)}` : ""}
                </span>
              </div>
              <b className="text-kart-green-dark">{rupee(o.dispatch!.payout + (o.tip ?? 0))}</b>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={onSignOut}
        className="mt-6 w-full rounded-xl border border-kart-line bg-white py-3 font-bold text-red-700 hover:bg-red-50"
      >
        Sign out
      </button>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="block text-[11px] font-semibold text-kart-muted uppercase">{label}</span>
      <b className="text-lg">{value}</b>
    </div>
  );
}

function sameDay(ms: number | undefined, now: number) {
  if (!ms || !now) return false;
  return new Date(ms).toDateString() === new Date(now).toDateString();
}
