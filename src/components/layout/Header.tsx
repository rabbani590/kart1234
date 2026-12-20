"use client";

import { Logo } from "@/components/layout/Logo";
import { CartButton } from "@/components/cart/CartButton";
import { AccountButton } from "@/components/auth/AccountButton";
import { LoginModal } from "@/components/auth/LoginModal";
import { LocationButton } from "@/components/location/LocationButton";
import { SearchBox } from "@/components/layout/SearchBox";

export const DEFAULT_LOCATION = "Vuyyuru, Andhra Pradesh";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-kart-line bg-white">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-5 gap-y-2.5 px-4 py-3 md:h-[76px] md:flex-nowrap md:py-0">
        <Logo />
        <LocationButton />
        <SearchBox />
        <AccountButton className="shrink-0" />
        <div className="hidden md:block">
          <CartButton />
        </div>
      </div>
      <LoginModal />
    </header>
  );
}
