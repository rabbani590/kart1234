import type { Metadata } from "next";
import { VoiceOrder } from "@/components/voice/VoiceOrder";

export const metadata: Metadata = {
  title: "Order by voice",
  description: "Say your order in Telugu or English, like “ఒక కిలో టమాటా”, and Pakkinti Basket puts it in your cart.",
};

export default function VoicePage() {
  return <VoiceOrder />;
}
