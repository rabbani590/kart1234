import type { Metadata } from "next";
import { Suspense } from "react";
import { PayView } from "@/components/pay/PayView";

export const metadata: Metadata = { title: "Payment", robots: { index: false }, referrer: "origin" };

// Next.js wants one example to build the page's frame from; every real payment is looked up in the browser.
export const generateStaticParams = () => [{ id: "example" }];

// Where online payments start and end, for the website and the phone app alike.
export default function PayPage({ params, searchParams }: PageProps<"/pay/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto my-20 h-64 max-w-xl animate-pulse rounded-3xl bg-kart-offwhite" />}>
      {Promise.all([params, searchParams]).then(([{ id }, { back }]) => (
        <PayView id={id} back={back !== undefined} />
      ))}
    </Suspense>
  );
}
