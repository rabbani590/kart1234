import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KITS, kitBySlug } from "@/lib/data/recipes";
import { RecipeKitView } from "@/components/recipes/RecipeKitView";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_URL } from "@/lib/site";

export function generateStaticParams() {
  return KITS.map((k) => ({ slug: k.slug }));
}

export async function generateMetadata({ params }: PageProps<"/recipes/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const k = kitBySlug(slug);
  if (!k) return { title: "Recipe", robots: { index: false } };
  const pack = k.collection === "packs";
  return {
    title: pack ? (/\b(kit|pack)$/i.test(k.name) ? k.name : `${k.name} kit`) : `${k.name} recipe and ingredients`,
    description: pack ? `${k.desc} Every item in one tap from Pakkinti Basket.` : `${k.desc} Steps and full ingredient list for ${k.serves}, ready in ${k.minutes} minutes.`,
  };
}

export default async function RecipePage({ params }: PageProps<"/recipes/[slug]">) {
  const { slug } = await params;
  const k = kitBySlug(slug);
  if (!k) notFound();
  // Google's recipe cards need a photo of the dish. Until there are real photos, only the page's place in the site is given.
  const trail = [["Home", ""], ["Recipes", "/recipes"], [k.name, `/recipes/${slug}`]];
  return (
    <>
      <JsonLd
        data={{
          "@type": "BreadcrumbList",
          itemListElement: trail.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${path}` })),
        }}
      />
      <RecipeKitView slug={slug} />
    </>
  );
}
