import type { Metadata } from "next";
import { PromotionsAdmin } from "@/components/admin/PromotionsAdmin";

export const metadata: Metadata = { title: "Promotions" };

export default function AdminPromotionsPage() {
  return <PromotionsAdmin />;
}
