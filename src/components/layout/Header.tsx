"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/layout/Logo";
import { CartButton } from "@/components/cart/CartButton";

export const DEFAULT_LOCATION = "Vuyyuru, Andhra Pradesh";

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState("");

  const go = (value: string) => {
    setQ(value);
    const url = value.trim() ? `/search?q=${encodeURIComponent(value)}` : "/search";
    if (pathname === "/search") router.replace(url);
    else router.push(url);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-kart-line bg-white">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-5 gap-y-2.5 px-4 py-3 md:h-[76px] md:flex-nowrap md:py-0">
        <Logo />
        <button
          type="button"
          className="min-w-0 flex-1 text-left md:w-52 md:flex-none md:border-l md:border-kart-line md:pl-5"
        >
          <strong className="block text-base">Delivery in 10 minutes</strong>
          <span className="block truncate text-[13px] text-kart-muted">
            {DEFAULT_LOCATION} <span className="text-kart-green">▾</span>
          </span>
        </button>
        <form
          role="search"
          className="relative order-last basis-full md:order-none md:flex-1 md:basis-auto"
          onSubmit={(e) => {
            e.preventDefault();
            go(q);
          }}
        >
          <svg
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-kart-muted"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => go(e.target.value)}
            onFocus={() => pathname !== "/search" && router.prefetch("/search")}
            placeholder='Search "milk", "bread", "atta"…'
            aria-label="Search products"
            className="h-12 w-full rounded-xl border border-kart-line bg-kart-offwhite pr-4 pl-12 text-base outline-none transition-colors focus:border-kart-green focus:bg-white"
          />
        </form>
        <Link
          href="/account"
          className="hidden rounded-lg px-3.5 py-2.5 font-semibold hover:bg-kart-mint hover:text-kart-green-dark md:block"
        >
          Login
        </Link>
        <div className="hidden md:block">
          <CartButton />
        </div>
      </div>
    </header>
  );
}
