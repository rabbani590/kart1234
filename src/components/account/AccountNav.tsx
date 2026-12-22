"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n";

export const ACCOUNT_LINKS = [
  { href: "/account", label: "My account", icon: "👤" },
  { href: "/account/orders", label: "My orders", icon: "📦" },
  { href: "/account/addresses", label: "Saved addresses", icon: "📍" },
  { href: "/account/payments", label: "Payment methods", icon: "💳" },
  { href: "/account/khata", label: "Khata", icon: "📒" },
  { href: "/account/family", label: "Family account", icon: "👨‍👩‍👧" },
  { href: "/account/complaints", label: "Complaints", icon: "📝" },
  { href: "/help", label: "Help & support", icon: "💬" },
] as const;

const isActive = (pathname: string | null, href: string) =>
  !!pathname && (href === "/account" ? pathname === href : pathname.startsWith(href));

function NavList({ pathname }: { pathname: string | null }) {
  const t = useT();
  return (
    <nav aria-label={t("Account")} className="flex gap-2 overflow-x-auto no-scrollbar md:flex-col md:gap-1">
      {ACCOUNT_LINKS.map((l) => {
        const active = isActive(pathname, l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
              active ? "bg-kart-green text-white" : "bg-kart-offwhite hover:bg-kart-mint hover:text-kart-green-dark md:bg-transparent"
            }`}
          >
            <span aria-hidden>{l.icon}</span>
            {t(l.label)}
          </Link>
        );
      })}
    </nav>
  );
}

export function AccountNav() {
  return <NavList pathname={usePathname()} />;
}

// Shown while the pathname is unknown (pages with request-time params).
export function AccountNavFallback() {
  return <NavList pathname={null} />;
}
