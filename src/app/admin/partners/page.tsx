import type { Metadata } from "next";
import { PartnersAdmin } from "@/components/admin/PartnersAdmin";

export const metadata: Metadata = { title: "Registrations" };

export default function AdminPartnersPage() {
  return <PartnersAdmin />;
}
