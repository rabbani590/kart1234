import type { Metadata } from "next";
import { MandiBoard } from "@/components/mandi/MandiBoard";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "Vegetable mandi prices today in Vuyyuru",
  description: "Daily vegetable price board for Vuyyuru: the wholesale market rate next to Pakkinti Basket's price per kg.",
};

export default function MandiPage() {
  return (
    <div className="mx-auto mt-5 max-w-4xl pb-10">
      <div className="mb-5 rounded-3xl bg-gradient-to-br from-lime-100 via-kart-mint to-white p-5 sm:p-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">📊 <T>Today&apos;s mandi prices</T></h1>
        <p className="mt-1 max-w-xl text-kart-muted">
          <T>See what vegetables cost at the market this morning and what we charge. No hidden markups.</T>
        </p>
      </div>
      <MandiBoard />
    </div>
  );
}
