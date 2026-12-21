// Today's mandi (wholesale market) price board. Until the store owner types the
// morning's rates in /admin/mandi, a sample rate is worked out from our price so the
// board is never empty. Real rates: Vijayawada / Vuyyuru rythu bazaar or AP Agmarknet.
import type { Product } from "@/lib/types";

export const MANDI_GROUPS = [
  "hybrid-tomato",
  "country-tomato-natu",
  "onion",
  "potato",
  "brinjal-vankaya",
  "farm-brinjal-gutti",
  "lady-finger-bhindi",
  "ridge-gourd-beerakaya",
  "green-chilli",
  "carrot-ooty",
  "capsicum",
  "cucumber",
  "drumstick",
  "raw-mango",
  "ginger",
  "garlic",
  "coriander-leaves",
  "spinach-palak",
];

/** Weight in kg from a pack size like "500 g", "1 kg" or "2 pcs (approx. 500 g)". */
export function packKg(unit: string): number | null {
  const m = unit.match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
  if (!m) return null;
  return m[2].toLowerCase() === "kg" ? Number(m[1]) : Number(m[1]) / 1000;
}

export const perKg = (p: Product) => {
  const kg = packKg(p.unit);
  return kg ? Math.round(p.price / kg) : null;
};

const hash = (s: string) => {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
};

/** Sample wholesale rate: about 70% of our per-kg price, moving a little each day. */
export function sampleMandiRate(group: string, kartPerKg: number, day: string): number {
  const wobble = ((hash(group + day) % 17) - 8) / 100; // -8% .. +8%
  return Math.max(1, Math.round(kartPerKg * (0.7 + wobble)));
}

/** Indian date as YYYY-MM-DD, offset by whole days. */
export function istDate(now: number, offsetDays = 0) {
  return new Date(now + 5.5 * 3_600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10);
}
