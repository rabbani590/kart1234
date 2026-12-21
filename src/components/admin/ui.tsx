"use client";

import { useMemo, type ReactNode } from "react";
import { adminCategories, adminProducts, availableStock, LOW_STOCK, useCatalogAdmin } from "@/lib/store/catalog-admin";
import { useNow, useOrders } from "@/lib/store/orders";
import { STATUS_LABEL, storeStatusOf, useOrderStatus, type StoreStatus } from "@/lib/store/order-status";

// Catalogue as the admin sees it, with live stock.
export function useAdminCatalog() {
  const edits = useCatalogAdmin((s) => s.edits);
  const added = useCatalogAdmin((s) => s.added);
  const deleted = useCatalogAdmin((s) => s.deleted);
  const stock = useCatalogAdmin((s) => s.stock);
  const extraCategories = useCatalogAdmin((s) => s.extraCategories);
  const extraSubcategories = useCatalogAdmin((s) => s.extraSubcategories);
  const orders = useOrders((s) => s.orders);
  return useMemo(() => {
    const data = { edits, added, deleted, extraCategories, extraSubcategories };
    const products = adminProducts(data).map((p) => ({ ...p, stock: availableStock(p.id, stock, orders) }));
    return { products, categories: adminCategories(data) };
  }, [edits, added, deleted, stock, extraCategories, extraSubcategories, orders]);
}

// Orders newest first, each with its store-side status.
export function useAdminOrders() {
  const orders = useOrders((s) => s.orders);
  const entries = useOrderStatus((s) => s.entries);
  const now = useNow();
  return useMemo(
    () =>
      [...orders]
        .sort((a, b) => b.placedAt - a.placedAt)
        .map((o) => ({ ...o, status: storeStatusOf(o, entries, now || o.placedAt), history: entries[o.id] ?? [] })),
    [orders, entries, now],
  );
}

export type AdminOrder = ReturnType<typeof useAdminOrders>[number];

const STATUS_STYLE: Record<StoreStatus, string> = {
  new: "bg-kart-warn/15 text-[#8a5a00]",
  accepted: "bg-sky-100 text-sky-800",
  picking: "bg-violet-100 text-violet-800",
  packed: "bg-kart-mint text-kart-green-dark",
  out: "bg-kart-green text-white",
  delivered: "bg-kart-offwhite text-kart-muted",
  cancelled: "bg-red-50 text-red-700",
};

export function StatusPill({ status }: { status: StoreStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function StockPill({ qty }: { qty: number }) {
  if (qty <= 0) return <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">Out of stock</span>;
  if (qty <= LOW_STOCK)
    return <span className="rounded-full bg-kart-warn/15 px-2 py-0.5 text-xs font-bold text-[#8a5a00]">Low · {qty}</span>;
  return <span className="text-sm font-semibold tabular-nums">{qty}</span>;
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-kart-line bg-white p-4 shadow-kart ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="font-extrabold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {sub && <p className="text-sm text-kart-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

// inputFit has no width, for boxes that set their own (w-16 next to w-full loses to it).
export const inputFit =
  "h-10 rounded-lg border border-kart-line bg-white px-3 text-sm outline-none focus:border-kart-green focus:ring-2 focus:ring-kart-mint-2";
export const inputCls = `${inputFit} w-full`;
export const btnPrimary =
  "h-10 rounded-lg bg-kart-green px-4 text-sm font-bold text-white hover:bg-kart-green-dark disabled:opacity-50";
export const btnGhost =
  "h-10 rounded-lg border border-kart-line bg-white px-4 text-sm font-bold text-kart-ink hover:bg-kart-offwhite";

export const timeAgo = (ms: number, now: number) => {
  const m = Math.max(0, Math.round((now - ms) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
};
