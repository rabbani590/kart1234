import type { Metadata } from "next";
import { RegularList } from "@/components/easy/RegularList";

export const metadata: Metadata = {
  title: "My regular list",
  description: "Save your monthly groceries once and add them all to your cart in one tap.",
  robots: { index: false },
};

export default function RegularListPage() {
  return <RegularList />;
}
