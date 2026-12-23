import type { Metadata } from "next";
import { Suspense } from "react";
import { PictureCategories, PictureShop } from "@/components/easy/PictureShop";

export const metadata: Metadata = {
  title: "Shop groceries by pictures",
  description: "Big pictures, few words. Tap a picture to hear its name and price.",
};

export default function PicturesPage() {
  return (
    <Suspense fallback={<PictureCategories />}>
      <PictureShop />
    </Suspense>
  );
}
