"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useUser } from "@/lib/store/user";
import { useT } from "@/lib/i18n";

const MENU: [string, string, string][] = [
  ["/account", "👤", "My account"],
  ["/account/orders", "📦", "My orders"],
  ["/wallet", "👛", "Pakkinti Wallet"],
  ["/account/khata", "📒", "Khata"],
  ["/account/family", "👨‍👩‍👧", "Family account"],
  ["/account/addresses", "📍", "Saved addresses"],
  ["/wishlist", "❤️", "Wishlist"],
];

export function AccountButton({ className = "" }: { className?: string }) {
  const user = useUser((s) => s.user);
  const logout = useUser((s) => s.logout);
  const setLoginOpen = useUser((s) => s.setLoginOpen);
  const t = useT();
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setMenu(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const base = "rounded-lg px-2 py-2.5 sm:px-3.5 font-semibold hover:bg-kart-mint hover:text-kart-green-dark";

  if (!user) {
    return (
      <button type="button" onClick={() => setLoginOpen(true)} className={`${base} ${className}`}>
        {t("Login")}
      </button>
    );
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menu}
        onClick={() => setMenu((m) => !m)}
        className={`${base} flex items-center gap-1`}
      >
        {t("Account")} <span className="text-kart-green">▾</span>
      </button>
      {menu && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-60 rounded-xl border border-kart-line bg-white p-2 shadow-kart-lg"
        >
          <div className="px-3 py-2">
            <strong className="block">{user.name || t("My Account")}</strong>
            <span className="text-sm text-kart-muted">+91 {user.phone}</span>
          </div>
          <hr className="my-1 border-kart-line" />
          {MENU.map(([href, icon, label]) => (
            <Link
              key={href}
              href={href}
              role="menuitem"
              onClick={() => setMenu(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 font-semibold hover:bg-kart-mint hover:text-kart-green-dark"
            >
              <span aria-hidden>{icon}</span>
              {t(label)}
            </Link>
          ))}
          <hr className="my-1 border-kart-line" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              logout();
              setMenu(false);
            }}
            className="w-full rounded-lg px-3 py-2 text-left font-semibold text-red-600 hover:bg-red-50"
          >
            {t("Log out")}
          </button>
        </div>
      )}
    </div>
  );
}
