import Link from "next/link";
import { CategoryTiles } from "@/components/catalog/CategoryTiles";
import { BrandRow, LiveRow, SoonNote } from "@/components/catalog/LiveShop";
import { Countdown } from "@/components/home/Countdown";
import { OfferCarousel } from "@/components/home/OfferCarousel";
import { AskKartAI } from "@/components/home/AskKartAI";
import { OrderAgain } from "@/components/home/OrderAgain";
import { RecentlyViewed } from "@/components/catalog/RecentlyViewed";
import { getCategories } from "@/lib/api";
import { JsonLd } from "@/components/seo/JsonLd";
import { CONTACT_PHONE, SUPPORT_EMAIL } from "@/lib/data/help";
import { SITE_URL } from "@/lib/site";
import { seoPages } from "@/server/seo";
import { T } from "@/components/i18n/T";
import { RecipeRow } from "@/components/recipes/RecipeCard";
import { COLLECTIONS, KITS, kitsIn } from "@/lib/data/recipes";
import { LocalTiles } from "@/components/home/LocalTiles";
import { FestivalBanner } from "@/components/festivals/FestivalBanner";
import { MandiTeaser } from "@/components/mandi/MandiBoard";
import { HomeQuick } from "@/components/easy/HomeQuick";
import { HomeShops } from "@/components/shops/HomeShops";
import { FeaturedRow } from "@/components/promotions/FeaturedRow";
import { RationCard } from "@/components/ration/RationCard";
import { RunningLowCard } from "@/components/running-low/RunningLowCard";
import { EasyTiles } from "@/components/easy/EasyTiles";

const FEATURED = ["andhra-chicken-curry", "chicken-biryani", "gongura-mutton", "tomato-pappu", "gutti-vankaya", "paneer-butter-masala", "fish-pulusu", "sambar", "egg-curry", "pulihora"];

const COOL = ["Soft Drinks", "Milk Drinks & Lassi", "Juices", "Ice Creams", "Water & Soda"];

export default async function HomePage() {
  const [categories, sold] = await Promise.all([getCategories(), seoPages()]);
  const featured = FEATURED.map((s) => KITS.find((k) => k.slug === s)!).filter(Boolean);

  return (
    <>
      {/* Tells Google the site's name, logo and contact. Add an address here once the store has one. */}
      <JsonLd
        data={{
          "@graph": [
            { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Pakkinti Basket", alternateName: ["పక్కింటి బాస్కెట్", "PakkintiBasket"], url: `${SITE_URL}/`, publisher: { "@id": `${SITE_URL}/#store` } },
            {
              "@type": "OnlineStore",
              "@id": `${SITE_URL}/#store`,
              name: "Pakkinti Basket",
              url: `${SITE_URL}/`,
              logo: `${SITE_URL}/icons/icon-512.png`,
              image: `${SITE_URL}/share.png`,
              contactPoint: { "@type": "ContactPoint", contactType: "customer service", telephone: CONTACT_PHONE, email: SUPPORT_EMAIL, availableLanguage: ["Telugu", "English"] },
              hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", merchantReturnLink: `${SITE_URL}/refunds` },
              areaServed: ["Vuyyuru", "Kankipadu", "Pamarru", "Pamidimukkala"].map((name) => ({ "@type": "Place", name: `${name}, Andhra Pradesh, India` })),
            },
          ],
        }}
      />
      <h1 className="sr-only"><T>Pakkinti Basket: online grocery delivery in Vuyyuru</T></h1>
      <RunningLowCard />
      <HomeQuick />

      <OfferCarousel />

      <HomeShops />

      <Link href="/daily" className="mt-6 flex items-center gap-4 rounded-3xl bg-gradient-to-br from-sky-100 to-kart-mint p-4 hover:brightness-[0.98] sm:p-5">
        <span className="text-4xl" aria-hidden>🥛</span>
        <span className="min-w-0 flex-1">
          <b className="block text-lg leading-tight"><T>Milk and eggs every morning, tiffin every day</T></b>
          <span className="text-sm text-kart-ink/80"><T>Choose once. Skip any day. Pay at the door.</T></span>
        </span>
        <span className="text-2xl" aria-hidden>›</span>
      </Link>

      <SoonNote sells={sold.state === "found" && sold.value.products.length > 0} />

      <FeaturedRow />

      <EasyTiles />

      <RationCard />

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
      <RecentlyViewed />

      <LiveRow
        title="Farm fresh from Vuyyuru farmers"
        pick={{ tag: "farm" }}
        href="/farm-fresh"
        extra={<span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-800">🌱 <T>Picked this morning</T></span>}
      />

      <MandiTeaser />

      <LiveRow
        title="Deals of the day"
        pick={{ minOff: 20 }}
        extra={
          <span className="flex items-center gap-2 text-sm text-kart-muted">
            <T>Ends in</T> <Countdown />
          </span>
        }
      />

      <LiveRow title="Bestsellers" pick={{ tag: "bestseller" }} />

      <LiveRow title="Cool drinks & refreshers" pick={{ category: "drinks", subcategories: COOL }} href="/c/drinks" />

      <RecipeRow title="Party & festival packs" subtitle="House party, sudden guests, Sankranti, pooja and more" kits={[...kitsIn("packs"), ...kitsIn("drinks").filter((k) => k.slug === "cool-drinks-party" || k.slug === "summer-coolers")]} href="/recipes?c=packs" />

      <BrandRow />

      <LiveRow title="Fruits & Vegetables" pick={{ category: "fruits-vegetables" }} href="/c/fruits-vegetables" />
      <LiveRow title="Dairy & Breakfast" pick={{ category: "dairy-breakfast" }} href="/c/dairy-breakfast" />
      <LiveRow title="Snacks & Munchies" pick={{ category: "snacks" }} href="/c/snacks" />

      <section className="mt-11 grid gap-5 rounded-[18px] bg-kart-offwhite p-6 md:grid-cols-3">
        {[
          ["⚡", "Fast delivery", "Usually 10 to 30 minutes, depending on your village."],
          ["🏷️", "Fair prices", "Always at or below MRP, and you see every charge before you order."],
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
