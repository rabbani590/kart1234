import type { Metadata } from "next";
import { CartContents, CheckoutButton } from "@/components/cart/CartContents";
import { T } from "@/components/i18n/T";
import { BackButton } from "@/components/layout/BackButton";

export const metadata: Metadata = { title: "My Cart", robots: { index: false } };

// Full-page cart, mainly for phones and shared links.
export default function CartPage() {
  return (
    <div className="mx-auto mt-5 max-w-xl">
      <div className="mb-4 flex items-center gap-3">
        <BackButton fallback="/" />
        <h1 className="text-2xl font-extrabold">
          <T>My Cart</T>
        </h1>
      </div>
      <div className="rounded-3xl bg-kart-offwhite p-3.5">
        <CartContents />
      </div>
      <div className="sticky bottom-3 mt-4">
        <CheckoutButton />
      </div>
    </div>
  );
}
