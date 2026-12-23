"use client";

import Link from "next/link";
import { rupee } from "@/lib/format";
import { platformFeeOf } from "@/lib/pricing";
import { packFrom } from "@/lib/together";
import { itemCount } from "@/lib/orders";
import { restockSuggestions, topSellers } from "@/lib/admin/helpers";
import { LOW_STOCK, useCatalogAdmin } from "@/lib/store/catalog-admin";
import { isOpenStatus, STATUS_LABEL, STORE_STATUSES } from "@/lib/store/order-status";
import { useNow } from "@/lib/store/orders";
import { PeopleTotals } from "./PeopleTotals";
import { btnGhost, Card, PageHead, StatusPill, StockPill, timeAgo, useAdminCatalog, useAdminOrders } from "./ui";

export function Dashboard() {
  const orders = useAdminOrders();
  const { products } = useAdminCatalog();
  const now = useNow();

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const today = orders.filter((o) => o.placedAt >= start.getTime() && o.status !== "cancelled");
  const open = orders.filter((o) => isOpenStatus(o.status));
  const low = products.filter((p) => p.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock);
  const revenue = today.reduce((s, o) => s + o.total, 0);
  const avgBasket = today.length ? Math.round(revenue / today.length) : 0;
  const cancelledToday = orders.filter((o) => o.placedAt >= start.getTime() && o.status === "cancelled").length;
  const waiting = orders.filter((o) => o.status === "new" && now - packFrom(o) >= 3 * 60000);
  const tips = restockSuggestions(products, orders, now || start.getTime());
  const best = topSellers(orders, start.getTime() - 6 * 86400000);
  const restockAll = () => {
    const { setStock } = useCatalogAdmin.getState();
    tips.forEach((t) => setStock(t.product.id, t.product.stock + t.order));
  };

  const stats = [
    { label: "Orders today", value: String(today.length), href: "/admin/orders" },
    { label: "Sales today", value: rupee(revenue), href: "/admin/orders" },
    { label: "Platform fees today", value: rupee(today.reduce((n, o) => n + platformFeeOf(o), 0)), href: "/admin/report" },
    { label: "Open orders", value: String(open.length), href: "/admin/orders" },
    { label: "Low or out of stock", value: String(low.length), href: "/admin/products?stock=low" },
  ];

  return (
    <>
      <PageHead
        title="Dashboard"
        sub="Pakkinti Basket Vuyyuru store · today at a glance"
        action={
          <Link href="/admin/report" className={btnGhost + " grid place-items-center"}>
            🖨 Today&apos;s sales report
          </Link>
        }
      />

      {waiting.length > 0 && (
        <Link
          href="/admin/orders?status=new"
          className="mb-4 flex items-center gap-3 rounded-2xl bg-red-600 p-4 font-bold text-white hover:bg-red-700"
        >
          <span className="text-2xl" aria-hidden>
            ⏰
          </span>
          {waiting.length} {waiting.length === 1 ? "order has" : "orders have"} waited over 3 minutes. Accept now →
        </Link>
      )}

      <p className="mb-3 rounded-2xl bg-kart-mint p-4 text-sm text-kart-green-deep">
        <b>Today so far:</b> {today.length} orders worth {rupee(revenue)}
        {today.length > 0 && <> (average bill {rupee(avgBasket)})</>}. {open.length} still open
        {cancelledToday > 0 && <>, {cancelledToday} cancelled</>}. {tips.length > 0 ? `${tips.length} items need restocking soon.` : "Stock looks healthy."}
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-2xl border border-kart-line bg-white p-4 shadow-kart hover:border-kart-green">
            <p className="text-xs font-bold text-kart-muted uppercase">{s.label}</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">{s.value}</p>
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {STORE_STATUSES.map((st) => {
          const n = orders.filter((o) => o.status === st).length;
          return (
            <Link key={st} href={`/admin/orders?status=${st}`} className="rounded-full border border-kart-line bg-white px-3 py-1 text-sm hover:border-kart-green">
              {STATUS_LABEL[st]} <b className="tabular-nums">{n}</b>
            </Link>
          );
        })}
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-extrabold">Customers, shops and riders</h2>
          <Link href="/admin/reports" className="text-sm font-bold text-kart-green hover:underline">See reports</Link>
        </div>
        <PeopleTotals />
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card
          title="Incoming orders"
          action={
            <Link href="/admin/orders" className="text-sm font-bold text-kart-green hover:underline">
              See all
            </Link>
          }
        >
          {open.length === 0 ? (
            <p className="py-6 text-center text-sm text-kart-muted">No open orders right now.</p>
          ) : (
            <ul className="divide-y divide-kart-line">
              {open.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders?open=${o.id}`} className="flex items-center gap-3 py-2.5 hover:bg-kart-offwhite">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">#{o.id}</p>
                      <p className="truncate text-xs text-kart-muted">
                        {itemCount(o)} {itemCount(o) === 1 ? "item" : "items"} · {timeAgo(o.placedAt, now)} · {o.payment}
                      </p>
                    </div>
                    <span className="font-bold tabular-nums">{rupee(o.total)}</span>
                    <StatusPill status={o.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Restock suggestions"
          action={
            tips.length > 0 && (
              <button type="button" onClick={restockAll} className="text-sm font-bold text-kart-green hover:underline">
                Mark all received
              </button>
            )
          }
        >
          {tips.length === 0 ? (
            <p className="py-6 text-center text-sm text-kart-muted">Every shelf is stocked.</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-kart-muted">Based on the last 2 weeks of sales: order enough for about a week.</p>
              <ul className="divide-y divide-kart-line">
                {tips.slice(0, 8).map((t) => (
                  <li key={t.product.id} className="flex items-center gap-3 py-2">
                    <span className="text-2xl" aria-hidden>
                      {t.product.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{t.product.name}</p>
                      <p className="text-xs text-kart-muted">
                        {t.product.unit} · {t.perDay ? `sells ~${t.perDay.toFixed(1)}/day` : "no recent sales"}
                      </p>
                    </div>
                    <StockPill qty={t.product.stock} />
                    <button
                      type="button"
                      title={`Add ${t.order} to stock when it arrives`}
                      onClick={() => useCatalogAdmin.getState().setStock(t.product.id, t.product.stock + t.order)}
                      className="shrink-0 rounded-lg bg-kart-mint px-2 py-1 text-xs font-bold text-kart-green-dark hover:bg-kart-mint-2"
                    >
                      Order {t.order}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        {best.length > 0 && (
          <Card title="Best sellers this week" className="lg:col-span-2">
            <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {best.map((b, i) => (
                <li key={b.name} className="flex items-center gap-2 rounded-xl bg-kart-offwhite p-2.5">
                  <span className="text-xs font-bold text-kart-muted">{i + 1}</span>
                  <span className="text-2xl" aria-hidden>
                    {b.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{b.name}</span>
                    <span className="text-xs text-kart-muted">
                      {b.qty} sold · {rupee(b.revenue)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        )}
      </div>
    </>
  );
}
