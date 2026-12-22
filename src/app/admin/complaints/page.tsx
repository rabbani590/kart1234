import type { Metadata } from "next";
import { Suspense } from "react";
import { ComplaintsAdmin } from "@/components/admin/ComplaintsAdmin";

export const metadata: Metadata = { title: "Complaints" };

export default function AdminComplaintsPage() {
  return (
    <Suspense>
      <ComplaintsAdmin />
    </Suspense>
  );
}
