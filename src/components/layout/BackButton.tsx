"use client";

import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n";

/**
 * Round "‹" back button for screens without the phone tab bar (cart, order tracking).
 * Goes back in history when the shopper came from inside Pakkinti Basket, else to `fallback`.
 */
export function BackButton({ fallback, label = "Back" }: { fallback: string; label?: string }) {
  const router = useRouter();
  const t = useT();
  return (
    <button
      type="button"
      aria-label={t(label)}
      onClick={() => {
        let seen = 0;
        try {
          seen = Number(sessionStorage.getItem("kart-pages") ?? 0);
        } catch {}
        if (seen > 1 && window.history.length > 1) router.back();
        else router.push(fallback);
      }}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-kart-offwhite text-xl hover:bg-kart-mint"
    >
      ‹
    </button>
  );
}
