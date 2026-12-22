"use client";

import { useProducts } from "@/components/catalog/LiveShop";
import { ProductRow } from "@/components/catalog/ProductRow";
import { useLang } from "@/lib/i18n";
import { usePromotions } from "@/lib/promotions";

/** The products the admin picked, in their order. Not there while none are picked. */
export function FeaturedRow() {
  const { data } = usePromotions();
  const products = useProducts();
  const telugu = useLang((s) => s.lang === "te");
  if (!data) return null;
  const { title, titleTe, productIds } = data.featured;
  return <ProductRow title={(telugu && titleTe) || title} products={productIds.flatMap((id) => products.find((p) => p.id === id) ?? [])} />;
}
