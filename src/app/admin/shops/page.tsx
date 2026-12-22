import type { Metadata } from "next";
import { LocalShopsAdmin } from "@/components/admin/LocalShopsAdmin";

export const metadata: Metadata = { title: "Local shops" };

export default function AdminShopsPage() {
  return <LocalShopsAdmin />;
}
