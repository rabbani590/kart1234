import Link from "next/link";
import { ProductCard } from "@/components/catalog/ProductCard";
import type { Product } from "@/lib/types";
import { T } from "@/components/i18n/T";

// Horizontal scrolling row of product cards with a heading.
export function ProductRow({
  title,
  products,
  href,
  extra,
}: {
  title: string;
  products: Product[];
  href?: string;
  extra?: React.ReactNode;
}) {
  if (!products.length) return null;
  return (
    <section className="mt-9">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex flex-wrap items-center gap-3 text-xl font-bold tracking-tight">
          <T>{title}</T>
          {extra}
        </h2>
        {href && (
          <Link href={href} className="text-[15px] font-semibold text-kart-green">
            <T>See all</T>
          </Link>
        )}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
        {products.map((p) => (
          <div key={p.id} className="w-40 shrink-0 snap-start sm:w-44">
            <ProductCard p={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
