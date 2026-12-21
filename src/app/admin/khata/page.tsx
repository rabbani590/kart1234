import type { Metadata } from "next";
import { KhataAdmin } from "@/components/admin/KhataAdmin";

export const metadata: Metadata = { title: "Khata" };

export default function AdminKhataPage() {
  return <KhataAdmin />;
}
