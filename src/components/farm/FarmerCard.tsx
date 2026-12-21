import Link from "next/link";
import { T } from "@/components/i18n/T";
import type { Farm } from "@/lib/data/farms";

// Who grew it: shown on farm-fresh product pages and the farm-fresh section.
export function FarmerCard({ farm, link = true }: { farm: Farm; link?: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-green-200 bg-gradient-to-br from-green-50 to-lime-50 p-3.5">
      <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-3xl shadow-kart">{farm.icon}</span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="text-xs font-bold tracking-wide text-green-800 uppercase">🌱 <T>Local farm-fresh</T></p>
        <p className="text-base font-extrabold">
          <T>{farm.farmer}</T> · <T>{farm.village}</T>
        </p>
        <p className="text-kart-muted">
          <T>{farm.grows}</T>
        </p>
        <p className="mt-1 text-xs font-semibold text-green-800">
          🕔 <T>{farm.picked}</T> · 📍 <T vars={{ n: farm.km }}>{"{n} km from our store"}</T>
        </p>
        {link && (
          <Link href="/farm-fresh" className="mt-1.5 inline-block text-[13px] font-bold text-kart-green">
            <T>Meet all our farmers</T> ›
          </Link>
        )}
      </div>
    </div>
  );
}
