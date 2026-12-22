import type { Metadata } from "next";
import Link from "next/link";
import { products } from "@/lib/data/products";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { PageTitle } from "@/components/content/PageTitle";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "About us",
  description: "Pakkinti Basket is a grocery delivery service made for smaller towns, starting with Vuyyuru in Andhra Pradesh. See how it works and what we promise.",
};

const stats = [
  ["10 min", "delivery goal"],
  // The live shop decides its own products, so no number is promised there.
  ...(SAMPLE_DATA ? [[String(products.length), "products"]] : []),
  ["4", "mandals we deliver to"],
];

const ABOUT_1 =
  "Pakkinti Basket is a quick-commerce grocery service built for smaller towns. We run neighbourhood dark stores stocked with fresh produce, dairy, staples and daily essentials, so your order is packed in under two minutes and reaches you in about ten.";
const ABOUT_2 =
  "We started in Vuyyuru, Andhra Pradesh, because fast delivery shouldn't be a big-city privilege. We buy fruits and vegetables from local farmers every morning and price everything fairly, with no hidden fees.";
const PROMISES = [
  "Fresh stock, checked at packing. If something isn't right, we refund it.",
  "Fair prices, always at or below MRP.",
  "Every payment method: UPI, cards, netbanking, wallet and cash on delivery.",
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="About Pakkinti Basket" sub="Groceries in minutes, starting with Vuyyuru." />
      <p className="text-[15px] leading-relaxed">
        <T>{ABOUT_1}</T>
      </p>
      <p className="mt-3 text-[15px] leading-relaxed">
        <T>{ABOUT_2}</T>
      </p>
      <div className="my-7 grid auto-cols-fr grid-flow-col gap-3">
        {stats.map(([n, l]) => (
          <div key={l} className="rounded-2xl bg-kart-mint p-4 text-center">
            <p className="text-xl font-extrabold text-kart-green-dark md:text-2xl">
              <T>{n}</T>
            </p>
            <p className="text-sm text-kart-muted">
              <T>{l}</T>
            </p>
          </div>
        ))}
      </div>
      <h2 className="mb-2 text-lg font-bold">
        <T>What we promise</T>
      </h2>
      <ul className="list-disc space-y-1.5 pl-5 text-[15px]">
        {PROMISES.map((p) => (
          <li key={p}>
            <T>{p}</T>
          </li>
        ))}
      </ul>
      <Link href="/" className="mt-7 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
        <T>Start shopping</T>
      </Link>
    </div>
  );
}
