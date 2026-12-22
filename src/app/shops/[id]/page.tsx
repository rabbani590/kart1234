import type { Metadata } from "next";
import { Suspense } from "react";
import { ShopPageView } from "@/components/shops/ShopPageView";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_URL } from "@/lib/site";
import { seoShop } from "@/server/seo";

const SCHEMA_TYPE: Record<string, string> = { restaurant: "Restaurant", medical: "Pharmacy", grocery: "GroceryStore", bakery: "Bakery" };

export async function generateMetadata({ params }: PageProps<"/shops/[id]">): Promise<Metadata> {
  const r = await seoShop((await params).id);
  if (r.state !== "found") return { title: "Shop", ...(r.state === "missing" ? { robots: { index: false } } : {}) };
  const s = r.value;
  const place = s.areaName ? ` in ${s.areaName}` : "";
  return {
    title: `${s.name}${place}: order online`,
    description: `Order from ${s.name}${place} on Pakkinti Basket and get it delivered to your home. ${s.address}`.trim(),
    alternates: { canonical: `/shops/${s.id}` },
  };
}

/** The shop for Google: the name, address and phone its owner typed. */
async function ShopFacts({ params }: Pick<PageProps<"/shops/[id]">, "params">) {
  const r = await seoShop((await params).id);
  if (r.state !== "found") return null;
  const s = r.value;
  return (
    <JsonLd
      data={{
        "@type": SCHEMA_TYPE[s.kind] ?? "Store",
        name: s.name,
        url: `${SITE_URL}/shops/${s.id}`,
        telephone: s.phone,
        address: { "@type": "PostalAddress", streetAddress: s.address, addressLocality: s.areaName, addressRegion: "Andhra Pradesh", addressCountry: "IN" },
      }}
    />
  );
}

// Shops are added while the site runs, so any id opens and its items load in the browser.
export async function generateStaticParams() {
  return [{ id: "ST01" }];
}

export default function ShopPage({ params }: PageProps<"/shops/[id]">) {
  return (
    <>
      <Suspense fallback={null}>
        <ShopFacts params={params} />
      </Suspense>
      {/* A tall fallback: with nothing on the page the browser opens it scrolled down to the footer. */}
      <Suspense fallback={<div className="mt-5 min-h-screen animate-pulse rounded-3xl bg-kart-offwhite" />}>
        {params.then(({ id }) => (
          <ShopPageView id={id.toUpperCase()} />
        ))}
      </Suspense>
    </>
  );
}
