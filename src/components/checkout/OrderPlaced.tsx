"use client";

import Link from "next/link";
import { slotLabel } from "@/components/checkout/DeliverySection";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { formatAddress, useCheckout, useMounted } from "@/lib/store/checkout";
import { FeeRows } from "@/components/store/StoreStatus";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { T } from "@/components/i18n/T";
import { ShareWithParents } from "@/components/easy/ShareWithParents";
import { TogetherCard } from "@/components/together/TogetherCard";
import { clockIST, waitsForNeighbours } from "@/lib/together";
import { useNow, useOrders, useOrdersHydrated } from "@/lib/store/orders";

export function OrderPlaced({ id }: { id: string }) {
  const mounted = useMounted();
  const unit = useUnit();
  const order = useCheckout((s) => s.orders[id]);
  useOrdersHydrated();
  const saved = useOrders((s) => s.orders.find((o) => o.id === id));
  const forOther = saved?.forOther;
  const now = useNow();
  const waits = !!saved && waitsForNeighbours(saved, now);
  const t = useT();
  const router = useRouter();
  // The receipt is only on the phone that ordered; the order's own page works everywhere.
  const elsewhere = mounted && !order;
  useEffect(() => {
    if (elsewhere) router.replace(`/order/${id}`);
  }, [elsewhere, id, router]);

  if (!mounted || !order) return <div className="mx-auto my-20 h-64 max-w-xl animate-pulse rounded-3xl bg-kart-offwhite" />;

  const count = order.items.reduce((n, i) => n + i.qty, 0);
  const placedAt = new Date(order.placedAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div className="mx-auto mt-6 mb-12 max-w-xl">
      <div className="rounded-3xl bg-kart-green p-6 text-center text-white">
        <div className="mx-auto grid h-20 w-20 animate-[pop_0.5s_ease-out] place-items-center rounded-full bg-white text-4xl text-kart-green">
          ✓
        </div>
        <h1 className="mt-4 text-2xl font-extrabold">{t("Order placed!")}</h1>
        <p className="mt-1 opacity-90">
          {waits
            ? t("Neighbours can join until {time}. We pack and deliver after that.", { time: clockIST(saved.together!.closesAt) })
            : order.pickup
            ? t("We send you a message when your order is ready to collect.")
            : order.shop
            ? t("{shop} is getting your order ready. It will arrive in about {n} minutes.", { shop: order.shop.name, n: order.shop.etaMinutes })
            : order.slot.kind === "instant"
            ? t("Your groceries are being packed and will arrive in about {n} minutes.", { n: order.etaMinutes ?? 10 })
            : t("We'll deliver {slot}.", { slot: slotLabel(order.slot, t, order.etaMinutes ?? 10) })}
        </p>
        <p className="mt-3 inline-block rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
          {t("Order #{id}", { id: order.id })} · {placedAt}
        </p>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-3xl bg-kart-offwhite p-3.5">
        {order.pickup && (
          <div className="rounded-2xl bg-white p-3.5 text-sm">
            <b className="block text-base">🏪 {t("Collect from")} {order.pickup.name}</b>
            <p className="mt-1 text-kart-muted">{order.pickup.address}</p>
            {order.slot.kind === "scheduled" && <p className="mt-1">🗓 {slotLabel(order.slot, t, order.etaMinutes ?? 10)}</p>}
          </div>
        )}
        {order.address && <div className="rounded-2xl bg-white p-3.5 text-sm">
          <b className="block text-base">📍 {t("Delivering to {label}", { label: t(order.address.label) })}</b>
          <p className="mt-1">
            {order.address.name} · +91 {order.address.phone}
          </p>
          <p className="text-kart-muted">{formatAddress(order.address)}</p>
        </div>}

        {waits && <div className="[&>section]:mt-0"><TogetherCard order={saved} now={now} /></div>}

        {forOther && <ShareWithParents name={forOther.name} phone={forOther.phone} orderId={order.id} hidePrices={forOther.hidePrices} />}

        <div className="rounded-2xl bg-white px-3.5">
          <h2 className="pt-3.5 text-base font-bold">
            {t(count > 1 ? "{n} items" : "{n} item", { n: count })}
          </h2>
          {order.items.map((i) => (
            <div key={i.id} className="flex items-center gap-3 border-b border-kart-line py-2.5 text-sm last:border-0">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl">{i.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate">{t(i.name)}</p>
                <small className="text-kart-muted">
                  {unit(i.unit)} × {i.qty}
                </small>
              </div>
              <b>{rupee(i.price * i.qty)}</b>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-white p-3.5 text-sm">
          <Row label="Items total">{rupee(order.bill.subtotal)}</Row>
          {!order.pickup && <Row label="Delivery charge">
            {order.bill.delivery ? rupee(order.bill.delivery) : t("FREE")}
          </Row>}
          {order.bill.handling > 0 && <Row label="Handling charge">{rupee(order.bill.handling)}</Row>}
          <FeeRows fees={order.bill.fees ?? []} />
          {order.bill.discount > 0 && (
            <Row label={`Coupon (${order.coupon})`}>−{rupee(order.bill.discount)}</Row>
          )}
          {order.bill.tip > 0 && <Row label="Tip">{rupee(order.bill.tip)}</Row>}
          <div className="mt-1.5 flex justify-between border-t border-dashed border-kart-line pt-2.5 text-base font-extrabold">
            <span>{t(order.paid ? "Paid" : order.pickup ? "To pay at the store" : "To pay on delivery")}</span>
            <span>{rupee(order.bill.grand)}</span>
          </div>
          <p className="mt-1 text-kart-muted">{t(order.payment)}</p>
          {order.bill.saved > 0 && (
            <p className="mt-2 rounded-lg bg-kart-mint px-3 py-2 font-semibold text-kart-green-dark">
              {t("You saved {amount} on this order", { amount: rupee(order.bill.saved) })} 🎉
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Link
          href={`/order/${order.id}`}
          className="block rounded-xl bg-kart-green px-5 py-3.5 text-center font-bold text-white hover:bg-kart-green-dark"
        >
          {t("Track order")}
        </Link>
        <Link
          href="/"
          className="block rounded-xl border-[1.5px] border-kart-green px-5 py-3.5 text-center font-bold text-kart-green hover:bg-kart-mint"
        >
          {t("Continue shopping")}
        </Link>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between py-1 text-kart-muted">
      <span>
        <T>{label}</T>
      </span>
      <span className="text-kart-ink">{children}</span>
    </div>
  );
}
