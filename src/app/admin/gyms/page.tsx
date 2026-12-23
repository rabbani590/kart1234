import type { Metadata } from "next";
import { GymsAdmin } from "@/components/admin/GymsAdmin";

export const metadata: Metadata = { title: "Gym partners" };

export default function AdminGymsPage() {
  return <GymsAdmin />;
}
