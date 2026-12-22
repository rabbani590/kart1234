import type { Metadata } from "next";
import { TownsAdmin } from "@/components/admin/TownsAdmin";

export const metadata: Metadata = { title: "Towns" };

export default function AdminTownsPage() {
  return <TownsAdmin />;
}
