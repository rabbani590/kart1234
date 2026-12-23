import type { Metadata } from "next";
import { AdminCategoryView } from "@/components/catalog/LiveCatalog";
import { CategoryView } from "@/components/catalog/CategoryView";
import { getCategories, getCategory, getProducts } from "@/lib/api";
import { Trail } from "@/components/seo/JsonLd";
import { seoCategory } from "@/server/seo";

export async function generateStaticParams() {
  const cats = await getCategories();
  return cats.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/c/[category]">): Promise<Metadata> {
  const { category } = await params;
  const known = await getCategory(category);
  const r = known ? null : await seoCategory(category); // one the store added itself
  if (r?.state === "missing") return { title: "Category", robots: { index: false } };
  const cat = known ?? (r?.state === "found" ? r.value : null);
  if (!cat) return { title: "Category" };
  const kinds = cat.subcategories.slice(0, 5).join(", ");
  return {
    title: `${cat.name} home delivery in Vuyyuru`,
    description: `Order ${cat.name.toLowerCase()} online from Pakkinti Basket${kinds ? `: ${kinds}` : ""}. Home delivery in Vuyyuru and nearby villages.`,
  };
}

export default async function CategoryPage({ params }: PageProps<"/c/[category]">) {
  const { category } = await params;
  const [cat, products, all] = await Promise.all([
    getCategory(category),
    getProducts(category),
    getCategories(),
  ]);
  // Categories the store admin added exist only in their browser.
  if (!cat) return <AdminCategoryView slug={category} allCategories={all} />;
  return (
    <>
      <Trail steps={[["Categories", "/categories"], [cat.name, `/c/${cat.slug}`]]} />
      <CategoryView category={cat} products={products} allCategories={all} />
    </>
  );
}
