"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/store/cart";
import { useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { productById } from "@/lib/api";
import { ORDER_STEPS, type Order, type OrderProgress } from "@/lib/orders";
import { rupee } from "@/lib/format";
import { refundOf } from "@/lib/packer";

// Returns undefined while loading saved orders, null if the id is unknown.
export function useOrder(id: string): Order | null | undefined {
  const hydrated = useOrdersHydrated();
  const order = useOrders((s) => s.orders.find((o) => o.id === id));
  if (!hydrated) return undefined;
  return order ?? null;
}

export function StatusBadge({ progress }: { progress: OrderProgress | null }) {
  if (!progress) return <span className="h-6 w-20 animate-pulse rounded-full bg-kart-mint" />;
  const [label, cls] = progress.cancelled
    ? ["Cancelled", "bg-red-50 text-red-700"]
    : progress.delivered
      ? ["Delivered", "bg-kart-mint text-kart-green-dark"]
      : [ORDER_STEPS[progress.step].label, "bg-amber-50 text-amber-700"];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${cls}`}>{label}</span>;
}

// Adds every in-stock item of a past order to the cart, then opens the cart page.
export function ReorderButton({ order, className = "" }: { order: Order; className?: string }) {
  const router = useRouter();
  const add = useCart((s) => s.add);
  return (
    <button
      type="button"
      onClick={() => {
        for (const l of order.lines) {
          if (!productById(l.productId)) continue;
          for (let i = 0; i < l.qty; i++) add(l.productId);
        }
        router.push("/cart");
      }}
      className={`rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white hover:bg-kart-green-dark ${className}`}
    >
      Reorder
    </button>
  );
}

export function BillDetails({ order }: { order: Order }) {
  return (
    <div className="rounded-2xl border border-kart-line bg-white p-4 text-sm">
      <h2 className="mb-2 text-base font-bold">Bill details</h2>
      <Row label="Items total">{rupee(order.subtotal)}</Row>
      <Row label="Delivery charge">
        {order.delivery ? rupee(order.delivery) : <span className="font-bold text-kart-green">FREE</span>}
      </Row>
      <Row label="Handling charge">{rupee(order.handling)}</Row>
      <div className="mt-1.5 flex justify-between border-t border-dashed border-kart-line pt-2.5 text-base font-extrabold">
        <span>{/on delivery/i.test(order.payment) ? "Total (pay on delivery)" : "Total paid"}</span>
        <span>{rupee(order.total)}</span>
      </div>
      {order.saved > 0 && (
        <p className="mt-2 rounded-lg bg-kart-mint px-3 py-2 font-semibold text-kart-green-dark">
          You saved {rupee(order.saved)} on this order
        </p>
      )}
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

export function OrderLines({ order }: { order: Order }) {
  return (
    <ul className="rounded-2xl border border-kart-line bg-white px-4">
      {order.lines.map((l) => (
        <li key={l.productId} className="flex items-center gap-3 border-b border-kart-line py-3 last:border-0">
          <Link
            href={`/p/${l.slug}`}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl"
          >
            {l.icon}
          </Link>
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate">{l.name}</p>
            <small className="text-kart-muted">
              {l.unit} × {l.qty}
            </small>
            <PackNote order={order} productId={l.productId} />
          </div>
          <b className="text-sm">{rupee(l.price * l.qty)}</b>
        </li>
      ))}
      {refundOf(order) > 0 && (
        <li className="py-3 text-sm font-semibold text-red-700">
          {rupee(refundOf(order))} for items the store did not have will be refunded.
        </li>
      )}
    </ul>
  );
}

// What the store packer changed on a line: missing units or a replacement.
function PackNote({ order, productId }: { order: Order; productId: number }) {
  const pl = order.fulfilment?.lines[productId];
  if (!pl?.missing && !pl?.sub) return null;
  return (
    <span className="block text-xs font-semibold">
      {pl.missing ? <span className="block text-red-700">{pl.missing} not available, refunded</span> : null}
      {pl.sub ? (
        <span className="block text-amber-700">
          {pl.sub.qty} replaced with {pl.sub.name} ({pl.sub.unit})
        </span>
      ) : null}
    </span>
  );
}

export function NotFoundCard() {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-3xl bg-kart-offwhite px-6 py-12 text-center">
      <div className="text-6xl">📦</div>
      <b className="mt-2 block text-lg">We couldn&apos;t find that order</b>
      <p className="mt-1 text-kart-muted">It may have been placed on another device.</p>
      <Link
        href="/account/orders"
        className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark"
      >
        See my orders
      </Link>
    </div>
  );
}

export function LoadingCard() {
  return <div className="mx-auto mt-6 h-72 max-w-3xl animate-pulse rounded-3xl bg-kart-offwhite" />;
}
