import type { Metadata } from "next";
import { Suspense } from "react";
import { PageTitle } from "@/components/content/PageTitle";
import { LunchView } from "@/components/lunch/LunchView";

export const metadata: Metadata = {
  title: "Office group lunch",
  description: "Everyone picks their own dish, and it all comes in one order.",
  robots: { index: false },
};

export default function LunchPage() {
  return (
    <div className="mx-auto max-w-2xl md:mx-0">
      <PageTitle title="Office group lunch" />
      <Suspense>
        <LunchView />
      </Suspense>
    </div>
  );
}
