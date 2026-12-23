"use client";

import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { CartButton } from "@/components/cart/CartButton";
import { AccountButton } from "@/components/auth/AccountButton";
import { LoginModal } from "@/components/auth/LoginModal";
import { LocationButton } from "@/components/location/LocationButton";
import { SearchBox } from "@/components/layout/SearchBox";
import { LangToggle } from "@/components/i18n/LangToggle";
import { T } from "@/components/i18n/T";
import { CallStoreButton } from "@/components/easy/CallStore";

export const DEFAULT_LOCATION = "Vuyyuru, Andhra Pradesh";

// Their own row under the header from tablets up, so the search box and the delivery area keep their room.
// It scrolls away with the page; phones have the bottom tab bar and the home page tiles instead.
const LINKS: { href: string; icon: string; label: string; tone: string }[] = [
  { href: "/categories", icon: "🛒", label: "Categories", tone: "bg-kart-mint text-kart-green-dark hover:bg-kart-mint-2" },
  { href: "/shops", icon: "🏪", label: "Local shops", tone: "bg-sky-50 text-sky-900 hover:bg-sky-100" },
  { href: "/recipes", icon: "🍛", label: "Recipes", tone: "bg-orange-50 text-orange-800 hover:bg-orange-100" },
  { href: "/assistant", icon: "✨", label: "Pakkinti AI", tone: "bg-kart-mint text-kart-green-dark hover:bg-kart-mint-2" },
  { href: "/voice", icon: "🎙️", label: "Order by voice", tone: "bg-lime-50 text-lime-900 hover:bg-lime-100" },
  { href: "/festivals", icon: "🎉", label: "Festivals", tone: "bg-amber-50 text-amber-900 hover:bg-amber-100" },
  { href: "/farm-fresh", icon: "🌱", label: "Farm fresh", tone: "bg-green-50 text-green-900 hover:bg-green-100" },
];

export function Header() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-kart-line bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-3 lg:h-[76px] lg:flex-nowrap lg:py-0">
          <Logo />
          <LocationButton />
          <SearchBox />
          <CallStoreButton />
          <LangToggle />
          {/* Phones have Account in the bottom tab bar, which leaves the delivery area its room here. */}
          <AccountButton className="hidden shrink-0 md:block" />
          <div className="hidden md:block">
            <CartButton />
          </div>
        </div>
        <LoginModal />
      </header>
      <nav aria-label="Shop by" className="hidden border-b border-kart-line bg-white md:block">
        <div className="mx-auto flex max-w-[1240px] gap-2 px-4 py-2">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold ${l.tone}`}>
              <span aria-hidden>{l.icon}</span> <T>{l.label}</T>
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
