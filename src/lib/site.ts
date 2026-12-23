// Public address of the site, used for sitemap, robots, share previews and links in messages.
// https://kart1234.vercel.app serves the same site and must keep working: installed test apps call it.
// Render fills in RENDER_EXTERNAL_URL by itself. "||" so that a blank value counts as not set.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || "https://www.pakkintibasket.in";

/** What a shared link shows besides the page's own title and description. A page with its own picture starts from this. */
export const SHARE = {
  type: "website" as const,
  siteName: "Pakkinti Basket",
  url: "./",
  locale: "en_IN",
  images: [{ url: "/share.png", width: 1200, height: 630, alt: "Pakkinti Basket, groceries delivered in Vuyyuru" }],
};
