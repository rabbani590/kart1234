"use client";

import Link from "next/link";
import { WishlistButton } from "@/components/account/WishlistButton";
import { PriceBlock } from "@/components/catalog/PriceBlock";
import { ProductAction } from "@/components/catalog/ProductAction";
import { discountOf, variantsOf } from "@/lib/api";
import type { Product } from "@/lib/types";
import { T } from "@/components/i18n/T";
import { useLiveProduct } from "@/lib/store/catalog-admin";

// Shows the store admin's latest price and name once their edits load; removed products disappear.
export function ProductCard({ p: base }: { p: Product }) {
  const p = useLiveProduct(base);
  if (!p) return null;
  return <Card p={p} />;
}

function Card({ p }: { p: Product }) {
  const off = discountOf(p);
  const variants = variantsOf(p);
  return (
    <article className="relative flex flex-col rounded-2xl border border-kart-line bg-white p-2.5 transition-shadow hover:shadow-kart">
      {off > 0 && (
        <span className="absolute top-0 left-3 z-10 rounded-b-md bg-kart-green px-1.5 pt-1 pb-1.5 text-center text-[11px] leading-none font-extrabold text-white">
          {off}%
          <br />
          <T>OFF</T>
        </span>
      )}
      <WishlistButton id={p.id} className="absolute top-3.5 right-3.5 z-10" />
      <div className="relative mb-2">
        <Link
          href={`/p/${p.slug}`}
          aria-label={p.name}
          className="grid aspect-square place-items-center rounded-xl bg-kart-offwhite pb-7 text-5xl sm:pb-0 sm:text-6xl"
        >
          {p.icon}
        </Link>
        {/* ADD sits on the image, like quick-commerce apps */}
        <div className="absolute right-1.5 bottom-1.5">
          <ProductAction id={p.id} variants={variants.map((v) => v.id)} />
        </div>
      </div>
      <Link href={`/p/${p.slug}`} className="flex flex-1 flex-col">
        <PriceBlock price={p.price} mrp={p.mrp} />
        <h3 className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold"><T>{p.name}</T></h3>
        <p className="mt-0.5 text-[13px] text-kart-muted">
          <T unit>{p.unit}</T>
          {variants.length > 1 && (
            <>
              {" · "}
              <T vars={{ n: variants.length }}>{"{n} sizes"}</T>
            </>
          )}
        </p>
        {p.ratingCount > 0 && <p className="mt-1.5 text-xs whitespace-nowrap text-kart-muted">
          <span className="font-bold text-kart-green-dark">★ {p.rating.toFixed(1)}</span>{" "}
          ({p.ratingCount >= 1000 ? `${(p.ratingCount / 1000).toFixed(1)}k` : p.ratingCount})
        </p>}
      </Link>
    </article>
  );
}
