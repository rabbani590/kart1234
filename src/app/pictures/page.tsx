import type { Metadata } from "next";
import { Suspense } from "react";
import { PictureShop } from "@/components/easy/PictureShop";

export const metadata: Metadata = {
  title: "Shop by pictures",
  description: "Big pictures, few words. Tap a picture to hear its name and price.",
};

export default function PicturesPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <PictureShop />
    </Suspense>
  );
}
