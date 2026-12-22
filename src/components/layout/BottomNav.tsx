"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useT } from "@/lib/i18n";

// Phone tab bar. Hidden on desktop and during checkout / order tracking.
const TABS = [
  { href: "/", label: "Home", icon: "M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/categories", label: "Categories", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { href: "/assistant", label: "Pakkinti AI", icon: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" },
  { href: "/order-again", label: "Order again", icon: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4M12 8v4l3 2" },
  { href: "/account", label: "Account", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" },
];

export const hideBottomNav = (path: string) => path === "/cart" || path === "/checkout" || path.startsWith("/order/");

export function BottomNav() {
  const path = usePathname();
  const tr = useT();
  // Count pages seen in this tab, so back buttons know if there is a Pakkinti Basket page to go back to.
  useEffect(() => {
    try {
      sessionStorage.setItem("kart-pages", String(Number(sessionStorage.getItem("kart-pages") ?? 0) + 1));
    } catch {}
  }, [path]);
  if (hideBottomNav(path)) return null;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-kart-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={active(t.href) ? "page" : undefined}
          className={`flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold ${
            active(t.href) ? "text-kart-green" : "text-kart-muted"
          }`}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={t.icon} />
          </svg>
          {tr(t.label)}
          {active(t.href) && <span className="mt-0.5 h-1 w-6 rounded-full bg-kart-green" />}
        </Link>
      ))}
    </nav>
  );
}
