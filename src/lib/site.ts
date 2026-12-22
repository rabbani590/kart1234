// Public address of the site, used for sitemap, robots and share previews.
// Render fills in RENDER_EXTERNAL_URL by itself. "||" so that a blank value counts as not set.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || "https://kart1234.vercel.app";
