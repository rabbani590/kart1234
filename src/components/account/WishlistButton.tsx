"use client";

import { useRehydrate, useWishlist } from "@/lib/store/wishlist";
import { useT } from "@/lib/i18n";

export function WishlistButton({ id, className = "" }: { id: number; className?: string }) {
  useRehydrate(useWishlist);
  const t = useT();
  const saved = useWishlist((s) => s.ids.includes(id));
  const toggle = useWishlist((s) => s.toggle);
  return (
    <button
      type="button"
      onClick={() => toggle(id)}
      aria-pressed={saved}
      aria-label={t(saved ? "Remove from wishlist" : "Save to wishlist")}
      className={`grid size-8 place-items-center rounded-full bg-white/90 shadow-kart transition-transform hover:scale-110 ${className}`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill={saved ? "#E5484D" : "none"} stroke={saved ? "#E5484D" : "currentColor"} strokeWidth="2">
        <path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3.3 5 6.8 5c2.1 0 3.4 1.1 4.2 2.3h2C13.8 6.1 15.1 5 17.2 5c3.5 0 5.6 3.6 4.3 6.8C19.5 16.4 12 21 12 21z" />
      </svg>
    </button>
  );
}
