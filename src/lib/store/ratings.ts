"use client";

// Customers' average ratings by product id, from the server with the catalogue (store-sync.ts).
import { create } from "zustand";
import type { Product } from "@/lib/types";

type Ratings = Record<string, [rating: number, count: number]>;
export const useRatings = create<{ products: Ratings }>()(() => ({ products: {} }));

/** Real ratings first; without any, the product's own number (0 on the live site, invented on test copies). */
export function useProductRating(p: Pick<Product, "id" | "rating" | "ratingCount">) {
  const r = useRatings((s) => s.products[p.id]);
  return r ? { rating: r[0], count: r[1] } : { rating: p.rating, count: p.ratingCount };
}
