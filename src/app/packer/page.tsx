import type { Metadata } from "next";
import { PackerApp } from "@/components/packer/PackerApp";

export const metadata: Metadata = { title: "Packer", robots: { index: false, follow: false } };

export default function PackerPage() {
  return <PackerApp />;
}
