// Public address of the site, used for sitemap, robots, share previews and links in messages.
// https://kart1234.vercel.app serves the same site and must keep working: installed test apps call it.
// Render fills in RENDER_EXTERNAL_URL by itself. "||" so that a blank value counts as not set.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || process.env.RENDER_EXTERNAL_URL || "https://www.pakkintibasket.in";
