import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITE_URL } from "@/lib/site";
import { KITS } from "@/lib/data/recipes";
import { seoPages, seoShops } from "@/server/seo";

const PAGES = ["", "/categories", "/recipes", "/festivals", "/pooja", "/meal-planner", "/gym", "/diet", "/diet/week", "/diet/plates", "/monthly-ration", "/assistant", "/scan-list", "/voice", "/easy", "/daily", "/for-parents", "/help", "/about", "/terms", "/privacy", "/refunds", "/delivery-policy", "/delete-account"];
// Empty until the store sells something, so they are listed only then.
const WITH_PRODUCTS = ["/offers", "/farm-fresh", "/mandi", "/pictures", "/kids"];

// Asks the store what it sells now: new products and shops are listed within 15 minutes.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [sold, shops] = await Promise.all([seoPages(), seoShops()]);
  const live = sold.state === "found" ? sold.value : { products: [], categories: [], brands: [] };
  const open = shops.state === "found" ? shops.value : [];
  return [
    ...PAGES,
    ...(live.products.length ? WITH_PRODUCTS : []),
    ...live.categories.map((c) => `/c/${c}`),
    ...live.brands.map((b) => `/brand/${b}`),
    ...live.products.map((p) => `/p/${p}`),
    ...(open.length ? ["/shops", ...open.map((s) => `/shops/${s.id}`)] : []),
    ...KITS.map((k) => `/recipes/${k.slug}`),
  ].map((path) => ({ url: `${SITE_URL}${path}` }));
}
