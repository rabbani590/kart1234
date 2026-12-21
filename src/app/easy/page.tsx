import type { Metadata } from "next";
import { EasyHub } from "@/components/easy/EasyHub";

export const metadata: Metadata = {
  title: "Shopping made easy",
  description: "Regular list, one-tap reorder, picture shopping, ordering for parents, call the store and Lite mode for slow internet.",
};

export default function EasyPage() {
  return <EasyHub />;
}
