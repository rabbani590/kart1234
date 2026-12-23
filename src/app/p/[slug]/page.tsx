import type { Metadata } from "next";
import Link from "next/link";
import { DeliveryMinutes } from "@/components/location/DeliveryMinutes";
import { Suspense } from "react";
import { JsonLd, starsFact, Trail } from "@/components/seo/JsonLd";
import { seoProduct } from "@/server/seo";
import { SITE_URL } from "@/lib/site";
import type { Product } from "@/lib/types";
import { AdminProductView, LiveName } from "@/components/catalog/LiveCatalog";
import { PriceBlock } from "@/components/catalog/PriceBlock";
import { RecentlyViewed } from "@/components/catalog/RecentlyViewed";
import { ProductRow } from "@/components/catalog/ProductRow";
import { AddToCart } from "@/components/ui/AddToCart";
import { boughtTogether } from "@/lib/ai/assistant";
import { brandSlug, discountOf, getCategory, getProduct, getProducts, getSimilar, variantsOf } from "@/lib/api";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { ReviewList } from "@/components/reviews/ReviewList";
import { ProductRating } from "@/components/reviews/Stars";
import { T } from "@/components/i18n/T";
import { RecipeRow } from "@/components/recipes/RecipeCard";
import { KITS } from "@/lib/data/recipes";
import { farmByBrand } from "@/lib/data/farms";
import { FarmerCard } from "@/components/farm/FarmerCard";
import { PacketFacts } from "@/components/diet/PacketFacts";
import { MandiNote } from "@/components/mandi/MandiNote";

export async function generateStaticParams() {
  const all = await getProducts();
  // Next.js wants at least one page to make in advance; the live site has no built-in products.
  return all.length ? all.map((p) => ({ slug: p.slug })) : [{ slug: "product" }];
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const r = await seoProduct(slug);
  if (r.state === "missing") return { title: "Product", robots: { index: false } };
  if (r.state === "unknown") return { title: "Product" };
  const p = r.value.product;
  return {
    title: `${p.name} (${p.unit})`,
    description: `Buy ${p.name}, ${p.unit}, for ₹${p.price} online in Vuyyuru with home delivery from Pakkinti Basket. ${p.description}`.trim(),
  };
}

/** The product for Google: its real price and whether it is in stock. */
async function ProductFacts({ slug }: { slug: string }) {
  const r = await seoProduct(slug);
  if (r.state !== "found") return null;
  const p = r.value.product;
  const cat = await getCategory(p.category);
  return (
    <>
      <Trail steps={[...(cat ? [[cat.name, `/c/${cat.slug}`] as [string, string]] : []), [p.name, `/p/${p.slug}`]]} />
      <ProductLd p={p} inStock={r.value.inStock} stars={r.value.stars} />
    </>
  );
}

function ProductLd({ p, inStock, stars }: { p: Product; inStock: boolean; stars?: { rating: number; ratingCount: number } }) {
  return (
    <JsonLd
      data={{
        "@type": "Product",
        name: `${p.name} ${p.unit}`,
        ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
        ...(p.description ? { description: p.description } : {}),
        category: p.subcategory,
        ...starsFact(stars),
        offers: {
          "@type": "Offer",
          url: `${SITE_URL}/p/${p.slug}`,
          priceCurrency: "INR",
          price: p.price,
          availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`,
        },
      }}
    />
  );
}

export default async function ProductPage({ params }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  // Products the store added are looked up in the browser; on the live site that is all of them.
  const p = SAMPLE_DATA ? await getProduct(slug) : null;
  const facts = (
    <Suspense fallback={null}>
      <ProductFacts slug={slug} />
    </Suspense>
  );
  if (!p)
    return (
      <>
        {facts}
        <AdminProductView slug={slug} />
      </>
    );
  const [cat, similar] = await Promise.all([getCategory(p.category), getSimilar(p)]);
  const off = discountOf(p);
  const together = boughtTogether(p);
  const farm = farmByBrand(p.brand);
  const cookWith = KITS.filter((k) => k.lines.some((l) => l.group === p.group)).slice(0, 10);

  return (
    <>
      <nav aria-label="Breadcrumb" className="mt-4 text-sm text-kart-muted">
        <Link href="/" className="hover:text-kart-green">
          <T>Home</T>
        </Link>
        {" / "}
        {cat && (
          <Link href={`/c/${cat.slug}`} className="hover:text-kart-green">
            <T>{cat.name}</T>
          </Link>
        )}
        {" / "}
        <span className="text-kart-ink">
          <T>{p.name}</T>
        </span>
      </nav>

      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div className="relative grid aspect-square place-items-center rounded-3xl border border-kart-line bg-kart-offwhite text-[160px]">
          {off > 0 && (
            <span className="absolute top-4 left-4 rounded-lg bg-kart-green px-2.5 py-1 text-sm font-extrabold text-white">
              {off}% <T>OFF</T>
            </span>
          )}
          <span aria-hidden>{p.icon}</span>
        </div>

        <div>
          <DeliveryMinutes className="text-xs" />
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            <LiveName id={p.id} name={p.name} />
          </h1>
          <p className="mt-1 text-kart-muted">
            <Link href={`/brand/${brandSlug(p.brand)}`} className="font-semibold text-kart-green hover:underline">
              <T>{p.brand}</T>
            </Link>{" "}
            · <T unit>{p.unit}</T>
            <ProductRating p={p} className="ml-2" />
          </p>

          {variantsOf(p).length > 1 && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-bold"><T>Pack size</T></p>
              <div className="flex flex-wrap gap-2.5">
                {variantsOf(p).map((v) => (
                  <Link
                    key={v.id}
                    href={`/p/${v.slug}`}
                    aria-current={v.id === p.id ? "page" : undefined}
                    className={`rounded-xl border-2 px-4 py-2.5 text-sm ${
                      v.id === p.id ? "border-kart-green bg-kart-mint" : "border-kart-line hover:border-kart-green"
                    }`}
                  >
                    <b className="block">
                      <T unit>{v.unit}</T>
                    </b>
                    ₹{v.price}
                    {discountOf(v) > 0 && <span className="ml-1.5 font-bold text-kart-green-dark">{discountOf(v)}% <T>off</T></span>}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-kart-line p-4">
            <div>
              <PriceBlock id={p.id} price={p.price} mrp={p.mrp} large />
              <p className="mt-1 text-xs text-kart-muted"><T>Inclusive of all taxes</T></p>
            </div>
            <AddToCart id={p.id} size="lg" />
          </div>

          {farm && (
            <div className="mt-4">
              <FarmerCard farm={farm} />
            </div>
          )}
          <MandiNote product={p} />

          <ul className="mt-6 grid grid-cols-3 gap-3 text-center text-xs font-semibold">
            {[
              ["⚡", "Superfast delivery"],
              ["🏷️", "Best prices"],
              ["↩️", "Easy returns"],
            ].map(([i, t]) => (
              <li key={t} className="rounded-xl bg-kart-offwhite p-3">
                <span className="block text-2xl">{i}</span>
                <T>{t}</T>
              </li>
            ))}
          </ul>

          <section className="mt-6">
            <h2 className="mb-2 font-bold"><T>Product details</T></h2>
            <p className="text-kart-muted">
              <T>{p.description}</T>
            </p>
            <dl className="mt-3 grid grid-cols-[120px_1fr] gap-y-1.5 text-sm">
              <dt className="text-kart-muted">
                <T>Brand</T>
              </dt>
              <dd>
                <T>{p.brand}</T>
              </dd>
              <dt className="text-kart-muted">
                <T>Unit</T>
              </dt>
              <dd>
                <T unit>{p.unit}</T>
              </dd>
              <dt className="text-kart-muted">
                <T>Category</T>
              </dt>
              <dd>
                <T>{p.subcategory}</T>
              </dd>
            </dl>
          </section>
          <PacketFacts product={p} />
        </div>
      </div>

      <ReviewList kind="product" id={p.id} />

      {cookWith.length > 0 && <RecipeRow title="Recipes with this item" kits={cookWith} href="/recipes" />}
      {together.length > 0 && <ProductRow title="Frequently bought together" products={together} />}
      {similar.length > 0 && <ProductRow title="You might also like" products={similar} href={`/c/${p.category}`} />}
      <RecentlyViewed current={p.id} />

      {facts}
    </>
  );
}
