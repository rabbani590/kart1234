import type { FoodFacts, Nutrition } from "@/lib/nutrition";

export type Category = {
  slug: string;
  name: string;
  icon: string;
  subcategories: string[];
};

export type Product = {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: string; // Category.slug
  subcategory: string;
  unit: string; // e.g. "500 g", "6 pcs"
  price: number; // INR
  mrp: number; // INR
  icon: string; // placeholder image until real photos exist
  description: string;
  tags?: string[];
  group: string; // products with the same group are pack sizes of one item
  rating: number; // sample rating, 3.9 to 4.8
  ratingCount: number;
  // As printed on the packet, typed in by the store. Missing or null: not known, never guessed.
  nutrition?: Nutrition | null;
  food?: FoodFacts | null;
};

export type SortKey = "relevance" | "price-asc" | "price-desc" | "discount";

export type GeoPoint = { lat: number; lng: number };

export type ServiceArea = {
  id: string;
  name: string; // locality
  city: string; // mandal
  pincode: string;
  etaMinutes: number;
  villages: [english: string, telugu: string][];
  villagesOnly?: boolean; // the pincode is mostly outside our mandals: only these villages of it
  radiusKm?: number; // GPS match distance when smaller than usual
  lat: number; // approximate centre, used for GPS matching
  lng: number;
};

export type Serviceability =
  | { serviceable: true; area: ServiceArea; areas: ServiceArea[] } // areas: every match, e.g. several localities share a pincode
  | { serviceable: false; pincode?: string; lat?: number; lng?: number };

// Account: saved addresses and payment methods (stored on the device for now).
export type AddressLabel = "Home" | "Work" | "Parents" | "Other";

export type Address = {
  id: string;
  label: AddressLabel;
  name: string;
  phone: string; // 10-digit Indian mobile
  line1: string; // house / flat / floor
  area: string; // street, area, locality
  landmark?: string;
  city: string;
  state: string;
  pincode: string; // 6 digits
  isDefault: boolean;
  spot?: GeoPoint; // the house on the map, when the customer marked it
};

export type CardBrand = "Visa" | "Mastercard" | "RuPay" | "Amex" | "Card";

export type SavedPayment =
  | { id: string; kind: "upi"; vpa: string; isDefault: boolean }
  | { id: string; kind: "card"; brand: CardBrand; last4: string; expiry: string; nameOnCard: string; isDefault: boolean };
