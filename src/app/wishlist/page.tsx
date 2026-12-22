import type { Metadata } from "next";
import { WishlistView } from "@/components/account/WishlistView";
import { PageTitle } from "@/components/content/PageTitle";

export const metadata: Metadata = { title: "My wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <div>
      <PageTitle title="My wishlist" />
      <WishlistView />
    </div>
  );
}
