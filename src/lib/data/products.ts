import type { Product } from "@/lib/types";

// Sample catalogue. Replace with GET /products when the backend exists.
// [name, brand, category, subcategory, unit, price, mrp, icon, description, tags?]
type Row = [string, string, string, string, string, number, number, string, string, string[]?];

const rows: Row[] = [
  // Fruits & Vegetables
  ["Banana Robusta", "Kart Fresh", "fruits-vegetables", "Fresh Fruits", "6 pcs", 42, 55, "🍌", "Naturally ripened Robusta bananas, sweet and soft. Great for breakfast and smoothies.", ["bestseller"]],
  ["Shimla Apple", "Kart Fresh", "fruits-vegetables", "Fresh Fruits", "4 pcs (approx. 600 g)", 139, 180, "🍎", "Crisp, juicy apples from Himachal orchards."],
  ["Pomegranate", "Kart Fresh", "fruits-vegetables", "Fresh Fruits", "2 pcs (approx. 500 g)", 119, 150, "🍓", "Deep red arils, rich in antioxidants."],
  ["Robust Mango (Seasonal)", "Kart Fresh", "fruits-vegetables", "Fresh Fruits", "1 kg", 149, 199, "🥭", "Sweet, aromatic mangoes picked at peak ripeness."],
  ["Hybrid Tomato", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "500 g", 24, 32, "🍅", "Firm, red tomatoes for curries and salads.", ["bestseller"]],
  ["Onion", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "1 kg", 38, 49, "🧅", "Everyday onions, medium sized.", ["bestseller"]],
  ["Potato", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "1 kg", 34, 42, "🥔", "Fresh potatoes, ideal for fries and sabzi."],
  ["Carrot (Ooty)", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "500 g", 35, 42, "🥕", "Sweet, crunchy Ooty carrots."],
  ["Coriander Leaves", "Kart Fresh", "fruits-vegetables", "Herbs & Leafy", "100 g", 12, 15, "🌿", "Fragrant fresh coriander for garnish."],
  ["Spinach (Palak)", "Kart Fresh", "fruits-vegetables", "Herbs & Leafy", "250 g", 22, 28, "🥬", "Tender spinach leaves, washed and bundled."],
  // Dairy & Breakfast
  ["Toned Fresh Milk", "Green Meadows", "dairy-breakfast", "Milk", "500 ml", 28, 28, "🥛", "Pasteurised toned milk, 3% fat.", ["bestseller"]],
  ["Full Cream Milk", "Green Meadows", "dairy-breakfast", "Milk", "1 L", 68, 70, "🥛", "Rich full cream milk, 6% fat."],
  ["Farm Eggs", "Happy Hens", "dairy-breakfast", "Eggs", "12 pcs", 89, 99, "🥚", "Farm-fresh white eggs, protein packed.", ["bestseller"]],
  ["Salted Butter", "Green Meadows", "dairy-breakfast", "Butter & Cheese", "100 g", 58, 60, "🧈", "Creamy salted table butter."],
  ["Cheese Slices", "Green Meadows", "dairy-breakfast", "Butter & Cheese", "10 slices", 145, 160, "🧀", "Processed cheese slices for sandwiches."],
  ["Fresh Paneer", "Green Meadows", "dairy-breakfast", "Paneer & Curd", "200 g", 85, 95, "🧀", "Soft malai paneer, made fresh daily."],
  ["Thick Curd", "Green Meadows", "dairy-breakfast", "Paneer & Curd", "400 g", 45, 50, "🥣", "Set curd, thick and creamy."],
  // Snacks
  ["Classic Salted Chips", "Crunchies", "snacks", "Chips", "52 g", 20, 20, "🥔", "Thin and crispy salted potato chips."],
  ["Masala Chips", "Crunchies", "snacks", "Chips", "52 g", 20, 20, "🌶️", "Spicy masala-flavoured potato chips."],
  ["Butter Popcorn", "Popsy", "snacks", "Popcorn & Namkeen", "90 g", 45, 55, "🍿", "Ready-to-eat butter popcorn."],
  ["Aloo Bhujia", "Desi Bites", "snacks", "Popcorn & Namkeen", "200 g", 55, 60, "🥨", "Classic crunchy aloo bhujia namkeen."],
  ["Dark Chocolate Bar", "Cocoa Co.", "snacks", "Chocolates", "80 g", 99, 120, "🍫", "55% dark chocolate, smooth and rich."],
  // Drinks
  ["Orange Juice", "Sunny Sip", "drinks", "Juices", "1 L", 110, 135, "🧃", "No added sugar orange juice."],
  ["Mixed Fruit Juice", "Sunny Sip", "drinks", "Juices", "1 L", 99, 120, "🧃", "A blend of apple, mango and guava."],
  ["Tender Coconut Water", "Coco Pure", "drinks", "Coconut Water", "200 ml", 40, 45, "🥥", "Natural coconut water, nothing added."],
  ["Cold Coffee", "Brew Bros", "drinks", "Coffee & Tea Drinks", "180 ml", 35, 40, "🥤", "Ready-to-drink chilled coffee."],
  // Bakery
  ["Whole Wheat Bread", "Daily Bake", "bakery", "Bread", "400 g", 45, 50, "🍞", "Soft whole wheat sandwich bread.", ["bestseller"]],
  ["Butter Croissant", "Daily Bake", "bakery", "Cakes & Pastries", "2 pcs", 79, 99, "🥐", "Flaky, buttery croissants baked fresh."],
  ["Chocolate Muffin", "Daily Bake", "bakery", "Cakes & Pastries", "2 pcs", 69, 80, "🧁", "Moist chocolate muffins."],
  ["Digestive Biscuits", "Crumbs", "bakery", "Biscuits", "250 g", 40, 45, "🍪", "High-fibre wheat digestive biscuits."],
  // Staples
  ["Basmati Rice", "Golden Grain", "staples", "Rice", "1 kg", 129, 165, "🍚", "Long-grain aged basmati rice."],
  ["Whole Wheat Atta", "Golden Grain", "staples", "Atta & Flours", "5 kg", 249, 295, "🌾", "100% whole wheat chakki atta.", ["bestseller"]],
  ["Toor Dal", "Golden Grain", "staples", "Dals & Pulses", "1 kg", 165, 189, "🫘", "Unpolished toor dal."],
  ["Moong Dal", "Golden Grain", "staples", "Dals & Pulses", "500 g", 82, 95, "🫘", "Yellow split moong dal."],
  // Meat & Fish
  ["Chicken Curry Cut", "Fresh Catch", "meat-fish", "Chicken", "500 g", 179, 210, "🍗", "Skinless curry cut, cleaned and ready to cook."],
  ["Chicken Breast Boneless", "Fresh Catch", "meat-fish", "Chicken", "450 g", 249, 290, "🍗", "Lean boneless breast pieces."],
  ["Fresh Rohu Fish", "Fresh Catch", "meat-fish", "Fish & Seafood", "500 g", 199, 240, "🐟", "Rohu steaks, cleaned and cut."],
  // Personal care
  ["Herbal Shampoo", "Leafy", "personal-care", "Hair Care", "180 ml", 145, 175, "🧴", "Gentle herbal shampoo for daily use."],
  ["Toothpaste", "Bright", "personal-care", "Oral Care", "150 g", 92, 105, "🪥", "Fluoride toothpaste with mint."],
  ["Neem Soap", "Leafy", "personal-care", "Bath & Body", "4 x 100 g", 120, 140, "🧼", "Neem soap bars, pack of 4."],
  // Cleaning
  ["Dishwash Liquid", "Sparkle", "cleaning", "Dishwash", "500 ml", 99, 115, "🧽", "Lemon dishwash liquid that cuts grease."],
  ["Floor Cleaner", "Sparkle", "cleaning", "Floor & Surface", "1 L", 189, 219, "🧹", "Disinfectant floor cleaner, citrus."],
  ["Detergent Powder", "Sparkle", "cleaning", "Laundry", "1 kg", 135, 150, "🫧", "Detergent powder for bright clothes."],
  // Baby care
  ["Baby Diapers (M)", "Tiny Steps", "baby-care", "Diapers & Wipes", "34 pcs", 499, 699, "🍼", "Soft pant-style diapers, size M."],
  // Extra pack sizes (same name = one product with options)
  ["Banana Robusta", "Kart Fresh", "fruits-vegetables", "Fresh Fruits", "12 pcs", 79, 110, "🍌", "Naturally ripened Robusta bananas, sweet and soft. Great for breakfast and smoothies."],
  ["Onion", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "2 kg", 72, 98, "🧅", "Everyday onions, medium sized."],
  ["Toned Fresh Milk", "Green Meadows", "dairy-breakfast", "Milk", "1 L", 55, 56, "🥛", "Pasteurised toned milk, 3% fat."],
  ["Farm Eggs", "Happy Hens", "dairy-breakfast", "Eggs", "30 pcs", 209, 249, "🥚", "Farm-fresh white eggs, protein packed."],
  ["Basmati Rice", "Golden Grain", "staples", "Rice", "5 kg", 589, 799, "🍚", "Long-grain aged basmati rice."],
  ["Whole Wheat Atta", "Golden Grain", "staples", "Atta & Flours", "10 kg", 479, 580, "🌾", "100% whole wheat chakki atta."],
  ["Baby Wipes", "Tiny Steps", "baby-care", "Diapers & Wipes", "72 pcs", 129, 160, "🧻", "Alcohol-free, gentle baby wipes."],
];

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const hash = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
};

export const products: Product[] = rows.map(
  ([name, brand, category, subcategory, unit, price, mrp, icon, description, tags], i) => ({
    id: i + 1,
    slug: `${slugify(name)}-${slugify(unit)}`,
    name,
    brand,
    category,
    subcategory,
    unit,
    price,
    mrp,
    icon,
    description,
    tags,
    group: slugify(name),
    // Stable sample rating from the name, so it never changes between builds.
    rating: 3.9 + (hash(name) % 10) / 10,
    ratingCount: 120 + (hash(name + unit) % 4800),
  }),
);
