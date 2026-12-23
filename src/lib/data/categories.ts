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
    subcategories: ["Milk", "Eggs", "Butter & Cheese", "Paneer & Curd", "Batter & Ready Mix"],
  },
  {
    slug: "snacks",
    name: "Snacks & Munchies",
    icon: "🍿",
    subcategories: ["Chips", "Popcorn & Namkeen", "Chocolates", "Sweets"],
  },
  {
    slug: "drinks",
    name: "Cold Drinks & Juices",
    icon: "🧃",
    subcategories: ["Soft Drinks", "Juices", "Milk Drinks & Lassi", "Water & Soda", "Ice Creams", "Coconut Water", "Coffee & Tea Drinks", "Tea & Coffee"],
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
    subcategories: ["Chicken", "Mutton", "Fish & Seafood"],
  },
  {
    slug: "masala-oil",
    name: "Masala, Oil & More",
    icon: "🫙",
    subcategories: ["Oils & Ghee", "Masalas & Spices", "Salt, Sugar & Jaggery", "Dry Fruits & Nuts", "Pickles"],
  },
  {
    slug: "pooja",
    name: "Pooja & Temple Needs",
    icon: "🪔",
    subcategories: ["Flowers & Leaves", "Pooja Essentials", "Lamps & Oil", "Pooja Kits", "Idols & Festival Decor"],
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
    subcategories: ["Dishwash", "Floor & Surface", "Laundry", "Party Needs"],
  },
  {
    slug: "baby-care",
    name: "Baby Care",
    icon: "🍼",
    subcategories: ["Diapers & Wipes", "Baby Food"],
  },
  {
    slug: "stationery",
    name: "School & Stationery",
    icon: "✏️",
    subcategories: ["Notebooks & Paper", "Pens & Pencils", "Art & Craft", "School Needs"],
  },
];
