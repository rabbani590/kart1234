import type { Metadata } from "next";
import { StoreSettingsAdmin } from "@/components/admin/StoreSettingsAdmin";

export const metadata: Metadata = { title: "Hours, zones & fees" };

export default function AdminStorePage() {
  return <StoreSettingsAdmin />;
}
