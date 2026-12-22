import type { MetadataRoute } from "next";
import { brandSlug, getBrands, getCategories, getProducts } from "@/lib/api";
import { SITE_URL } from "@/lib/site";
import { KITS } from "@/lib/data/recipes";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cats, products] = await Promise.all([getCategories(), getProducts()]);
  const pages = ["", "/categories", "/recipes", "/shops", "/offers", "/assistant", "/scan-list", "/voice", "/festivals", "/farm-fresh", "/pooja", "/mandi", "/meal-planner", "/easy", "/pictures", "/regular-list", "/for-parents", "/search", "/help", "/about", "/terms", "/privacy", "/delete-account", "/refunds"];
  return [
    ...pages.map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.6 })),
    ...cats.map((c) => ({ url: `${SITE_URL}/c/${c.slug}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...getBrands().map((b) => ({ url: `${SITE_URL}/brand/${brandSlug(b.brand)}`, priority: 0.5 })),
    ...KITS.map((k) => ({ url: `${SITE_URL}/recipes/${k.slug}`, priority: 0.6 })),
    ...products.map((p) => ({ url: `${SITE_URL}/p/${p.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
  ];
}
