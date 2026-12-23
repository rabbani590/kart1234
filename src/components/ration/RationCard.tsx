import Link from "next/link";
import { T } from "@/components/i18n/T";
import { RATION_PEOPLE } from "@/lib/ration";

// Home page: a month's groceries, one tap for the size of the family.
export function RationCard() {
  return (
    <section className="mt-6 rounded-3xl bg-gradient-to-br from-amber-100 via-kart-mint to-lime-50 p-4 sm:p-5">
      <h2 className="text-xl font-bold tracking-tight">🧺 <T>Monthly ration</T></h2>
      <p className="text-sm text-kart-muted"><T>Rice, dal, oil and more for the whole month, within your budget.</T></p>
      <div className="mt-3 flex flex-wrap gap-2">
        {RATION_PEOPLE.map((n) => (
          <Link key={n} href={`/monthly-ration?people=${n}`} className="flex-1 rounded-xl bg-white px-3 py-3 text-center font-bold whitespace-nowrap shadow-kart hover:bg-kart-mint sm:flex-none sm:px-6">
            {n} <T>people</T>
          </Link>
        ))}
      </div>
    </section>
  );
}
