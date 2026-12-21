"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n";

// Phone-only "back to Account" bar on account sub-pages (desktop has the side nav).
export function AccountBackBar() {
  const path = usePathname();
  const t = useT();
  if (path === "/account") return null;
  return (
    <Link
      href="/account"
      className="mb-1 inline-flex items-center gap-1 rounded-lg py-2 pr-3 text-sm font-semibold text-kart-green-dark md:hidden"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="m15 6-6 6 6 6" />
      </svg>
      {t("Account")}
    </Link>
  );
}
