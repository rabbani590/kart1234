import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTitle } from "@/components/content/PageTitle";
import { TogetherView } from "@/components/together/TogetherView";

export const metadata: Metadata = {
  title: "Order with neighbours",
  description: "Order together with people on your street and split the delivery charge.",
};

export default function TogetherPage() {
  return (
    <div className="mx-auto max-w-2xl pb-10 md:mx-0">
      <PageTitle title="Order with neighbours" sub="One trip, one delivery charge, split between you." />
      <Suspense>
        <TogetherView />
      </Suspense>
    </div>
  );
}
