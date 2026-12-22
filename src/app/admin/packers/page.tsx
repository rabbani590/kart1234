import type { Metadata } from "next";
import { PackersAdmin } from "@/components/admin/PackersAdmin";

export const metadata: Metadata = { title: "Packers" };

export default function AdminPackersPage() {
  return <PackersAdmin />;
}
