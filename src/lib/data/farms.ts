// Local farmers who supply the farm-fresh section. Products link to a farm by
// their brand (products.ts rows tagged "farm"). Sample partners: replace the
// names, villages and photos with the real farmers once agreements are signed.

import { SAMPLE_DATA } from "@/lib/sample-data";

export type Farm = {
  brand: string; // must match the product brand in products.ts
  farmer: string;
  village: string;
  km: number; // distance from the Pakkinti Basket store in Vuyyuru
  icon: string;
  grows: string;
  since: number; // year they started supplying Pakkinti Basket
  picked: string; // when the produce is picked or milked
};

const SAMPLE_FARMS: Farm[] = [
  {
    brand: "Ramana Rao Farm",
    farmer: "Ramana Rao",
    village: "Katur",
    km: 6,
    icon: "👨‍🌾",
    grows: "Natu tomatoes, brinjal and ridge gourd on 3 acres, with cow-dung manure.",
    since: 2026,
    picked: "Picked at 5 AM",
  },
  {
    brand: "Satyavathi Greens",
    farmer: "Satyavathi",
    village: "Gandigunta",
    km: 4,
    icon: "👩‍🌾",
    grows: "Leafy greens: thotakura, menthi kura and palakura, grown without chemical sprays.",
    since: 2026,
    picked: "Cut at sunrise",
  },
  {
    brand: "Akunuru Banana Garden",
    farmer: "Srinivas",
    village: "Akunuru",
    km: 8,
    icon: "👨‍🌾",
    grows: "Karpura and cooking bananas from a family garden on the Krishna canal.",
    since: 2026,
    picked: "Ripened naturally, no carbide",
  },
  {
    brand: "Venkateswara Dairy",
    farmer: "Venkateswarlu",
    village: "Kalavapamula",
    km: 5,
    icon: "🐃",
    grows: "Twelve murrah buffaloes, milked twice a day. Curd is set in clay pots.",
    since: 2026,
    picked: "Milked at 5 AM",
  },
  {
    brand: "Nagamani Poultry",
    farmer: "Nagamani",
    village: "Vallurupalem",
    km: 9,
    icon: "👩‍🌾",
    grows: "Free-range natu kodi hens in a backyard farm.",
    since: 2026,
    picked: "Collected every morning",
  },
];

// Add real farmers here; the invented ones are only for test copies.
export const FARMS: Farm[] = SAMPLE_DATA ? SAMPLE_FARMS : [];

export const farmByBrand = (brand: string) => FARMS.find((f) => f.brand === brand);
