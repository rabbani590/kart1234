import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { brandSlug, getBrands, onePerGroup, productsByBrand } from "@/lib/api";
import { T } from "@/components/i18n/T";

export async function generateStaticParams() {
  return getBrands().map((b) => ({ brand: brandSlug(b.brand) }));
}

const find = (slug: string) => getBrands().find((b) => brandSlug(b.brand) === slug);

export async function generateMetadata({ params }: PageProps<"/brand/[brand]">): Promise<Metadata> {
  const b = find((await params).brand);
  return { title: b ? `${b.brand} products` : "Brand" };
}

export default async function BrandPage({ params }: PageProps<"/brand/[brand]">) {
  const b = find((await params).brand);
  if (!b) notFound();
  const list = onePerGroup(productsByBrand(b.brand));
  return (
    <div className="mt-5">
      <div className="mb-5 flex items-center gap-4 rounded-3xl bg-kart-mint p-5">
        <span className="grid size-16 place-items-center rounded-2xl bg-white text-4xl shadow-kart">{b.icon}</span>
        <div>
          <p className="text-xs font-bold text-kart-green-dark">
            <T>Brand store</T>
          </p>
          <h1 className="text-2xl font-extrabold">{b.brand}</h1>
          <p className="text-sm text-kart-muted">
            <T vars={{ n: list.length }}>{"{n} products"}</T>
          </p>
        </div>
      </div>
      <ProductGrid products={list} />
    </div>
  );
}
