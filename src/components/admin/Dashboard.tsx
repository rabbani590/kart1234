"use client";

import Link from "next/link";
import { rupee } from "@/lib/format";
import { itemCount } from "@/lib/orders";
import { LOW_STOCK } from "@/lib/store/catalog-admin";
import { isOpenStatus, STATUS_LABEL, STORE_STATUSES } from "@/lib/store/order-status";
import { useNow } from "@/lib/store/orders";
import { Card, PageHead, StatusPill, StockPill, timeAgo, useAdminCatalog, useAdminOrders } from "./ui";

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

  const stats = [
    { label: "Orders today", value: String(today.length), href: "/admin/orders" },
    { label: "Sales today", value: rupee(revenue), href: "/admin/orders" },
    { label: "Open orders", value: String(open.length), href: "/admin/orders" },
    { label: "Low or out of stock", value: String(low.length), href: "/admin/products?stock=low" },
  ];

  return (
    <>
      <PageHead title="Dashboard" sub="Kart Vuyyuru store · today at a glance" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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

      <div className="mt-5 grid gap-4 lg:grid-cols-[3fr_2fr]">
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
                        {itemCount(o)} items · {timeAgo(o.placedAt, now)} · {o.payment}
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
          title="Restock soon"
          action={
            <Link href="/admin/products?stock=low" className="text-sm font-bold text-kart-green hover:underline">
              Manage stock
            </Link>
          }
        >
          {low.length === 0 ? (
            <p className="py-6 text-center text-sm text-kart-muted">Every shelf is stocked.</p>
          ) : (
            <ul className="divide-y divide-kart-line">
              {low.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <span className="text-2xl" aria-hidden>
                    {p.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{p.name}</p>
                    <p className="text-xs text-kart-muted">{p.unit}</p>
                  </div>
                  <StockPill qty={p.stock} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
