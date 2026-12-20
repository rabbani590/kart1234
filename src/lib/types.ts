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

export type ServiceArea = {
  id: string;
  name: string; // locality
  city: string;
  pincode: string;
  etaMinutes: number;
  lat: number; // approximate centre, used for GPS matching
  lng: number;
};

export type Serviceability =
  | { serviceable: true; area: ServiceArea; areas: ServiceArea[] } // areas: every match, e.g. several localities share a pincode
  | { serviceable: false; pincode?: string; lat?: number; lng?: number };
