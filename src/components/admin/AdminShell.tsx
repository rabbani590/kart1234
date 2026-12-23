"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { Logo } from "@/components/layout/Logo";
import { useAdminAuth, DEMO_ADMIN } from "@/lib/store/admin-auth";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { useStoreOrdersSync } from "@/lib/store-sync";
import { useCatalogHydrated } from "@/lib/store/catalog-admin";
import { useOrdersHydrated } from "@/lib/store/orders";
import { isOpenStatus } from "@/lib/store/order-status";
import { useOpenComplaints } from "./ComplaintsAdmin";
import { LiveAlerts } from "./LiveAlerts";
import { QuickSearch } from "./QuickSearch";
import { VoiceCommand } from "./VoiceCommand";
import { btnPrimary, inputCls, useAdminOrders } from "./ui";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: "📊" },
  { href: "/admin/orders", label: "Orders", icon: "🧾" },
  { href: "/admin/coming", label: "Daily deliveries", icon: "🥛" },
  { href: "/admin/map", label: "Live map", icon: "🗺️" },
  { href: "/admin/products", label: "Products", icon: "📦" },
  { href: "/admin/categories", label: "Categories", icon: "🗂️" },
  { href: "/admin/store", label: "Hours, zones & fees", icon: "🕒" },
  { href: "/admin/towns", label: "Towns", icon: "📍" },
  { href: "/admin/billing", label: "Counter billing", icon: "🧮" },
  { href: "/admin/reports", label: "Reports", icon: "📈" },
  { href: "/admin/report", label: "Sales report", icon: "🖨️" },
  { href: "/admin/money", label: "Money to pay", icon: "💰" },
  { href: "/admin/customers", label: "Customers", icon: "👥" },
  { href: "/admin/coupons", label: "Coupons", icon: "🏷️" },
  { href: "/admin/gyms", label: "Gym partners", icon: "🏋️" },
  { href: "/admin/reviews", label: "Ratings", icon: "⭐" },
  { href: "/admin/complaints", label: "Complaints", icon: "💬" },
  { href: "/admin/khata", label: "Khata", icon: "📒" },
  { href: "/admin/riders", label: "Riders", icon: "🛵" },
  { href: "/admin/stores", label: "Stores", icon: "🏪" },
  { href: "/admin/shops", label: "Local shops", icon: "🍛" },
  { href: "/admin/partners", label: "Registrations", icon: "📝" },
  { href: "/admin/packers", label: "Packers", icon: "🧺" },
  { href: "/admin/mandi", label: "Mandi prices", icon: "📊" },
  { href: "/admin/boxes", label: "Kids corner & boxes", icon: "🍱" },
  { href: "/admin/promotions", label: "Promotions", icon: "🎁" },
  { href: "/admin/messages", label: "Messages", icon: "📣" },
  { href: "/admin/health", label: "Problems & backups", icon: "🩺" },
  { href: "/admin/changes", label: "Change log", icon: "🕓" },
];

// Staff login is kept in the browser; load it once on the client.
let authDone = false;
const authListeners = new Set<() => void>();
function subscribeAuth(cb: () => void) {
  authListeners.add(cb);
  if (!authDone) {
    Promise.resolve(useAdminAuth.persist.rehydrate())
      .catch(() => {})
      .finally(() => {
        authDone = true;
        authListeners.forEach((l) => l());
      });
  }
  return () => authListeners.delete(cb);
}

// The admin covers the whole screen, over the shop's header and tab bar.
export function AdminShell({ children }: { children: ReactNode }) {
  const authReady = useSyncExternalStore(subscribeAuth, () => authDone, () => false);
  const catalogReady = useCatalogHydrated();
  const ordersReady = useOrdersHydrated();
  const name = useAdminAuth((s) => s.name);
  useStoreOrdersSync(!!name); // every customer's orders, from the server

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  let body: ReactNode;
  if (!authReady || !catalogReady || !ordersReady) body = <p className="p-10 text-center text-kart-muted">Loading…</p>;
  else if (!name) body = <AdminLogin />;
  else body = <Frame name={name}>{children}</Frame>;

  return <div className="admin-root fixed inset-0 z-[80] overflow-y-auto bg-kart-offwhite text-kart-ink">{body}</div>;
}

function Frame({ name, children }: { name: string; children: ReactNode }) {
  const path = usePathname();
  const logout = useAdminAuth((s) => s.logout);
  const orders = useAdminOrders();
  const openOrders = orders.filter((o) => isOpenStatus(o.status)).length;
  const openComplaints = useOpenComplaints(true);
  const badge: Record<string, number> = { "/admin/orders": openOrders, "/admin/complaints": openComplaints };
  const newOrders = orders.filter((o) => o.status === "new").length;
  // Phones: bring the open page's tab into view in the sideways list.
  useEffect(() => {
    document.querySelector('nav[aria-label="Admin"] [aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path]);
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));

  return (
    <div className="min-h-full md:grid md:grid-cols-[220px_1fr]">
      <aside className="z-10 print:hidden md:sticky md:top-0 border-b border-kart-line bg-white md:h-screen md:overflow-y-auto md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-2 px-4 py-3 md:block md:py-5">
          <div>
            <Logo />
            <p className="mt-1 text-xs font-bold tracking-wide text-kart-green-dark uppercase">Store admin · Vuyyuru</p>
          </div>
          <button type="button" onClick={logout} className="text-sm font-semibold text-kart-muted hover:text-kart-ink md:hidden">
            Log out
          </button>
        </div>
        <div className="px-3 pb-2">
          <QuickSearch />
        </div>
        <nav aria-label="Admin" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2 md:flex-col md:px-3">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={active(n.href) ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold ${
                active(n.href) ? "bg-kart-green text-white" : "text-kart-ink hover:bg-kart-mint"
              }`}
            >
              <span aria-hidden>{n.icon}</span>
              {n.label}
              {badge[n.href] > 0 && (
                <span
                  className={`ml-auto rounded-full px-1.5 text-xs ${active(n.href) ? "bg-white text-kart-green-dark" : "bg-kart-warn text-white"}`}
                >
                  {badge[n.href]}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="px-3 md:mt-2">
          <LiveAlerts newCount={newOrders} />
        </div>
        <div className="mt-4 hidden border-t border-kart-line px-4 pt-4 text-sm md:block">
          <p className="font-semibold">{name}</p>
          {SAMPLE_DATA && <p className="text-xs text-kart-muted">{DEMO_ADMIN.email}</p>}
          <div className="mt-3 flex flex-col gap-2">
            <Link href="/" className="font-semibold text-kart-green hover:underline">
              ← View shop
            </Link>
            <button type="button" onClick={logout} className="text-left font-semibold text-kart-muted hover:text-kart-ink">
              Log out
            </button>
          </div>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl p-4 pb-24 md:p-8 print:p-0">{children}</main>
      <VoiceCommand />
    </div>
  );
}

function AdminLogin() {
  const login = useAdminAuth((s) => s.login);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const err = await login(email, password);
    if (err) setError(err);
  };

  return (
    <div className="grid min-h-full place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-kart-lg">
        <Logo />
        <h1 className="mt-4 text-xl font-extrabold">Store admin login</h1>
        <p className="text-sm text-kart-muted">For Pakkinti Basket store staff only.</p>
        <label className="mt-5 block text-sm font-semibold">
          Email
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputCls} mt-1`} />
        </label>
        <label className="mt-3 block text-sm font-semibold">
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${inputCls} mt-1`}
          />
        </label>
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}
        <button type="submit" className={`${btnPrimary} mt-5 w-full`}>
          Log in
        </button>
        {SAMPLE_DATA && <p className="mt-4 rounded-xl bg-kart-mint p-3 text-xs text-kart-green-deep">
          Demo login: <b>{DEMO_ADMIN.email}</b> / <b>{DEMO_ADMIN.password}</b>
        </p>}
        <Link href="/" className="mt-4 block text-center text-sm font-semibold text-kart-green hover:underline">
          ← Back to shop
        </Link>
      </form>
    </div>
  );
}
