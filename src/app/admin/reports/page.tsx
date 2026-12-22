import type { Metadata } from "next";
import { ReportsAdmin } from "@/components/admin/ReportsAdmin";

export const metadata: Metadata = { title: "Reports" };

export default function AdminReportsPage() {
  return <ReportsAdmin />;
}
