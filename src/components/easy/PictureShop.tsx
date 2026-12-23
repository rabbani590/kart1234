"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { allProducts, onePerGroup } from "@/lib/api";
import { SoonNote } from "@/components/catalog/LiveShop";
import { categories } from "@/lib/data/categories";
import { useCart } from "@/lib/store/cart";
import { useCatalogVersion, useShopStock } from "@/lib/store/catalog-admin";
import { say } from "@/lib/speech";
import { rupee } from "@/lib/format";
import { useLang, useT, useUnit } from "@/lib/i18n";
import type { Product } from "@/lib/types";

const SpeakerIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
  </svg>
);

function useSpeak() {
  const lang = useLang((s) => s.lang);
  return (text: string) => say(text, lang === "te" ? "te-IN" : "en-IN");
}

// /pictures: shop by big pictures, very few words. Tap a picture to hear its name
// and price read aloud (Telugu when the phone has a Telugu voice).
export function PictureShop() {
  const c = useSearchParams().get("c");
  const category = categories.find((x) => x.slug === c);
  return category ? <Products slug={category.slug} icon={category.icon} name={category.name} /> : <PictureCategories />;
}

/** Also what the page shows before the address is read, so it is never blank. */
export function PictureCategories() {
  const t = useT();
  const speak = useSpeak();
  return (
    <div className="mt-5 mb-24">
      <Intro />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {categories.map((cat) => (
          <Link
            key={cat.slug}
            href={`/pictures?c=${cat.slug}`}
            onClick={() => speak(t(cat.name))}
            className="flex flex-col items-center rounded-3xl border-2 border-kart-line bg-white p-3 text-center hover:border-kart-green active:bg-kart-mint"
          >
            <span className="grid aspect-square w-full place-items-center rounded-2xl bg-kart-offwhite text-[72px] leading-none sm:text-[88px]" aria-hidden>
              {cat.icon}
            </span>
            <span className="mt-2 text-lg leading-tight font-bold">{t(cat.name)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Intro() {
  const t = useT();
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-gradient-to-br from-sky-100 to-cyan-50 p-4">
      <span className="text-4xl" aria-hidden>🖼️</span>
      <div>
        <h1 className="text-xl font-extrabold sm:text-2xl">{t("Shop by pictures")}</h1>
        <p className="text-[15px] text-kart-muted">🔊 {t("Tap a picture to hear its name and price.")}</p>
      </div>
    </div>
  );
}

function Products({ slug, icon, name }: { slug: string; icon: string; name: string }) {
  const t = useT();
  useCatalogVersion();
  const list = onePerGroup(allProducts().filter((p) => p.category === slug));
  return (
    <div className="mt-5 mb-24">
      <Link href="/pictures" className="inline-flex items-center gap-2 rounded-2xl bg-kart-offwhite px-4 py-3 text-lg font-bold hover:bg-kart-mint">
        <span className="text-2xl" aria-hidden>⬅️</span> {t("All pictures")}
      </Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-extrabold">
        <span className="text-4xl" aria-hidden>{icon}</span> {t(name)}
      </h1>
      <p className="text-[15px] text-kart-muted">🔊 {t("Tap a picture to hear its name and price.")}</p>
      {!list.length && <SoonNote always />}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {list.map((p) => (
          <PictureCard key={p.id} p={p} />
        ))}
      </div>
    </div>
  );
}

/** One product as a big picture: tap it to hear the name and price. */
export function PictureCard({ p }: { p: Product }) {
  const t = useT();
  const unit = useUnit();
  const lang = useLang((s) => s.lang);
  const speak = useSpeak();
  const qty = useCart((s) => s.items[p.id] ?? 0);
  const add = useCart((s) => s.add);
  const remove = useCart((s) => s.remove);
  const stock = useShopStock(p.id); // null while loading
  const full = stock !== null && qty >= stock;
  const spoken = lang === "te" ? `${t(p.name)}, ${unit(p.unit)}, ${p.price} రూపాయలు` : `${p.name}, ${p.unit}, ${p.price} rupees`;

  return (
    <div className={`flex flex-col rounded-3xl border-2 bg-white p-2.5 ${qty ? "border-kart-green" : "border-kart-line"}`}>
      <button
        type="button"
        onClick={() => speak(spoken)}
        aria-label={`${t(p.name)}, ${unit(p.unit)}, ${rupee(p.price)}. ${t("Tap to hear")}`}
        className="relative grid aspect-square w-full place-items-center rounded-2xl bg-kart-offwhite text-[84px] leading-none active:bg-kart-mint"
      >
        {p.icon}
        <span className="absolute top-2 right-2 grid size-9 place-items-center rounded-full bg-white text-kart-green-dark shadow-kart">
          <SpeakerIcon />
        </span>
      </button>
      <p className="mt-2 line-clamp-1 text-center text-[15px] font-semibold">{t(p.name)}</p>
      <p className="text-center text-2xl font-extrabold">{rupee(p.price)}</p>
      <p className="text-center text-sm text-kart-muted">{unit(p.unit)}</p>
      {qty ? (
        <div className="mt-2 flex items-center justify-between rounded-2xl bg-kart-green text-white">
          <button type="button" aria-label={t("One less")} onClick={() => remove(p.id)} className="grid h-14 w-14 place-items-center text-3xl font-extrabold">
            −
          </button>
          <span className="text-2xl font-extrabold" aria-live="polite">{qty}</span>
          <button type="button" aria-label={t("One more")} onClick={() => add(p.id)} disabled={full} className="grid h-14 w-14 place-items-center text-3xl font-extrabold disabled:opacity-40">
            +
          </button>
        </div>
      ) : full ? (
        <p className="mt-2 grid h-14 place-items-center rounded-2xl bg-kart-offwhite text-center text-[15px] leading-tight font-bold text-kart-muted">{t("Sold out for now")}</p>
      ) : (
        <button
          type="button"
          onClick={() => add(p.id)}
          aria-label={`${t("Add to cart")}: ${t(p.name)}`}
          className="mt-2 grid h-14 place-items-center rounded-2xl border-2 border-kart-green text-4xl font-extrabold text-kart-green hover:bg-kart-mint"
        >
          +
        </button>
      )}
    </div>
  );
}
