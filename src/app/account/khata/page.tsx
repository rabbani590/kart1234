import type { Metadata } from "next";
import { KhataView } from "@/components/khata/KhataView";

export const metadata: Metadata = { title: "Khata" };

export default function KhataPage() {
  return <KhataView />;
}
