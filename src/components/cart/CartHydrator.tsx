"use client";

import { useEffect } from "react";
import { useCart } from "@/lib/store/cart";
import { useShops } from "@/lib/store/shops";

// Loads the saved cart from localStorage after the first render,
// so server HTML and the first client render match.
export function CartHydrator() {
  useEffect(() => {
    // Local shops first: the cart needs their items to show names and prices.
    void useShops.persist.rehydrate();
    void useCart.persist.rehydrate();
  }, []);
  return null;
}
