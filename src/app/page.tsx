import Link from "next/link";
import { CategoryTiles } from "@/components/catalog/CategoryTiles";
import { ProductRow } from "@/components/catalog/ProductRow";
import { Countdown } from "@/components/home/Countdown";
import { OfferCarousel } from "@/components/home/OfferCarousel";
import { AskKartAI } from "@/components/home/AskKartAI";
import { OrderAgain } from "@/components/home/OrderAgain";
import { brandSlug, getBestsellers, getBrands, getCategories, getDeals, getProducts } from "@/lib/api";
import { T } from "@/components/i18n/T";
import { RecipeRow } from "@/components/recipes/RecipeCard";
import { COLLECTIONS, KITS, kitsIn } from "@/lib/data/recipes";
import { LocalTiles } from "@/components/home/LocalTiles";
import { FestivalBanner } from "@/components/festivals/FestivalBanner";
import { MandiTeaser } from "@/components/mandi/MandiBoard";
import { HomeQuick } from "@/components/easy/HomeQuick";
import { HomeShops } from "@/components/shops/HomeShops";
import { EasyTiles } from "@/components/easy/EasyTiles";

const FEATURED = ["andhra-chicken-curry", "chicken-biryani", "gongura-mutton", "tomato-pappu", "gutti-vankaya", "paneer-butter-masala", "fish-pulusu", "sambar", "egg-curry", "pulihora"];

export default async function HomePage() {
  const [categories, bestsellers, fruits, dairy, snacks] = await Promise.all([
    getCategories(),
    getBestsellers(),
    getProducts("fruits-vegetables"),
    getProducts("dairy-breakfast"),
    getProducts("snacks"),
  ]);
  const deals = getDeals(20);
  const drinks = await getProducts("drinks");
  const coolDrinks = ["Soft Drinks", "Milk Drinks & Lassi", "Juices", "Ice Creams", "Water & Soda"]
    .flatMap((sub) => drinks.filter((p) => p.subcategory === sub))
    .filter((p, i, a) => a.findIndex((x) => x.group === p.group) === i);
  const featured = FEATURED.map((s) => KITS.find((k) => k.slug === s)!).filter(Boolean);
  const brands = getBrands().slice(0, 12);
  const farmFresh = (await getProducts()).filter((p) => p.tags?.includes("farm"));

  return (
    <>
      <h1 className="sr-only"><T>Pakkinti Basket: groceries delivered in minutes</T></h1>
      <HomeQuick />

      <OfferCarousel />

      <HomeShops />

      <EasyTiles />

      <FestivalBanner />

      <LocalTiles />

      <AskKartAI />

      <section className="mt-7">
        <h2 className="mb-3.5 text-xl font-bold tracking-tight"><T>Shop by category</T></h2>
        <CategoryTiles categories={categories} />
      </section>

      <section className="mt-9 rounded-3xl bg-gradient-to-br from-orange-50 to-amber-50 p-4 sm:p-5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold tracking-tight">🍛 <T>What are you cooking today?</T></h2>
            <p className="text-sm text-kart-muted"><T>Ready recipe kits: every ingredient in one tap</T></p>
          </div>
          <Link href="/recipes" className="shrink-0 text-[15px] font-semibold text-kart-green"><T>See all</T></Link>
        </div>
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5">
          {COLLECTIONS.map((c) => (
            <Link
              key={c.id}
              href={`/recipes?c=${c.id}`}
              className="flex w-[84px] shrink-0 flex-col items-center gap-1 text-center text-xs leading-tight font-semibold"
            >
              <span className="grid size-16 place-items-center rounded-2xl bg-white text-3xl shadow-kart">{c.icon}</span>
              <T>{c.name}</T>
            </Link>
          ))}
        </div>
      </section>

      <RecipeRow title="Popular curry kits" subtitle="Andhra favourites for 4, scale to any number" kits={featured} href="/recipes?c=curries" />

      <OrderAgain variant="row" />

      <ProductRow
        title="Farm fresh from Vuyyuru farmers"
        products={farmFresh}
        href="/farm-fresh"
        extra={<span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-800">🌱 <T>Picked this morning</T></span>}
      />

      <MandiTeaser />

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

      <ProductRow title="Cool drinks & refreshers" products={coolDrinks} href="/c/drinks" />

      <RecipeRow title="Party & festival packs" subtitle="House party, sudden guests, Sankranti, pooja and more" kits={[...kitsIn("packs"), ...kitsIn("drinks").filter((k) => k.slug === "cool-drinks-party" || k.slug === "summer-coolers")]} href="/recipes?c=packs" />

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
