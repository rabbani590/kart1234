import type { Metadata } from "next";
import { CartContents, CheckoutButton } from "@/components/cart/CartContents";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = { title: "My Cart" };

// Full-page cart, mainly for phones and shared links.
export default function CartPage() {
  return (
    <div className="mx-auto mt-5 max-w-xl">
      <h1 className="mb-4 text-2xl font-extrabold">
        <T>My Cart</T>
      </h1>
      <div className="rounded-3xl bg-kart-offwhite p-3.5">
        <CartContents />
      </div>
      <div className="sticky bottom-3 mt-4">
        <CheckoutButton />
      </div>
    </div>
  );
}
