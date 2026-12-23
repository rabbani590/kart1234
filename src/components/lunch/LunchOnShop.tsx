"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";
import { useLunch } from "@/lib/store/lunch";
import { clockIST } from "@/lib/together";

/** On a restaurant's page: starting a group lunch, or which lunch you are choosing dishes for. */
export function LunchOnShop({ shopId, canStart }: { shopId: string; canStart: boolean }) {
  const t = useT();
  const active = useLunch((s) => s.active);
  const setActive = useLunch((s) => s.setActive);
  if (active?.shopId === shopId) {
    return (
      <div role="status" className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-amber-50 p-3.5 text-sm text-amber-950">
        <p className="min-w-0 flex-1 basis-52">
          <b className="block">🍱 {active.mine || !active.by ? t("Choosing for your group lunch") : t("Choosing for {name}'s group lunch", { name: active.by })}</b>
          {t("Add your dishes, open the cart and send them. Choose before {time}.", { time: clockIST(active.closesAt) })}
        </p>
        <Link href={`/lunch?code=${active.code}`} className="inline-flex min-h-10 items-center font-bold text-kart-green underline">{t("See the lunch")}</Link>
        <button type="button" onClick={() => setActive(null)} className="min-h-10 font-bold text-kart-muted underline">{t("Order on my own")}</button>
      </div>
    );
  }
  if (!canStart) return null;
  return (
    <Link href={`/lunch?shop=${shopId}`} className="mt-3 flex items-center gap-3 rounded-2xl border border-kart-line bg-white p-3.5 hover:border-kart-green">
      <span className="text-3xl" aria-hidden>🍱</span>
      <span className="min-w-0 flex-1 text-sm">
        <b className="block text-[15px]">{t("Office group lunch")}</b>
        <span className="text-kart-muted">{t("Share a link. Everyone picks their own dish, in one order.")}</span>
      </span>
      <span aria-hidden className="text-xl text-kart-green">›</span>
    </Link>
  );
}
