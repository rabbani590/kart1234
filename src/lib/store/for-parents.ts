"use client";

// Checkout choices when the order goes to parents or family at another address.
import { create } from "zustand";
import { serviceAreas } from "@/lib/data/serviceability";
import type { Address } from "@/lib/types";

export const useForParents = create<{ hidePrices: boolean; setHidePrices: (v: boolean) => void }>((set) => ({
  hidePrices: true,
  setHidePrices: (hidePrices) => set({ hidePrices }),
}));

export const isForParents = (a?: Address | null) => a?.label === "Parents";

/** Delivery zone for an address, from its pincode (several localities share 521165, so the first wins). */
export const areaIdForPincode = (pincode: string) => serviceAreas.find((a) => a.pincode === pincode)?.id;

/**
 * WhatsApp message the buyer sends to the parents after ordering. No tracking link yet:
 * orders live on the buyer's phone until the backend exists, so a link would not open
 * for them. It gives the store number instead.
 */
export function parentsMessage(name: string, orderId: string, storePhone: string, telugu: boolean) {
  return telugu
    ? `నమస్తే ${name} గారు 🙏 మీ కోసం Kart నుండి సరుకులు ఆర్డర్ చేశాను (ఆర్డర్ #${orderId}). కొద్ది నిమిషాల్లో ఇంటికి వస్తాయి. వచ్చే ముందు Kart వాళ్లు ఫోన్ చేస్తారు. ఏదైనా కావాలంటే Kart షాప్‌కి ఫోన్ చేయండి: ${storePhone}`
    : `Namaste ${name} garu 🙏 I have ordered groceries for you from Kart (order #${orderId}). They will reach home in a few minutes, and the Kart person will call you before coming. For anything, call the Kart shop: ${storePhone}`;
}

export function waLink(phone: string, text: string) {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.length === 10 ? `91${d}` : d}?text=${encodeURIComponent(text)}`;
}
