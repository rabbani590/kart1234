import type { Metadata } from "next";
import { AssistantChat } from "@/components/ai/AssistantChat";

export const metadata: Metadata = {
  title: "Kart AI shopping assistant",
  description: "Tell Kart AI what you're cooking and it fills your cart: recipes, weekly groceries, budgets and reorders.",
};

export default function AssistantPage() {
  return <AssistantChat />;
}
