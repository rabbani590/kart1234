import type { NextConfig } from "next";

// Invented data (src/lib/sample-data.ts) is for test copies only, never for the live site.
const live = process.env.VERCEL ? !["preview", "development"].includes(process.env.VERCEL_ENV ?? "") : !!process.env.RENDER;

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SAMPLE_DATA: process.env.SAMPLE_DATA || (live ? "off" : "on") },
  // Other sites can't show Pakkinti Basket inside a frame (tricked taps), and personal API answers are never cached.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }, { key: "X-Robots-Tag", value: "noindex" }] },
    ];
  },
  // Receipts (src/server/receipt.ts) read their fonts from disk, so the server needs those files too,
  // in every route that can deliver an order (the receipt is emailed then).
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/api/**/*": ["./src/server/fonts/*.ttf"] },
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  // One address for people and Google. Without this the name without www is a second copy of the site, with its own cart and login.
  // Never make pakkintibasket.in the main name in Vercel while this is here: the two would send visitors round in circles.
  redirects: async () => [
    { source: "/:path((?!api/).*)", has: [{ type: "host", value: "pakkintibasket.in" }], destination: "https://www.pakkintibasket.in/:path", permanent: true },
    { source: "/account/payments", destination: "/account", permanent: false }, // saved cards and UPI IDs are gone: Cashfree's page asks for them
  ],
  // Browser version of the rider and store app (partner-app/), a static page in public/partner.
  // Browser version of the customer app (customer-app/) in public/app; it has its own pages below /app.
  rewrites: async () => [
    { source: "/partner", destination: "/partner/index.html" },
    { source: "/app/:path*", destination: "/app/index.html" },
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
