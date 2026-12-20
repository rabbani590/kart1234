import Link from "next/link";
import { CategoryTiles } from "@/components/catalog/CategoryTiles";
import { ProductRow } from "@/components/catalog/ProductRow";
import { getBestsellers, getCategories, getProducts } from "@/lib/api";

export default async function HomePage() {
  const [categories, bestsellers, fruits, dairy, snacks] = await Promise.all([
    getCategories(),
    getBestsellers(),
    getProducts("fruits-vegetables"),
    getProducts("dairy-breakfast"),
    getProducts("snacks"),
  ]);

  return (
    <>
      {/* Hero banners */}
      <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="relative flex min-h-[200px] flex-col justify-center overflow-hidden rounded-[18px] bg-gradient-to-br from-kart-green to-kart-green-dark p-7 text-white sm:col-span-2 lg:col-span-1">
          <span className="mb-2.5 self-start rounded-full bg-kart-lime px-2.5 py-1 text-xs font-bold text-kart-green-deep">
            ⚡ 10-minute delivery in Vuyyuru
          </span>
          <h1 className="text-[26px] leading-tight font-extrabold tracking-tight sm:text-3xl">
            Fresh groceries,
            <br />
            at your door in minutes
          </h1>
          <p className="mt-2 mb-4 max-w-sm opacity-90">
            Fruits, vegetables, dairy and daily essentials, picked fresh from a store near you.
          </p>
          <Link
            href="/c/fruits-vegetables"
            className="self-start rounded-lg bg-white px-4 py-2.5 font-bold text-kart-green-dark"
          >
            Shop now
          </Link>
          <span className="absolute right-5 bottom-2 hidden text-7xl sm:block" aria-hidden>
            🥬🍅
          </span>
        </div>
        <Banner href="/c/fruits-vegetables" title="Farm-fresh fruits" sub="Up to 30% off this week" art="🍎" tone="mint" />
        <Banner href="/c/dairy-breakfast" title="Dairy & breakfast" sub="Milk, eggs, bread and more" art="🥛" tone="deep" />
      </section>

      <section className="mt-9">
        <h2 className="mb-3.5 text-xl font-bold tracking-tight">Shop by category</h2>
        <CategoryTiles categories={categories} />
      </section>

      <ProductRow title="Bestsellers" products={bestsellers} />
      <ProductRow title="Fruits & Vegetables" products={fruits} href="/c/fruits-vegetables" />
      <ProductRow title="Dairy & Breakfast" products={dairy} href="/c/dairy-breakfast" />
      <ProductRow title="Snacks & Munchies" products={snacks} href="/c/snacks" />

      <section className="mt-11 grid gap-5 rounded-[18px] bg-kart-offwhite p-6 md:grid-cols-3">
        {[
          ["⚡", "Superfast delivery", "Get your order at your doorstep in about 10 minutes."],
          ["🏷️", "Best prices & offers", "Lower prices than your local store, plus daily deals."],
          ["🥗", "Wide assortment", "Groceries, fresh produce and daily essentials in one place."],
        ].map(([icon, title, text]) => (
          <div key={title} className="flex items-start gap-3.5">
            <span className="grid h-13 w-13 shrink-0 place-items-center rounded-2xl bg-white text-[28px] shadow-kart">
              {icon}
            </span>
            <span>
              <h3 className="font-bold">{title}</h3>
              <p className="text-sm text-kart-muted">{text}</p>
            </span>
          </div>
        ))}
      </section>
    </>
  );
}

function Banner({
  href,
  title,
  sub,
  art,
  tone,
}: {
  href: string;
  title: string;
  sub: string;
  art: string;
  tone: "mint" | "deep";
}) {
  const mint = tone === "mint";
  return (
    <Link
      href={href}
      className={`relative flex min-h-[200px] flex-col justify-center overflow-hidden rounded-[18px] p-7 ${
        mint ? "bg-kart-mint text-kart-green-deep" : "bg-kart-green-deep text-white"
      }`}
    >
      <h2 className="text-xl font-extrabold">{title}</h2>
      <p className="mt-2 mb-4 opacity-90">{sub}</p>
      <span
        className={`self-start rounded-lg px-4 py-2.5 font-bold ${
          mint ? "bg-kart-green text-white" : "bg-white text-kart-green-dark"
        }`}
      >
        Order now
      </span>
      <span className="absolute right-5 bottom-2 text-6xl" aria-hidden>
        {art}
      </span>
    </Link>
  );
}
