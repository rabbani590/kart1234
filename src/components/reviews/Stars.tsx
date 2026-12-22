"use client";

import { useT } from "@/lib/i18n";
import { useProductRating } from "@/lib/store/ratings";
import type { Product } from "@/lib/types";

const STAR = "M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z";

function Star({ full, className }: { full: boolean; className: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`${className} ${full ? "fill-kart-warn" : "fill-kart-line"}`} aria-hidden>
      <path d={STAR} />
    </svg>
  );
}

/** Stars someone gave. */
export function Stars({ n }: { n: number }) {
  const t = useT();
  return (
    <span role="img" aria-label={t("{n} out of 5 stars", { n })} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} full={i <= n} className="size-4" />
      ))}
    </span>
  );
}

const WORDS = ["", "Very bad", "Bad", "Okay", "Good", "Very good"];

/** Five big stars to tap. */
export function StarInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const t = useT();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center">
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={value === i}
          aria-label={`${t("{n} out of 5 stars", { n: i })}: ${t(WORDS[i])}`}
          onClick={() => onChange(i)}
          className="grid size-11 place-items-center rounded-lg"
        >
          <Star full={i <= value} className="size-8" />
        </button>
      ))}
      {value > 0 && <span className="ml-1.5 text-sm font-bold text-kart-muted">{t(WORDS[value])}</span>}
    </div>
  );
}

export const shortCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

/** "★ 4.6 (12)", or nothing while nobody has rated it. */
export function RatingText({ rating, count, className = "" }: { rating: number; count: number; className?: string }) {
  const t = useT();
  if (!count) return null;
  return (
    <span className={`whitespace-nowrap ${className}`} title={t(count === 1 ? "{n} rating" : "{n} ratings", { n: count })}>
      <span className="font-bold text-kart-green-dark">★ {rating.toFixed(1)}</span> ({shortCount(count)})
    </span>
  );
}

export function ProductRating({ p, className }: { p: Pick<Product, "id" | "rating" | "ratingCount">; className?: string }) {
  const { rating, count } = useProductRating(p);
  return <RatingText rating={rating} count={count} className={className} />;
}
