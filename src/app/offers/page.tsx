import type { Metadata } from "next";
import { OfferList } from "@/components/checkout/OfferList";
import { PageTitle } from "@/components/content/PageTitle";
import { getBankOffers } from "@/lib/api-extras";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "Grocery offers & coupons in Vuyyuru",
  description: "Current Pakkinti Basket offers and coupon codes for grocery delivery in Vuyyuru.",
};

export default async function OffersPage() {
  const bank = await getBankOffers();
  return (
    <div>
      <PageTitle title="Offers & coupons" sub="Copy a code and apply it at checkout. One coupon per order, and each coupon once per customer." />

      <OfferList />

      {bank.length > 0 && (
        <>
          <h2 className="mt-9 mb-3 text-xl font-extrabold">
            <T>Bank & payment offers</T>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {bank.map((b) => (
              <div key={b.id} className="rounded-2xl bg-kart-offwhite p-4">
                <div className="text-3xl" aria-hidden>{b.icon}</div>
                <h3 className="mt-2 font-bold">
                  <T>{b.title}</T>
                </h3>
                <p className="mt-1 text-sm text-kart-muted">
                  <T>{b.detail}</T>
                </p>
              </div>
            ))}
          </div>
        </>
      )}
      <p className="mt-4 text-xs text-kart-muted">
        <T>Offers are subject to change. Pakkinti Basket may cancel discounts on orders that look like misuse.</T>
      </p>
    </div>
  );
}
