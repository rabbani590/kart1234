import Link from "next/link";
import { AddToCart } from "@/components/ui/AddToCart";
import { WishlistButton } from "@/components/account/WishlistButton";
import { PriceBlock } from "@/components/catalog/PriceBlock";
import { discountOf } from "@/lib/api";
import type { Product } from "@/lib/types";

export function ProductCard({ p }: { p: Product }) {
  const off = discountOf(p);
  return (
    <article className="relative flex flex-col rounded-2xl border border-kart-line bg-white p-3 transition-shadow hover:shadow-kart">
      {off > 0 && (
        <span className="absolute top-0 left-3 z-10 rounded-b-md bg-kart-green px-1.5 pt-1 pb-1.5 text-center text-[11px] leading-none font-extrabold text-white">
          {off}%
          <br />
          OFF
        </span>
      )}
      <WishlistButton id={p.id} className="absolute top-4 right-4 z-10" />
      <Link href={`/p/${p.slug}`} className="flex flex-1 flex-col">
        <div className="mb-2.5 grid aspect-square place-items-center rounded-xl bg-kart-offwhite text-6xl">
          {p.icon}
        </div>
        <span className="mb-1.5 self-start rounded-md bg-kart-mint px-1.5 py-0.5 text-[11px] font-bold text-kart-green-dark">
          ⏱ 10 MINS
        </span>
        <h3 className="line-clamp-2 min-h-10 text-sm font-semibold">{p.name}</h3>
        <p className="mt-0.5 mb-2.5 text-[13px] text-kart-muted">{p.unit}</p>
      </Link>
      <div className="mt-auto flex items-center justify-between gap-1.5">
        <PriceBlock price={p.price} mrp={p.mrp} />
        <AddToCart id={p.id} />
      </div>
    </article>
  );
}
