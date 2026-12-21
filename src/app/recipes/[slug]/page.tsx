import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KITS, kitBySlug } from "@/lib/data/recipes";
import { RecipeKitView } from "@/components/recipes/RecipeKitView";

export function generateStaticParams() {
  return KITS.map((k) => ({ slug: k.slug }));
}

export async function generateMetadata({ params }: PageProps<"/recipes/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const k = kitBySlug(slug);
  return k ? { title: `${k.name} kit`, description: k.desc } : { title: "Recipe" };
}

export default async function RecipePage({ params }: PageProps<"/recipes/[slug]">) {
  const { slug } = await params;
  if (!kitBySlug(slug)) notFound();
  return <RecipeKitView slug={slug} />;
}
