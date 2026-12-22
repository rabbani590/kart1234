import type { Metadata } from "next";
import { ListScanner } from "@/components/ai/ListScanner";

export const metadata: Metadata = {
  title: "Shop from your list",
  description: "Snap a photo of your handwritten shopping list in English or Telugu and Pakkinti AI turns it into a cart.",
};

export default function ScanListPage() {
  return <ListScanner />;
}
