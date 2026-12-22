import type { Metadata } from "next";
import { BrandStore } from "@/components/catalog/LiveShop";
import { brandSlug, getBrands } from "@/lib/api";

// Next.js wants at least one page to make in advance; the live site has no built-in brands.
export async function generateStaticParams() {
  return [...getBrands().map((b) => brandSlug(b.brand)), "pakkinti-fresh"].map((brand) => ({ brand }));
}

export async function generateMetadata({ params }: PageProps<"/brand/[brand]">): Promise<Metadata> {
  const { brand } = await params;
  const b = getBrands().find((x) => brandSlug(x.brand) === brand);
  return { title: b ? `${b.brand} products` : "Brand" };
}

export default async function BrandPage({ params }: PageProps<"/brand/[brand]">) {
  return <BrandStore slug={(await params).brand} />;
}
