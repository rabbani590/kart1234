import Link from "next/link";
import { CategoryTiles } from "@/components/catalog/CategoryTiles";
import { ProductRow } from "@/components/catalog/ProductRow";
import { Countdown } from "@/components/home/Countdown";
import { OfferCarousel } from "@/components/home/OfferCarousel";
import { AskKartAI } from "@/components/home/AskKartAI";
import { OrderAgain } from "@/components/home/OrderAgain";
import { brandSlug, getBestsellers, getBrands, getCategories, getDeals, getProducts } from "@/lib/api";
import { T } from "@/components/i18n/T";

export default async function HomePage() {
  const [categories, bestsellers, fruits, dairy, snacks] = await Promise.all([
    getCategories(),
    getBestsellers(),
    getProducts("fruits-vegetables"),
    getProducts("dairy-breakfast"),
    getProducts("snacks"),
  ]);
  const deals = getDeals(20);
  const brands = getBrands().slice(0, 12);

  return (
    <>
      <h1 className="sr-only"><T>Kart: groceries delivered in minutes</T></h1>
      <OfferCarousel />

      <AskKartAI />

      <section className="mt-7">
        <h2 className="mb-3.5 text-xl font-bold tracking-tight"><T>Shop by category</T></h2>
        <CategoryTiles categories={categories} />
      </section>

      <OrderAgain variant="row" />

      <ProductRow
        title="Deals of the day"
        products={deals}
        extra={
          <span className="flex items-center gap-2 text-sm text-kart-muted">
            <T>Ends in</T> <Countdown />
          </span>
        }
      />

      <ProductRow title="Bestsellers" products={bestsellers} />

      <section className="mt-9">
        <h2 className="mb-3.5 text-xl font-bold tracking-tight"><T>Shop by brand</T></h2>
        <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {brands.map((b) => (
            <Link
              key={b.brand}
              href={`/brand/${brandSlug(b.brand)}`}
              className="flex w-24 shrink-0 flex-col items-center gap-1.5 text-center text-xs font-semibold"
            >
              <span className="grid size-20 place-items-center rounded-full border border-kart-line bg-white text-3xl shadow-kart">
                {b.icon}
              </span>
              <T>{b.brand}</T>
            </Link>
          ))}
        </div>
      </section>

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
              <h3 className="font-bold">
                <T>{title}</T>
              </h3>
              <p className="text-sm text-kart-muted">
                <T>{text}</T>
              </p>
            </span>
          </div>
        ))}
      </section>
    </>
  );
}
