import Link from "next/link";
import { ProductCard } from "@/components/catalog/ProductCard";
import type { Product } from "@/lib/types";

// Horizontal scrolling row of product cards with a heading.
export function ProductRow({ title, products, href }: { title: string; products: Product[]; href?: string }) {
  return (
    <section className="mt-9">
      <div className="mb-3.5 flex items-baseline justify-between">
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        {href && (
          <Link href={href} className="text-[15px] font-semibold text-kart-green">
            See all
          </Link>
        )}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
        {products.map((p) => (
          <div key={p.id} className="w-40 shrink-0 snap-start sm:w-44">
            <ProductCard p={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
