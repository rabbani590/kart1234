import { ProductCard } from "@/components/catalog/ProductCard";
import type { Product } from "@/lib/types";
import { T } from "@/components/i18n/T";

export function ProductGrid({ products, cols = 6, protein = false }: { products: Product[]; cols?: 4 | 5 | 6; protein?: boolean }) {
  const lg = { 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" }[cols];
  if (!products.length) {
    return <p className="py-10 text-center text-kart-muted"><T>No products found.</T></p>;
  }
  return (
    <div className={`grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 ${lg}`}>
      {products.map((p) => (
        <ProductCard key={p.id} p={p} protein={protein} />
      ))}
    </div>
  );
}
