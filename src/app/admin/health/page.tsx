import type { Metadata } from "next";
import { HealthAdmin } from "@/components/admin/HealthAdmin";

export const metadata: Metadata = { title: "Problems & backups" };

export default function AdminHealthPage() {
  return <HealthAdmin />;
}
