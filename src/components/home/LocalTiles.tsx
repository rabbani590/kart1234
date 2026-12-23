import Link from "next/link";
import { T } from "@/components/i18n/T";

const TILES: [string, string, string, string][] = [
  ["/together", "👥", "Order with neighbours", "from-teal-100 to-kart-mint"],
  ["/voice", "🎙️", "Order by voice", "from-emerald-100 to-lime-50"],
  ["/festivals", "🎉", "Festivals", "from-amber-100 to-orange-50"],
  ["/farm-fresh", "🌱", "Farm fresh", "from-green-100 to-lime-50"],
  ["/pooja", "🪔", "Pooja items", "from-orange-100 to-rose-50"],
  ["/mandi", "📊", "Mandi prices", "from-lime-100 to-kart-mint"],
  ["/meal-planner", "🗓️", "Meal planner", "from-sky-100 to-cyan-50"],
  ["/gym", "💪", "Gym food", "from-red-100 to-orange-50"],
  ["/diet", "🥗", "Food needs", "from-emerald-100 to-teal-50"],
  ["/kids", "🎒", "Kids corner", "from-pink-100 to-amber-50"],
  ["/account/khata", "📒", "Khata", "from-yellow-100 to-amber-50"],
  ["/account/family", "👨‍👩‍👧", "Family account", "from-indigo-100 to-sky-50"],
];

// "Only at your local Pakkinti Basket": the features a big app doesn't have.
export function LocalTiles() {
  return (
    <section className="mt-7">
      <h2 className="mb-3 text-xl font-bold tracking-tight"><T>Only at your local Pakkinti Basket</T></h2>
      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 lg:grid-cols-11">
        {TILES.map(([href, icon, label, bg]) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-1.5 text-center text-[12px] leading-tight font-semibold sm:text-[13px]">
            <span className={`grid aspect-square w-full max-w-20 place-items-center rounded-2xl bg-gradient-to-br ${bg} text-3xl shadow-kart`}>{icon}</span>
            <T>{label}</T>
          </Link>
        ))}
      </div>
    </section>
  );
}
