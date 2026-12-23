import type { Metadata } from "next";
import { LiveGrid } from "@/components/catalog/LiveShop";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { FarmerCard } from "@/components/farm/FarmerCard";
import { T } from "@/components/i18n/T";
import { getProducts } from "@/lib/api";
import { FARMS } from "@/lib/data/farms";

export const metadata: Metadata = {
  title: "Farm-fresh vegetables and milk in Vuyyuru",
  description: "Vegetables, greens, milk, curd and country eggs from farmers around Vuyyuru, picked the same morning.",
};

export default async function FarmFreshPage() {
  const all = await getProducts();
  const rest = all.filter((p) => p.tags?.includes("farm") && !FARMS.some((f) => f.brand === p.brand));
  return (
    <div className="mt-5">
      <div className="mb-6 rounded-3xl bg-gradient-to-br from-green-100 via-lime-50 to-amber-50 p-5 sm:p-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">🌱 <T>Local farm-fresh</T></h1>
        <p className="mt-1 max-w-xl text-kart-muted">
          <T>Straight from farmers around Vuyyuru to your door. Picked or milked the same morning, and the farmer gets a fair price.</T>
        </p>
        <ul className="mt-3 flex flex-wrap gap-2 text-[13px] font-semibold">
          {["Picked this morning", "No cold storage", "Fair price to the farmer", ...(FARMS.length ? ["Know who grew it"] : [])].map((x) => (
            <li key={x} className="rounded-full bg-white px-3 py-1 shadow-kart">✓ <T>{x}</T></li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-8">
        {FARMS.map((farm) => {
          const items = all.filter((p) => p.brand === farm.brand);
          if (!items.length) return null;
          return (
            <section key={farm.brand}>
              <FarmerCard farm={farm} link={false} />
              <div className="mt-3">
                <ProductGrid products={items} />
              </div>
            </section>
          );
        })}
        {/* The live site has no invented farmers: it lists what the store marked as farm-fresh. */}
        {FARMS.length ? rest.length > 0 && <ProductGrid products={rest} /> : <LiveGrid pick={{ tag: "farm" }} />}
      </div>
    </div>
  );
}
