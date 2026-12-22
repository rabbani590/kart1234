import type { Metadata } from "next";
import { ForParents } from "@/components/easy/ForParents";

export const metadata: Metadata = {
  title: "Order for your parents",
  description: "Living away from home? Order groceries from anywhere and Pakkinti Basket delivers to your parents in Vuyyuru.",
};

export default function ForParentsPage() {
  return <ForParents />;
}
