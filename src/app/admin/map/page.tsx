import type { Metadata } from "next";
import { DeliveriesMap } from "@/components/admin/DeliveriesMap";

export const metadata: Metadata = { title: "Live map" };

export default function AdminMapPage() {
  return <DeliveriesMap />;
}
