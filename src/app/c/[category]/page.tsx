import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryView } from "@/components/catalog/CategoryView";
import { getCategories, getCategory, getProducts } from "@/lib/api";

export async function generateStaticParams() {
  const cats = await getCategories();
  return cats.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/c/[category]">): Promise<Metadata> {
  const { category } = await params;
  const cat = await getCategory(category);
  return { title: cat ? `Buy ${cat.name} online` : "Category" };
}

export default async function CategoryPage({ params }: PageProps<"/c/[category]">) {
  const { category } = await params;
  const [cat, products, all] = await Promise.all([
    getCategory(category),
    getProducts(category),
    getCategories(),
  ]);
  if (!cat) notFound();
  return <CategoryView category={cat} products={products} allCategories={all} />;
}
