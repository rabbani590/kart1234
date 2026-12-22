// Choices for the order being made. Forgotten when the app closes.
import { create } from "zustand";
import type { Address } from "./types";

type Choices = { addressId: string | null; hidePrices: boolean; pickAddress: (id: string | null) => void; setHidePrices: (v: boolean) => void };

export const useCheckout = create<Choices>()((set) => ({
  addressId: null,
  hidePrices: true, // for orders sent to parents
  pickAddress: (addressId) => set({ addressId }),
  setHidePrices: (hidePrices) => set({ hidePrices }),
}));

export const isForParents = (a?: Address | null) => a?.label === "Parents";

export function parentsMessage(name: string, orderId: string, storePhone: string, telugu: boolean) {
  return telugu
    ? `నమస్తే ${name} గారు 🙏 మీ కోసం పక్కింటి బాస్కెట్ నుండి సరుకులు ఆర్డర్ చేశాను (ఆర్డర్ #${orderId}). కొద్ది నిమిషాల్లో ఇంటికి వస్తాయి. వచ్చే ముందు పక్కింటి బాస్కెట్ వాళ్లు ఫోన్ చేస్తారు.${storePhone ? ` ఏదైనా కావాలంటే పక్కింటి బాస్కెట్ షాప్‌కి ఫోన్ చేయండి: ${storePhone}` : ""}`
    : `Namaste ${name} garu 🙏 I have ordered groceries for you from Pakkinti Basket (order #${orderId}). They will reach home in a few minutes, and the Pakkinti Basket person will call you before coming.${storePhone ? ` For anything, call the Pakkinti Basket shop: ${storePhone}` : ""}`;
}

export function whatsapp(text: string, phone = "") {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.length === 10 ? `91${d}` : d}?text=${encodeURIComponent(text)}`;
}
