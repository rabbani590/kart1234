import type { Metadata } from "next";
import { RiderApp } from "@/components/rider/RiderApp";

export const metadata: Metadata = { title: "Rider", robots: { index: false, follow: false } };

export default function RiderPage() {
  return <RiderApp />;
}
