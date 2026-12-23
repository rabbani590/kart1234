import Link from "next/link";
import { T } from "@/components/i18n/T";

const TILES: [string, string, string, string][] = [
  ["/regular-list", "🗒️", "My regular list", "from-amber-100 to-yellow-50"],
  ["/pictures", "🖼️", "Shop by pictures", "from-sky-100 to-cyan-50"],
  ["/for-parents", "👵", "Send to parents", "from-rose-100 to-orange-50"],
  ["/easy", "🌟", "Easy shopping help", "from-kart-mint to-lime-50"],
];

// Home row for the "easy to use" features: big tiles, short words.
export function EasyTiles() {
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-xl font-bold tracking-tight"><T>Shopping made easy</T></h2>
      <div className="grid grid-cols-4 gap-2.5 md:gap-4">
        {TILES.map(([href, icon, label, bg]) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-1.5 text-center text-xs leading-tight min-[400px]:text-[13px] font-bold sm:text-[15px] md:flex-row md:gap-3 md:rounded-2xl md:border md:border-kart-line md:p-3 md:text-left md:hover:shadow-kart">
            <span className={`grid aspect-square w-full max-w-24 place-items-center rounded-2xl md:w-16 md:shrink-0 bg-gradient-to-br ${bg} text-4xl shadow-kart md:text-3xl md:shadow-none`}>{icon}</span>
            <T>{label}</T>
          </Link>
        ))}
      </div>
    </section>
  );
}
