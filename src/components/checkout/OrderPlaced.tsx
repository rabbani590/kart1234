"use client";

import Link from "next/link";
import { slotLabel } from "@/components/checkout/DeliverySection";
import { formatAddress, useCheckout, useMounted } from "@/lib/store/checkout";
import { rupee } from "@/lib/format";

export function OrderPlaced({ id }: { id: string }) {
  const mounted = useMounted();
  const order = useCheckout((s) => s.orders[id]);

  if (!mounted) return <div className="mx-auto my-20 h-64 max-w-xl animate-pulse rounded-3xl bg-kart-offwhite" />;

  if (!order) {
    return (
      <div className="py-20 text-center">
        <div className="text-6xl">🧾</div>
        <h1 className="mt-3 text-xl font-extrabold">We couldn&apos;t find order {id}</h1>
        <p className="mt-1 text-kart-muted">It may have been placed on another device.</p>
        <Link href="/" className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
          Go to home
        </Link>
      </div>
    );
  }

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
        <h1 className="mt-4 text-2xl font-extrabold">Order placed!</h1>
        <p className="mt-1 opacity-90">
          {order.slot.kind === "instant"
            ? "Your groceries are being packed and will arrive in about 10 minutes."
            : `We'll deliver ${slotLabel(order.slot)}.`}
        </p>
        <p className="mt-3 inline-block rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
          Order #{order.id} · {placedAt}
        </p>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-3xl bg-kart-offwhite p-3.5">
        <div className="rounded-2xl bg-white p-3.5 text-sm">
          <b className="block text-base">📍 Delivering to {order.address.label}</b>
          <p className="mt-1">
            {order.address.name} · +91 {order.address.phone}
          </p>
          <p className="text-kart-muted">{formatAddress(order.address)}</p>
        </div>

        <div className="rounded-2xl bg-white px-3.5">
          <h2 className="pt-3.5 text-base font-bold">
            {count} item{count > 1 ? "s" : ""}
          </h2>
          {order.items.map((i) => (
            <div key={i.id} className="flex items-center gap-3 border-b border-kart-line py-2.5 text-sm last:border-0">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl">{i.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate">{i.name}</p>
                <small className="text-kart-muted">
                  {i.unit} × {i.qty}
                </small>
              </div>
              <b>{rupee(i.price * i.qty)}</b>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-white p-3.5 text-sm">
          <Row label="Items total">{rupee(order.bill.subtotal)}</Row>
          <Row label="Delivery charge">
            {order.bill.delivery && !(order.coupon && order.bill.discount === order.bill.delivery && order.coupon === "FREEDEL")
              ? rupee(order.bill.delivery)
              : "FREE"}
          </Row>
          <Row label="Handling charge">{rupee(order.bill.handling)}</Row>
          {order.bill.discount > 0 && order.coupon !== "FREEDEL" && (
            <Row label={`Coupon (${order.coupon})`}>−{rupee(order.bill.discount)}</Row>
          )}
          {order.bill.tip > 0 && <Row label="Tip">{rupee(order.bill.tip)}</Row>}
          <div className="mt-1.5 flex justify-between border-t border-dashed border-kart-line pt-2.5 text-base font-extrabold">
            <span>{order.paid ? "Paid" : "To pay on delivery"}</span>
            <span>{rupee(order.bill.grand)}</span>
          </div>
          <p className="mt-1 text-kart-muted">{order.payment}</p>
          {order.bill.saved > 0 && (
            <p className="mt-2 rounded-lg bg-kart-mint px-3 py-2 font-semibold text-kart-green-dark">
              You saved {rupee(order.bill.saved)} on this order 🎉
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Link
          href={`/order/${order.id}`}
          className="block rounded-xl bg-kart-green px-5 py-3.5 text-center font-bold text-white hover:bg-kart-green-dark"
        >
          Track order
        </Link>
        <Link
          href="/"
          className="block rounded-xl border-[1.5px] border-kart-green px-5 py-3.5 text-center font-bold text-kart-green hover:bg-kart-mint"
        >
          Continue shopping
        </Link>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between py-1 text-kart-muted">
      <span>{label}</span>
      <span className="text-kart-ink">{children}</span>
    </div>
  );
}
