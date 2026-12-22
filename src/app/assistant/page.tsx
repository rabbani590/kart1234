import type { Metadata } from "next";
import { AssistantChat } from "@/components/ai/AssistantChat";

export const metadata: Metadata = {
  title: "Pakkinti AI shopping assistant",
  description: "Tell Pakkinti AI what you're cooking and it fills your cart: recipes, weekly groceries, budgets and reorders.",
};

export default function AssistantPage() {
  return <AssistantChat />;
}
