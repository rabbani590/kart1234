"use client";

import Link from "next/link";
import { ProductCard } from "@/components/catalog/ProductCard";
import { productById } from "@/lib/api";
import { useRehydrate, useWishlist } from "@/lib/store/wishlist";
import type { Product } from "@/lib/types";

export function WishlistView() {
  useRehydrate(useWishlist);
  const ids = useWishlist((s) => s.ids);
  const items = ids.map(productById).filter((p): p is Product => Boolean(p));

  if (!items.length) {
    return (
      <div className="rounded-3xl bg-kart-offwhite py-16 text-center">
        <div className="text-6xl">💚</div>
        <h2 className="mt-3 text-lg font-bold">Your wishlist is empty</h2>
        <p className="mt-1 text-kart-muted">Tap the heart on any product to save it here.</p>
        <Link href="/" className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
          Start shopping
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="mb-3 text-sm text-kart-muted">{items.length} saved {items.length === 1 ? "item" : "items"}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {items.map((p) => (
          <ProductCard key={p.id} p={p} />
        ))}
      </div>
    </>
  );
}
