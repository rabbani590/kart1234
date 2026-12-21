import type { Metadata } from "next";
import { Suspense } from "react";
import { SalesReport } from "@/components/admin/SalesReport";

export const metadata: Metadata = { title: "Sales report" };

export default function Page() {
  return (
    <Suspense>
      <SalesReport />
    </Suspense>
  );
}
