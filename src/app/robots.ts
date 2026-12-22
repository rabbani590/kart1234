import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Nothing is blocked on purpose. Private pages say "noindex" themselves, and a search engine only
// sees that if it may open them; /api must stay open because pages load their products from it.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}
