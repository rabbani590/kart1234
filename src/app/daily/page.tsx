import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountHydrator } from "@/components/account/AccountHydrator";
import { DailyView } from "@/components/daily/DailyView";

export const metadata: Metadata = {
  title: "Daily milk, eggs and tiffin delivery in Vuyyuru",
  description: "Milk, eggs, bananas and sprouts at your door every morning, or lunch and dinner tiffins every day. Skip or pause any day, pay at the door.",
};

export default function DailyPage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <AccountHydrator />
      <DailyView />
    </Suspense>
  );
}
