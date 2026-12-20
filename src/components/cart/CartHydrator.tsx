"use client";

import { useEffect } from "react";
import { useCart } from "@/lib/store/cart";

// Loads the saved cart from localStorage after the first render,
// so server HTML and the first client render match.
export function CartHydrator() {
  useEffect(() => {
    useCart.persist.rehydrate();
  }, []);
  return null;
}
