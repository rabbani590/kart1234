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
};

export type SortKey = "relevance" | "price-asc" | "price-desc" | "discount";

// Account: saved addresses and payment methods (stored on the device for now).
export type AddressLabel = "Home" | "Work" | "Other";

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
};

export type CardBrand = "Visa" | "Mastercard" | "RuPay" | "Amex" | "Card";

export type SavedPayment =
  | { id: string; kind: "upi"; vpa: string; isDefault: boolean }
  | { id: string; kind: "card"; brand: CardBrand; last4: string; expiry: string; nameOnCard: string; isDefault: boolean };
