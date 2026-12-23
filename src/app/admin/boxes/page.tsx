import type { Metadata } from "next";
import { BoxesAdmin } from "@/components/admin/BoxesAdmin";

export const metadata: Metadata = { title: "Kids corner & ready boxes" };

export default function AdminBoxesPage() {
  return <BoxesAdmin />;
}
