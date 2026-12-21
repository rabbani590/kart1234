import type { Metadata } from "next";
import { Suspense } from "react";
import { InvoiceView } from "@/components/admin/InvoiceView";

export const metadata: Metadata = { title: "Bill" };

export default function Page() {
  return (
    <Suspense>
      <InvoiceView />
    </Suspense>
  );
}
