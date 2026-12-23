"use client";

import { ShareTogether } from "@/components/together/ShareTogether";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { paidOnline, paysLater, type Order } from "@/lib/orders";
import { useTogetherGroup } from "@/lib/store/together";
import { sharesDelivery, waitsForNeighbours } from "@/lib/together";

/** On an order's page: who is in while it waits, and what the shared delivery saved afterwards. */
export function TogetherCard({ order, now }: { order: Order; now: number }) {
  const t = useT();
  const s = order.together;
  const waits = waitsForNeighbours(order, now);
  const { group: g } = useTogetherGroup(waits ? s!.code : null);
  if (!s || order.cancelledAt) return null;
  if (!waits) {
    if (s.homes === undefined) return null; // closing this minute
    const later = paysLater(order) || /khata/i.test(order.payment);
    return (
      <section className="mt-4 rounded-2xl bg-kart-mint p-4 text-sm">
        <b className="block text-base">👥 {sharesDelivery(order) ? t("Shared with neighbours: {n} homes, one trip", { n: s.homes }) : t("No neighbour joined this time")}</b>
        {s.back
          ? t(later ? "{amount} is taken off your bill." : paidOnline(order) ? "{amount} goes back to the account you paid from." : "{amount} is back in your Pakkinti wallet.", { amount: rupee(s.back) })
          : sharesDelivery(order)
            ? t("Your delivery was free already.")
            : t("Your order goes as a normal order.")}
      </section>
    );
  }
  return (
    <section className="mt-4 rounded-2xl border-[1.5px] border-kart-green bg-kart-mint p-4">
      <b className="block">👥 {g ? t(g.homes === 1 ? "{n} home is in" : "{n} homes are in", { n: g.homes }) : t("Ordering with your neighbours")}</b>
      {g && (
        <p className="mt-1 text-sm">
          {g.homes >= 2 && `${t("Delivery is {amount} for each home.", { amount: rupee(g.deliveryNow) })} `}
          {g.homes < g.maxHomes && t("One more home makes it {amount} each.", { amount: rupee(g.deliveryNext) })}
        </p>
      )}
      {g?.open && <div className="mt-3"><ShareTogether link={g.link} area={g.areaName} closesAt={g.closesAt} /></div>}
    </section>
  );
}
