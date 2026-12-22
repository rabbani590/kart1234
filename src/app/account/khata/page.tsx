import type { Metadata } from "next";
import { KhataView } from "@/components/khata/KhataView";
import { payMode } from "@/server/payments-mode";

export const metadata: Metadata = { title: "Khata" };

export default function KhataPage() {
  return <KhataView payMode={payMode()} />;
}
