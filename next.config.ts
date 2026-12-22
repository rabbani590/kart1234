import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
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
