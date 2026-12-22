import type { Metadata } from "next";
import { CopyCode } from "@/components/account/CopyCode";
import { PageTitle } from "@/components/content/PageTitle";
import { getBankOffers, getCoupons } from "@/lib/api-extras";
import { rupee } from "@/lib/format";
import { shortDate } from "@/lib/format-date";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "Offers & coupons",
  description: "Current Pakkinti Basket offers and coupon codes for grocery delivery in Vuyyuru.",
};

export default async function OffersPage() {
  const [coupons, bank] = await Promise.all([getCoupons(), getBankOffers()]);
  return (
    <div>
      <PageTitle title="Offers & coupons" sub="Copy a code and apply it at checkout. One coupon per order, and each coupon once per customer." />

      {!coupons.length && (
        <p className="rounded-2xl bg-kart-offwhite p-8 text-center text-kart-muted">
          <T>There are no offers right now.</T>
        </p>
      )}
      <div className="grid gap-3 md:grid-cols-2">
        {coupons.map((c) => (
          <article key={c.code} className="relative flex gap-4 overflow-hidden rounded-2xl border border-kart-line bg-white p-4 hover:shadow-kart">
            <div className="grid w-20 shrink-0 place-items-center rounded-xl bg-kart-green text-center text-white">
              <span className="text-lg leading-tight font-extrabold">
                {c.kind === "percent" ? `${c.value}%` : c.kind === "flat" ? rupee(c.value) : <T>FREE</T>}
                <span className="block text-[11px] font-bold tracking-wide text-kart-lime"><T>{c.kind === "delivery" ? "DELIVERY" : "OFF"}</T></span>
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">
                <T>{c.title}</T>
              </h2>
              <p className="mt-0.5 text-sm text-kart-muted">
                <T>{c.description}</T>
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <CopyCode code={c.code} />
                <span className="text-xs text-kart-muted">
                  {c.minOrder ? (
                    <>
                      <T vars={{ amount: rupee(c.minOrder) }}>{"Min {amount}"}</T> ·{" "}
                    </>
                  ) : null}
                  <T vars={{ date: shortDate(c.expires) }}>{"Till {date}"}</T>
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>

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
