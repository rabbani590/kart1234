"use client";

import { useT } from "@/lib/i18n";

/** India's food marks: a green dot for vegetarian, a brown triangle for non-vegetarian. */
export function VegMark({ veg }: { veg: boolean }) {
  const t = useT();
  const color = veg ? "#0a8a0a" : "#8b3a1e";
  return (
    <svg viewBox="0 0 16 16" className="mt-0.5 size-4 shrink-0" role="img" aria-label={t(veg ? "Vegetarian" : "Non-vegetarian")}>
      <rect x="1" y="1" width="14" height="14" fill="#fff" stroke={color} strokeWidth="1.6" />
      {veg ? <circle cx="8" cy="8" r="3.6" fill={color} /> : <path d="M8 4l4.2 7.6H3.8z" fill={color} />}
    </svg>
  );
}
