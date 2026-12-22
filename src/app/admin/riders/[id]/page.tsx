import type { Metadata } from "next";
import { RiderPay } from "@/components/admin/RiderPay";

export const metadata: Metadata = { title: "Rider earnings" };

export default async function AdminRiderPayPage({ params }: PageProps<"/admin/riders/[id]">) {
  return <RiderPay id={(await params).id} />;
}
