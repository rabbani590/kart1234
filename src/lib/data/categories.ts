import type { Category } from "@/lib/types";

// Sample categories. Replace with GET /categories when the backend exists.
export const categories: Category[] = [
  {
    slug: "fruits-vegetables",
    name: "Fruits & Vegetables",
    icon: "🥦",
    subcategories: ["Fresh Fruits", "Fresh Vegetables", "Herbs & Leafy"],
  },
  {
    slug: "dairy-breakfast",
    name: "Dairy & Breakfast",
    icon: "🥛",
    subcategories: ["Milk", "Eggs", "Butter & Cheese", "Paneer & Curd"],
  },
  {
    slug: "snacks",
    name: "Snacks & Munchies",
    icon: "🍿",
    subcategories: ["Chips", "Popcorn & Namkeen", "Chocolates"],
  },
  {
    slug: "drinks",
    name: "Cold Drinks & Juices",
    icon: "🧃",
    subcategories: ["Juices", "Coconut Water", "Coffee & Tea Drinks"],
  },
  {
    slug: "bakery",
    name: "Bakery & Biscuits",
    icon: "🍞",
    subcategories: ["Bread", "Cakes & Pastries", "Biscuits"],
  },
  {
    slug: "staples",
    name: "Atta, Rice & Dal",
    icon: "🌾",
    subcategories: ["Atta & Flours", "Rice", "Dals & Pulses"],
  },
  {
    slug: "meat-fish",
    name: "Chicken, Meat & Fish",
    icon: "🍗",
    subcategories: ["Chicken", "Fish & Seafood"],
  },
  {
    slug: "personal-care",
    name: "Personal Care",
    icon: "🧴",
    subcategories: ["Hair Care", "Oral Care", "Bath & Body"],
  },
  {
    slug: "cleaning",
    name: "Cleaning Essentials",
    icon: "🧽",
    subcategories: ["Dishwash", "Floor & Surface", "Laundry"],
  },
  {
    slug: "baby-care",
    name: "Baby Care",
    icon: "🍼",
    subcategories: ["Diapers & Wipes", "Baby Food"],
  },
];
