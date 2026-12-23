import type { Metadata } from "next";
import { ComingAdmin } from "@/components/admin/ComingAdmin";

export const metadata: Metadata = { title: "Daily deliveries" };

export default function AdminComingPage() {
  return <ComingAdmin />;
}
