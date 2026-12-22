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

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-kart-line bg-white">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-3 lg:h-[76px] lg:flex-nowrap lg:py-0">
        <Logo />
        <LocationButton />
        <SearchBox />
        <Link
          href="/shops"
          className="hidden shrink-0 items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2.5 font-bold text-sky-900 hover:bg-sky-100 lg:flex"
        >
          🏪 <T>Local shops</T>
        </Link>
        <Link
          href="/recipes"
          className="hidden shrink-0 items-center gap-1.5 rounded-xl bg-orange-50 px-3 py-2.5 font-bold text-orange-800 hover:bg-orange-100 xl:flex"
        >
          🍛 <T>Recipes</T>
        </Link>
        <Link
          href="/assistant"
          className="hidden shrink-0 items-center gap-1.5 rounded-xl bg-kart-mint px-3 py-2.5 font-bold text-kart-green-dark hover:bg-kart-mint-2 lg:flex"
        >
          ✨ Pakkinti AI
        </Link>
        <CallStoreButton />
        <LangToggle />
        <AccountButton className="shrink-0" />
        <div className="hidden md:block">
          <CartButton />
        </div>
      </div>
      <LoginModal />
    </header>
  );
}
