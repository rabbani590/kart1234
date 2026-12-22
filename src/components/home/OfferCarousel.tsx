"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { useT } from "@/lib/i18n";
import { useLiteMode } from "@/components/easy/LiteMode";

const OFFERS = [
  { title: "₹100 off your first order", sub: "Use code WELCOME100 on orders above ₹499", art: "🎁", href: "/offers", bg: "bg-gradient-to-br from-kart-green to-kart-green-dark text-white" },
  { title: "Vuyyuru launch offer", sub: "₹50 off with VUYYURU50 on ₹249+", art: "🎉", href: "/offers", bg: "bg-kart-green-deep text-white" },
  { title: "Fresh fruits, up to 30% off", sub: "Picked this morning, at your door in minutes", art: "🍉", href: "/c/fruits-vegetables", bg: "bg-kart-mint text-kart-green-deep" },
  { title: "Free delivery today", sub: "Code FREEDEL, no minimum order", art: "🛵", href: "/offers", bg: "bg-kart-lime text-kart-green-deep" },
];

// The live site promises no offers until the store decides its own.
const WAYS_TO_SHOP = [
  { title: "Order by voice", sub: "Say what you need in Telugu or English.", art: "🎙️", href: "/voice", bg: OFFERS[0].bg, go: "Start speaking" },
  { title: "Shop by pictures", sub: "Tap a picture to hear its name and price.", art: "🖼️", href: "/pictures", bg: OFFERS[2].bg, go: "See pictures" },
  { title: "My regular list", sub: "Save your monthly groceries once. Next month, add them all in one tap.", art: "🗒️", href: "/regular-list", bg: OFFERS[1].bg, go: "Open list" },
];
const SLIDES: (typeof OFFERS[number] & { go?: string })[] = SAMPLE_DATA ? OFFERS : WAYS_TO_SHOP;

// Auto-sliding offer banners. Pauses on hover or touch, and when reduced motion is on.
export function OfferCarousel() {
  const ref = useRef<HTMLDivElement>(null);
  const t = useT();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const lite = useLiteMode();

  const go = (n: number) => {
    const el = ref.current;
    if (!el) return;
    const next = (n + SLIDES.length) % SLIDES.length;
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    if (paused || lite || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => go(i + 1), 4000);
    return () => clearInterval(id);
  }, [i, paused, lite]);

  return (
    <section className="relative mt-5" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onTouchStart={() => setPaused(true)}>
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          setI(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-[18px]"
        aria-roledescription="carousel"
        aria-label={t("Offers")}
      >
        {SLIDES.map((s, n) => (
          <Link
            key={s.title}
            href={s.href}
            aria-roledescription="slide"
            aria-label={`${n + 1} / ${SLIDES.length}: ${t(s.title)}`}
            className={`relative flex min-h-[150px] w-full shrink-0 snap-start flex-col justify-center overflow-hidden px-6 py-5 sm:min-h-[170px] sm:px-8 ${s.bg}`}
          >
            <h2 className="max-w-[70%] text-xl font-extrabold sm:text-2xl">{t(s.title)}</h2>
            <p className="mt-1 max-w-[70%] text-sm opacity-90 sm:text-base">{t(s.sub)}</p>
            <span className="mt-3 self-start rounded-lg bg-white/95 px-3.5 py-2 text-sm font-bold text-kart-green-dark">{t(s.go ?? "Shop now")}</span>
            <span className="absolute right-6 bottom-3 text-6xl sm:text-7xl" aria-hidden>
              {s.art}
            </span>
          </Link>
        ))}
      </div>
      <div className="mt-1.5 flex justify-center gap-0.5">
        {SLIDES.map((s, n) => (
          <button
            key={s.title}
            type="button"
            aria-label={t("Show offer {n}", { n: n + 1 })}
            aria-current={i === n}
            onClick={() => go(n)}
            className="grid h-6 min-w-6 place-items-center"
          >
            <span className={`block h-2 rounded-full transition-all ${i === n ? "w-6 bg-kart-green" : "w-2 bg-kart-mint-2"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}
