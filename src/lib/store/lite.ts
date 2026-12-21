"use client";

// Lite mode for weak village networks: no animations, no video thumbnails or
// banner slideshows, fewer things fetched in the background. "auto" turns it on
// when the phone reports a slow connection or Data Saver.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { hydrationHook } from "@/lib/store/hydrate";

export type LiteChoice = "auto" | "on" | "off";

export const useLite = create<{ choice: LiteChoice; setChoice: (c: LiteChoice) => void }>()(
  persist((set) => ({ choice: "auto", setChoice: (choice) => set({ choice }) }), { name: "kart-lite", skipHydration: true }),
);

export const useLiteHydrated = hydrationHook(useLite, "kart-lite");

type NetInfo = { saveData?: boolean; effectiveType?: string; addEventListener?: (t: string, f: () => void) => void; removeEventListener?: (t: string, f: () => void) => void };
export function netInfo(): NetInfo | undefined {
  if (typeof navigator === "undefined") return undefined;
  return (navigator as Navigator & { connection?: NetInfo }).connection;
}

/** True when the phone says the network is slow (2G/3G) or Data Saver is on. */
export function slowNetwork(): boolean {
  const c = netInfo();
  return !!c && (!!c.saveData || ["slow-2g", "2g", "3g"].includes(c.effectiveType ?? ""));
}

export const liteOn = (choice: LiteChoice, slow: boolean) => choice === "on" || (choice === "auto" && slow);
