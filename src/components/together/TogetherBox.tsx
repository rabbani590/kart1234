"use client";

import Link from "next/link";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useTogether } from "@/lib/store/together";
import { clockIST, sharedDelivery, type TogetherGroup } from "@/lib/together";

/** On the checkout page: the shared order this order goes in, and what stands in the way. */
export function TogetherBox({ group: g, problem, charged }: { group: TogetherGroup; problem: string; charged: boolean }) {
  const t = useT();
  const leave = () => useTogether.getState().setCode(null);
  return (
    <section className="rounded-3xl border-[1.5px] border-kart-green bg-kart-mint p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="text-3xl" aria-hidden>👥</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-extrabold">{t("Ordering with your neighbours")}</h2>
          <p className="text-sm">
            {t("Open until {time}", { time: clockIST(g.closesAt) })} · {g.homes ? t(g.homes === 1 ? "{n} home is in" : "{n} homes are in", { n: g.homes }) : t("No home has ordered yet")}
          </p>
          {problem ? (
            <p role="alert" className="mt-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700">{problem}</p>
          ) : (
            <p className="mt-2 text-sm">
              {charged
                ? t("You pay {full} for delivery now. If {n} homes order, it becomes {amount} and you get {back} back.", {
                    full: rupee(g.deliveryFee),
                    n: Math.max(2, g.homes + 1),
                    amount: rupee(sharedDelivery(Math.max(2, g.homes + 1))),
                    back: rupee(g.deliveryFee - sharedDelivery(Math.max(2, g.homes + 1))),
                  })
                : t("Your delivery is free already. Joining makes it cheaper for your neighbours.")}{" "}
              {t("We deliver after it closes.")}
            </p>
          )}
          <button type="button" onClick={leave} className="mt-1 py-1.5 text-sm font-bold text-kart-green-dark underline">
            {t("Order on my own instead")}
          </button>
        </div>
      </div>
    </section>
  );
}

/** A small way in, for orders that pay a delivery charge. */
export function TogetherHint({ group, onNavigate }: { group: TogetherGroup | null | undefined; onNavigate?: () => void }) {
  const t = useT();
  return (
    <Link
      href={group?.open ? `/together?code=${group.code}` : "/together"}
      onClick={onNavigate}
      className="flex items-center gap-3 rounded-2xl bg-kart-mint p-3.5 text-sm hover:bg-kart-mint-2"
    >
      <span className="text-2xl" aria-hidden>👥</span>
      <span className="min-w-0 flex-1">
        <b className="block">{t(group?.open ? "Ordering with your neighbours" : "Order with neighbours")}</b>
        {group?.open ? t("Open until {time}", { time: clockIST(group.closesAt) }) : t("Split the delivery charge and pay as low as {amount}", { amount: rupee(sharedDelivery(5)) })}
      </span>
      <span aria-hidden className="text-xl text-kart-green">›</span>
    </Link>
  );
}
