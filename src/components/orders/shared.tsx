"use client";

import Link from "next/link";
import { LunchPeople } from "@/components/lunch/LunchPeople";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/store/cart";
import { useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { productById } from "@/lib/api";
import { PAY_AT_STORE, paysLater, pickupMapUrl, stepsOf, type Order, type OrderProgress } from "@/lib/orders";
import { rupee } from "@/lib/format";
import { refundOf } from "@/lib/packer";
import { useT, useUnit } from "@/lib/i18n";
import { itemHref } from "@/lib/shops";
import { useLocation } from "@/lib/store/location";
import { loadShop } from "@/lib/store/shops";

// Returns undefined while loading saved orders, null if the id is unknown.
export function useOrder(id: string): Order | null | undefined {
  const hydrated = useOrdersHydrated();
  const order = useOrders((s) => s.orders.find((o) => o.id === id));
  if (!hydrated) return undefined;
  return order ?? null;
}

export function StatusBadge({ progress, order }: { progress: OrderProgress | null; order: Order }) {
  const t = useT();
  if (!progress) return <span className="h-6 w-20 animate-pulse rounded-full bg-kart-mint" />;
  const [label, cls] = progress.cancelled
    ? ["Cancelled", "bg-red-50 text-red-700"]
    : progress.delivered
      ? [stepsOf(order)[3].label, "bg-kart-mint text-kart-green-dark"]
      : [stepsOf(order)[progress.step].label, "bg-amber-50 text-amber-700"];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${cls}`}>{t(label)}</span>;
}

// Adds every in-stock item of a past order to the cart, then opens the cart page.
export function ReorderButton({ order, className = "" }: { order: Order; className?: string }) {
  const router = useRouter();
  const addMany = useCart((s) => s.addMany);
  const areaId = useLocation((s) => s.area.id);
  const t = useT();
  return (
    <button
      type="button"
      onClick={async () => {
        // A local shop: get today's items and prices first.
        const page = order.shop ? await loadShop(order.shop.id, areaId) : null;
        const sold = (id: number) => (order.shop ? page?.items.some((p) => p.id === id && p.inStock) : productById(id));
        const lines = order.lines.filter((l) => sold(l.productId));
        if (order.shop && !lines.length) return router.push(`/shops/${order.shop.id}`);
        addMany(Object.fromEntries(lines.map((l) => [l.productId, l.qty])));
        router.push("/cart");
      }}
      className={`rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white hover:bg-kart-green-dark ${className}`}
    >
      {t("Reorder")}
    </button>
  );
}

/** The local shop an order is from, with its phone for questions. */
export function OrderShopCard({ order }: { order: Order }) {
  const t = useT();
  const shop = order.shop;
  if (!shop) return null;
  return (
    <section className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-kart-line bg-white p-4">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-kart-mint text-2xl">{shop.icon}</span>
      <div className="min-w-0 flex-1 basis-40">
        <Link href={`/shops/${shop.id}`} className="block font-bold hover:text-kart-green">
          {shop.name}
        </Link>
        <span className="text-sm text-kart-muted">{shop.address}</span>
      </div>
      {shop.phone && (
        <a
          href={`tel:${shop.phone.replace(/\s/g, "")}`}
          className="flex-auto rounded-xl border-[1.5px] border-kart-green bg-kart-mint px-4 py-2 text-center text-sm sm:flex-none font-bold text-kart-green hover:bg-kart-green hover:text-white"
        >
          {t("Call shop")}
        </a>
      )}
    </section>
  );
}

/** Where to collect the order, and the code to show there. */
export function PickupCard({ order, code }: { order: Order; code?: string }) {
  const t = useT();
  const p = order.pickup;
  if (!p) return null;
  return (
    <section className="mt-4 rounded-2xl border-[1.5px] border-kart-green bg-kart-mint p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-44">
          <span className="text-sm text-kart-muted">{t("Collect from")}</span>
          <b className="block">🏪 {p.name}</b>
          <span className="text-sm">{p.address}</span>
        </div>
        {code && (
          <div>
            <span className="block text-sm text-kart-muted">{t("Show this code")}</span>
            <span className="text-3xl font-extrabold tracking-[0.2em] text-kart-green-deep tabular-nums">{code}</span>
          </div>
        )}
      </div>
      <div className="mt-3 flex gap-2">
        <a href={pickupMapUrl(p)} target="_blank" rel="noreferrer" className="flex-1 rounded-xl bg-kart-green px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-kart-green-dark">
          {t("Show the way")}
        </a>
        {p.phone && (
          <a href={`tel:${p.phone.replace(/\s/g, "")}`} className="flex-1 rounded-xl border-[1.5px] border-kart-green bg-white px-4 py-2.5 text-center text-sm font-bold text-kart-green">
            {t("Call the store")}
          </a>
        )}
      </div>
    </section>
  );
}

export function BillDetails({ order }: { order: Order }) {
  const t = useT();
  return (
    <div className="rounded-2xl border border-kart-line bg-white p-4 text-sm">
      <h2 className="mb-2 text-base font-bold">{t("Bill details")}</h2>
      <Row label={t("Items total")}>{rupee(order.subtotal)}</Row>
      {!order.pickup && (
        <Row label={t("Delivery charge")}>
          {order.delivery ? rupee(order.delivery) : <span className="font-bold text-kart-green">{t("FREE")}</span>}
        </Row>
      )}
      {order.handling > 0 && <Row label={t("Handling charge")}>{rupee(order.handling)}</Row>}
      {order.fees?.map((f) => (
        <Row key={f.key} label={t(f.label)}>
          {rupee(f.amount)}
        </Row>
      ))}
      {order.discount ? (
        <Row label={t("Coupon ({code})", { code: order.coupon ?? "" })}>
          <span className="font-bold text-kart-green">−{rupee(order.discount)}</span>
        </Row>
      ) : null}
      {order.tip ? <Row label={t("Delivery partner tip")}>{rupee(order.tip)}</Row> : null}
      <div className="mt-1.5 flex justify-between border-t border-dashed border-kart-line pt-2.5 text-base font-extrabold">
        <span>{t(order.payment === PAY_AT_STORE ? "Total (pay at the store)" : paysLater(order) ? "Total (pay on delivery)" : /khata/i.test(order.payment) ? "Total (on khata)" : "Total paid")}</span>
        <span>{rupee(order.total)}</span>
      </div>
      {order.saved > 0 && (
        <p className="mt-2 rounded-lg bg-kart-mint px-3 py-2 font-semibold text-kart-green-dark">
          {t("You saved {amount} on this order", { amount: rupee(order.saved) })}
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
  const t = useT();
  const unit = useUnit();
  return (
    <>
    <ul className="rounded-2xl border border-kart-line bg-white px-4">
      {order.lines.map((l) => (
        <li key={l.productId} className="flex items-center gap-3 border-b border-kart-line py-3 last:border-0">
          <Link
            href={itemHref(l)}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl"
          >
            {l.icon}
          </Link>
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate">{t(l.name)}</p>
            <small className="text-kart-muted">
              {unit(l.unit)} × {l.qty}
            </small>
            <PackNote order={order} productId={l.productId} />
          </div>
          <b className="text-sm">{rupee(l.price * l.qty)}</b>
        </li>
      ))}
      {refundOf(order) > 0 && (
        <li className="py-3 text-sm font-semibold text-red-700">
          {t("{amount} for items the store did not have will be refunded.", { amount: rupee(refundOf(order)) })}
        </li>
      )}
    </ul>
    {order.lunch && <LunchPeople lunch={order.lunch} className="mt-3" />}
    </>
  );
}

// What the store packer changed on a line: missing units or a replacement.
function PackNote({ order, productId }: { order: Order; productId: number }) {
  const t = useT();
  const unit = useUnit();
  const pl = order.fulfilment?.lines[productId];
  if (!pl?.missing && !pl?.sub) return null;
  return (
    <span className="block text-xs font-semibold">
      {pl.missing ? <span className="block text-red-700">{t("{n} not available, refunded", { n: pl.missing })}</span> : null}
      {pl.sub ? (
        <span className={`block ${pl.sub.status === "rejected" ? "text-red-700" : "text-amber-700"}`}>
          {pl.sub.status === "rejected"
            ? t("{n} not available, you chose a refund", { n: pl.sub.qty })
            : `${t("{n} replaced with {name}", { n: pl.sub.qty, name: t(pl.sub.name) })} (${unit(pl.sub.unit)})${
                pl.sub.status === "pending" ? ` · ${t("waiting for your answer")}` : ""
              }`}
        </span>
      ) : null}
    </span>
  );
}

export function NotFoundCard() {
  const t = useT();
  return (
    <div className="mx-auto mt-10 max-w-md rounded-3xl bg-kart-offwhite px-6 py-12 text-center">
      <div className="text-6xl">📦</div>
      <b className="mt-2 block text-lg">{t("We couldn't find that order")}</b>
      <p className="mt-1 text-kart-muted">{t("It may have been placed on another device.")}</p>
      <Link
        href="/account/orders"
        className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark"
      >
        {t("See my orders")}
      </Link>
    </div>
  );
}

export function LoadingCard() {
  return <div className="mx-auto mt-6 h-72 max-w-3xl animate-pulse rounded-3xl bg-kart-offwhite" />;
}
