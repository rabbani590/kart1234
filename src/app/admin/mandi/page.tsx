import type { Metadata } from "next";
import { MandiAdmin } from "@/components/admin/MandiAdmin";

export const metadata: Metadata = { title: "Mandi prices" };

export default function AdminMandiPage() {
  return <MandiAdmin />;
}
