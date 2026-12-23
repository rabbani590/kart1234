"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { rupee } from "@/lib/format";
import { StatusPill, StockPill, useAdminCatalog, useAdminOrders } from "./ui";

type Hit = { key: string; href: string; icon: string; title: string; sub: string; extra?: React.ReactNode };

const PAGES: Hit[] = [
  { key: "p-dash", href: "/admin", icon: "📊", title: "Dashboard", sub: "Go to page" },
  { key: "p-orders", href: "/admin/orders", icon: "🧾", title: "Orders", sub: "Go to page" },
  { key: "p-new", href: "/admin/orders?status=new", icon: "🆕", title: "New orders", sub: "Go to page" },
  { key: "p-products", href: "/admin/products", icon: "📦", title: "Products", sub: "Go to page" },
  { key: "p-low", href: "/admin/products?stock=low", icon: "⚠️", title: "Low stock", sub: "Go to page" },
  { key: "p-add", href: "/admin/products?add=1", icon: "➕", title: "Add a product", sub: "Action" },
  { key: "p-cats", href: "/admin/categories", icon: "🗂️", title: "Categories", sub: "Go to page" },
  { key: "p-store", href: "/admin/store", icon: "🕒", title: "Hours, zones & fees", sub: "Go to page" },
  { key: "p-bill", href: "/admin/billing", icon: "🧮", title: "Counter billing", sub: "Go to page" },
  { key: "p-reports", href: "/admin/reports", icon: "📈", title: "Reports", sub: "Go to page" },
  { key: "p-towns", href: "/admin/towns", icon: "📍", title: "Towns", sub: "Go to page" },
  { key: "p-boxes", href: "/admin/boxes", icon: "🍱", title: "Kids corner & ready boxes", sub: "Go to page" },
  { key: "p-promotions", href: "/admin/promotions", icon: "🎁", title: "Promotions", sub: "Go to page" },
  { key: "p-messages", href: "/admin/messages", icon: "📣", title: "Messages to customers", sub: "Go to page" },
  { key: "p-changes", href: "/admin/changes", icon: "🕓", title: "Change log", sub: "Go to page" },
  { key: "p-report", href: "/admin/report", icon: "🖨️", title: "Sales report", sub: "Go to page" },
  { key: "p-customers", href: "/admin/customers", icon: "👥", title: "Customers", sub: "Go to page" },
  { key: "p-coupons", href: "/admin/coupons", icon: "🏷️", title: "Coupons", sub: "Go to page" },
  { key: "p-reviews", href: "/admin/reviews", icon: "⭐", title: "Ratings", sub: "Go to page" },
  { key: "p-khata", href: "/admin/khata", icon: "📒", title: "Khata", sub: "Go to page" },
  { key: "p-mandi", href: "/admin/mandi", icon: "📊", title: "Mandi prices", sub: "Go to page" },
];

// Search everything from anywhere: press "/" or Ctrl+K.
export function QuickSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const { products } = useAdminCatalog();
  const orders = useAdminOrders();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]");
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
        setQ("");
        setSel(0);
      } else if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const s = q.trim().toLowerCase();
  const hits: Hit[] = !s
    ? PAGES
    : [
        ...PAGES.filter((p) => p.title.toLowerCase().includes(s)),
        ...orders
          .filter((o) => o.id.toLowerCase().includes(s))
          .slice(0, 4)
          .map((o) => ({
            key: o.id,
            href: `/admin/orders?status=all&open=${o.id}`,
            icon: "🧾",
            title: `Order #${o.id}`,
            sub: rupee(o.total),
            extra: <StatusPill status={o.status} />,
          })),
        ...products
          .filter((p) => [p.name, p.brand, String(p.id)].some((f) => f.toLowerCase().includes(s)))
          .slice(0, 8)
          .map((p) => ({
            key: `pr-${p.id}`,
            href: `/admin/products?edit=${p.id}`,
            icon: p.icon,
            title: p.name,
            sub: `${p.unit} · ${rupee(p.price)}`,
            extra: <StockPill qty={p.stock} />,
          })),
      ];

  const go = (h: Hit | undefined) => {
    if (!h) return;
    setOpen(false);
    router.push(h.href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setQ("");
          setSel(0);
        }}
        className="flex w-full items-center gap-2 rounded-xl border border-kart-line bg-kart-offwhite px-3 py-2 text-left text-sm text-kart-muted hover:border-kart-green"
      >
        🔍 Search anything
        <kbd className="ml-auto rounded border border-kart-line bg-white px-1.5 text-xs">/</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-[96] flex items-start justify-center bg-[rgba(6,30,16,0.45)] p-4 pt-[12vh]" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Search" onClick={(e) => e.stopPropagation()} className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-kart-lg">
            <input
              ref={input}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setSel(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setSel((i) => Math.min(i + 1, hits.length - 1));
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setSel((i) => Math.max(i - 1, 0));
                }
                if (e.key === "Enter") go(hits[sel]);
              }}
              placeholder="Product, order number or page"
              aria-label="Search the admin"
              className="h-14 w-full border-b border-kart-line px-4 text-base outline-none"
            />
            <ul className="max-h-[50vh] overflow-y-auto p-1.5">
              {hits.map((h, i) => (
                <li key={h.key}>
                  <button
                    type="button"
                    onMouseEnter={() => setSel(i)}
                    onClick={() => go(h)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${i === sel ? "bg-kart-mint" : ""}`}
                  >
                    <span className="text-xl" aria-hidden>
                      {h.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{h.title}</span>
                      <span className="block text-xs text-kart-muted">{h.sub}</span>
                    </span>
                    {h.extra}
                  </button>
                </li>
              ))}
              {hits.length === 0 && <li className="p-6 text-center text-sm text-kart-muted">Nothing found.</li>}
            </ul>
            <p className="border-t border-kart-line px-4 py-2 text-xs text-kart-muted">↑ ↓ to move · Enter to open · Esc to close</p>
          </div>
        </div>
      )}
    </>
  );
}
