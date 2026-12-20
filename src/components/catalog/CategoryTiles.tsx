import Link from "next/link";
import type { Category } from "@/lib/types";
import { T } from "@/components/i18n/T";

export function CategoryTiles({ categories }: { categories: Category[] }) {
  return (
    <div className="grid grid-cols-4 gap-3 sm:grid-cols-5 lg:grid-cols-11">
      {categories.map((c) => (
        <Link
          key={c.slug}
          href={`/c/${c.slug}`}
          className="group flex flex-col items-center gap-2 text-center text-[13px] font-semibold"
        >
          <span className="grid aspect-square w-full place-items-center rounded-2xl bg-kart-mint text-4xl transition-transform group-hover:-translate-y-0.5">
            {c.icon}
          </span>
          <T>{c.name}</T>
        </Link>
      ))}
    </div>
  );
}
