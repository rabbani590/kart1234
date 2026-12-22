import type { Metadata } from "next";
import { BrandStore } from "@/components/catalog/LiveShop";
import { brandSlug, getBrands } from "@/lib/api";
import { seoBrand } from "@/server/seo";

// Next.js wants at least one page to make in advance; the live site has no built-in brands.
export async function generateStaticParams() {
  return [...getBrands().map((b) => brandSlug(b.brand)), "pakkinti-fresh"].map((brand) => ({ brand }));
}

export async function generateMetadata({ params }: PageProps<"/brand/[brand]">): Promise<Metadata> {
  const { brand } = await params;
  const r = await seoBrand(brand);
  if (r.state !== "found") return { title: "Brand", ...(r.state === "missing" ? { robots: { index: false } } : {}) };
  return {
    title: `${r.value.name} products`,
    description: `${r.value.name} products delivered to your home in Vuyyuru by Pakkinti Basket.`,
  };
}

export default async function BrandPage({ params }: PageProps<"/brand/[brand]">) {
  return <BrandStore slug={(await params).brand} />;
}
