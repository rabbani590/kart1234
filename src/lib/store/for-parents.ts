"use client";

// Checkout choices when the order goes to parents or family at another address.
import { create } from "zustand";
import type { Address } from "@/lib/types";

export const useForParents = create<{ hidePrices: boolean; setHidePrices: (v: boolean) => void }>((set) => ({
  hidePrices: true,
  setHidePrices: (hidePrices) => set({ hidePrices }),
}));

export const isForParents = (a?: Address | null) => a?.label === "Parents";

/**
 * WhatsApp message the buyer sends to the parents after ordering. No tracking link yet:
 * orders live on the buyer's phone until the backend exists, so a link would not open
 * for them. It gives the store number instead.
 */
export function parentsMessage(name: string, orderId: string, storePhone: string, telugu: boolean) {
  return telugu
    ? `నమస్తే ${name} గారు 🙏 మీ కోసం పక్కింటి బాస్కెట్ నుండి సరుకులు ఆర్డర్ చేశాను (ఆర్డర్ #${orderId}). కొద్ది నిమిషాల్లో ఇంటికి వస్తాయి. వచ్చే ముందు పక్కింటి బాస్కెట్ వాళ్లు ఫోన్ చేస్తారు.${storePhone ? ` ఏదైనా కావాలంటే పక్కింటి బాస్కెట్ షాప్‌కి ఫోన్ చేయండి: ${storePhone}` : ""}`
    : `Namaste ${name} garu 🙏 I have ordered groceries for you from Pakkinti Basket (order #${orderId}). They will reach home in a few minutes, and the Pakkinti Basket person will call you before coming.${storePhone ? ` For anything, call the Pakkinti Basket shop: ${storePhone}` : ""}`;
}

export function waLink(phone: string, text: string) {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.length === 10 ? `91${d}` : d}?text=${encodeURIComponent(text)}`;
}
