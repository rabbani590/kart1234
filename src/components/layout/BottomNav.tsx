"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Phone tab bar. Hidden on desktop and during checkout / order tracking.
const TABS = [
  { href: "/", label: "Home", icon: "M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/categories", label: "Categories", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { href: "/order-again", label: "Order again", icon: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4M12 8v4l3 2" },
  { href: "/account", label: "Account", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" },
];

export const hideBottomNav = (path: string) => path === "/cart" || path === "/checkout" || path.startsWith("/order/");

export function BottomNav() {
  const path = usePathname();
  if (hideBottomNav(path)) return null;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-kart-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={active(t.href) ? "page" : undefined}
          className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${
            active(t.href) ? "text-kart-green" : "text-kart-muted"
          }`}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={t.icon} />
          </svg>
          {t.label}
          {active(t.href) && <span className="mt-0.5 h-1 w-6 rounded-full bg-kart-green" />}
        </Link>
      ))}
    </nav>
  );
}
