import { photoUrl } from "@/lib/partners";

/** The photo of an item or shop, or its emoji when it has none. `className` sets the box. */
export function Pic({ photo, icon, className }: { photo?: string; icon: string; className: string }) {
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden ${className}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- already small and kept by the browser; Vercel's image service costs money */}
      {photo ? <img src={photoUrl(photo)} alt="" loading="lazy" className="size-full object-cover" /> : icon}
    </span>
  );
}
