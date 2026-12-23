"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";
import { useRunningLow } from "@/lib/running-low-client";
import { LowItems } from "./LowItems";

// Home page: only there when something this customer buys regularly is about to run out.
export function RunningLowCard() {
  const t = useT();
  const { data, change } = useRunningLow();
  if (!data?.items.length) return null;
  const items = data.items.slice(0, 4);
  return (
    <section className="mt-5 rounded-3xl border-2 border-orange-200 bg-orange-50 p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight">🧺 {t("Running low?")}</h2>
          <p className="text-[15px] text-kart-muted">{t("From your past orders, these may finish soon.")}</p>
        </div>
        <Link href="/running-low" className="shrink-0 py-1 font-semibold text-kart-green-dark">{t("Change")}</Link>
      </div>
      <LowItems key={items.map((i) => i.key).join()} items={items} change={change} />
    </section>
  );
}
