import type { Metadata } from "next";
import { RidersAdmin } from "@/components/admin/RidersAdmin";

export const metadata: Metadata = { title: "Riders" };

export default function AdminRidersPage() {
  return <RidersAdmin />;
}
