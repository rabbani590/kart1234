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
  // Kitchen staples (added later; appended so existing ids never change)
  ["Green Chilli", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "100 g", 10, 12, "🌶️", "Fresh, spicy green chillies."],
  ["Ginger", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "100 g", 18, 22, "🫚", "Fresh ginger root."],
  ["Garlic", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "100 g", 30, 36, "🧄", "Bold, aromatic garlic bulbs."],
  ["Lemon", "Kart Fresh", "fruits-vegetables", "Fresh Fruits", "4 pcs", 20, 25, "🍋", "Juicy lemons."],
  ["Mint Leaves", "Kart Fresh", "fruits-vegetables", "Herbs & Leafy", "1 bunch", 10, 12, "🌿", "Fresh pudina leaves."],
  ["Curry Leaves", "Kart Fresh", "fruits-vegetables", "Herbs & Leafy", "1 bunch", 8, 10, "🍃", "Fresh karivepaku for tempering."],
  ["Cucumber", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "500 g", 28, 35, "🥒", "Crunchy green cucumbers."],
  ["Capsicum", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "250 g", 30, 38, "🫑", "Green bell peppers."],
  ["Sunflower Oil", "Golden Drop", "masala-oil", "Oils & Ghee", "1 L", 155, 185, "🛢️", "Refined sunflower oil for everyday cooking.", ["bestseller"]],
  ["Desi Ghee", "Green Meadows", "masala-oil", "Oils & Ghee", "500 ml", 329, 365, "🧈", "Pure cow ghee with a rich aroma."],
  ["Turmeric Powder", "Spice Route", "masala-oil", "Masalas & Spices", "100 g", 32, 38, "🟡", "Bright, pure haldi powder."],
  ["Red Chilli Powder", "Spice Route", "masala-oil", "Masalas & Spices", "100 g", 45, 52, "🔴", "Guntur red chilli powder, hot and bright."],
  ["Biryani Masala", "Spice Route", "masala-oil", "Masalas & Spices", "50 g", 65, 75, "🫙", "Whole-spice blend for dum biryani."],
  ["Garam Masala", "Spice Route", "masala-oil", "Masalas & Spices", "100 g", 72, 85, "🫙", "Aromatic blend for curries."],
  ["Sambar Powder", "Spice Route", "masala-oil", "Masalas & Spices", "100 g", 48, 55, "🫙", "Andhra-style sambar powder."],
  ["Cumin Seeds (Jeera)", "Spice Route", "masala-oil", "Masalas & Spices", "100 g", 58, 68, "🌰", "Whole jeera for tempering."],
  ["Mustard Seeds", "Spice Route", "masala-oil", "Masalas & Spices", "100 g", 22, 26, "⚫", "Small black mustard seeds (avalu)."],
  ["Ginger Garlic Paste", "Spice Route", "masala-oil", "Masalas & Spices", "200 g", 49, 60, "🫙", "Ready-to-use fresh paste."],
  ["Tamarind", "Spice Route", "masala-oil", "Masalas & Spices", "200 g", 45, 55, "🟤", "Seedless tamarind for rasam and pulusu."],
  ["Iodised Salt", "Pure Crystal", "masala-oil", "Salt, Sugar & Jaggery", "1 kg", 26, 28, "🧂", "Free-flowing iodised salt."],
  ["Sugar", "Pure Crystal", "masala-oil", "Salt, Sugar & Jaggery", "1 kg", 48, 52, "🍚", "Fine white sugar."],
  ["Jaggery", "Pure Crystal", "masala-oil", "Salt, Sugar & Jaggery", "500 g", 55, 65, "🟫", "Chemical-free jaggery (bellam)."],
  ["Tea Powder", "Chai Time", "drinks", "Tea & Coffee", "250 g", 125, 140, "🍵", "Strong CTC tea for the perfect chai."],
  ["Filter Coffee Powder", "Chai Time", "drinks", "Tea & Coffee", "200 g", 135, 160, "☕", "South Indian filter coffee blend."],
  ["Sona Masoori Rice", "Golden Grain", "staples", "Rice", "5 kg", 349, 420, "🍚", "Light, everyday Sona Masoori rice from Andhra.", ["bestseller"]],
  ["Bombay Rava (Sooji)", "Golden Grain", "staples", "Atta & Flours", "500 g", 32, 38, "🌾", "Fine sooji for upma and kesari."],
  ["Besan", "Golden Grain", "staples", "Atta & Flours", "500 g", 58, 68, "🌾", "Gram flour for pakodi and bajji."],
  ["Instant Noodles", "Quickbite", "snacks", "Popcorn & Namkeen", "4 x 70 g", 56, 60, "🍜", "Masala noodles ready in 2 minutes."],
  ["Mutton Curry Cut", "Fresh Catch", "meat-fish", "Mutton", "500 g", 399, 450, "🍖", "Tender goat meat, curry cut."],
  ["Milk Rusk", "Daily Bake", "bakery", "Biscuits", "300 g", 45, 50, "🍞", "Crunchy rusk, perfect with chai."],
  // Curry vegetables, spices and pantry for recipe kits (appended so ids never change)
  ["Brinjal (Vankaya)", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "500 g", 30, 38, "🍆", "Small purple brinjals, perfect for gutti vankaya."],
  ["Lady Finger (Bhindi)", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "250 g", 25, 32, "🫛", "Tender bendakaya for fry and pulusu."],
  ["Drumstick", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "250 g", 30, 36, "🥢", "Fresh munagakaya for sambar and curry."],
  ["Bottle Gourd", "Kart Fresh", "fruits-vegetables", "Fresh Vegetables", "1 pc (approx. 700 g)", 32, 40, "🥒", "Tender sorakaya for curry and majjiga pulusu."],
  ["Gongura Leaves", "Kart Fresh", "fruits-vegetables", "Herbs & Leafy", "1 bunch", 15, 20, "🍃", "Tangy gongura (sorrel) leaves, an Andhra favourite."],
  ["Fresh Coconut", "Kart Fresh", "fruits-vegetables", "Fresh Fruits", "1 pc", 35, 45, "🥥", "Mature coconut for chutney and curries."],
  ["Raw Mango", "Kart Fresh", "fruits-vegetables", "Fresh Fruits", "500 g", 40, 50, "🥭", "Sour green mangoes for pachadi and pappu."],
  ["Fresh Prawns", "Fresh Catch", "meat-fish", "Fish & Seafood", "250 g", 249, 299, "🦐", "Cleaned and deveined medium prawns."],
  ["Fresh Cream", "Green Meadows", "dairy-breakfast", "Butter & Cheese", "200 ml", 69, 75, "🥛", "Cooking cream for rich gravies."],
  ["Idli Dosa Batter", "Green Meadows", "dairy-breakfast", "Batter & Ready Mix", "1 kg", 75, 85, "🥣", "Fresh fermented batter for soft idlis and crisp dosas.", ["bestseller"]],
  ["Coriander Powder", "Spice Route", "masala-oil", "Masalas & Spices", "100 g", 30, 36, "🫙", "Freshly ground dhaniya powder."],
  ["Chicken Masala", "Spice Route", "masala-oil", "Masalas & Spices", "100 g", 68, 78, "🫙", "Andhra-style blend for chicken curry and fry."],
  ["Cardamom (Elaichi)", "Spice Route", "masala-oil", "Masalas & Spices", "25 g", 85, 99, "🟢", "Green cardamom for sweets and biryani."],
  ["Cashew Nuts", "Nutty Farms", "masala-oil", "Dry Fruits & Nuts", "100 g", 119, 140, "🥜", "Whole cashews for payasam, kesari and gravies."],
  ["Raisins", "Nutty Farms", "masala-oil", "Dry Fruits & Nuts", "100 g", 55, 65, "🍇", "Golden kismis for sweets."],
  ["Mango Pickle (Avakaya)", "Amma's Kitchen", "masala-oil", "Pickles", "300 g", 129, 150, "🥭", "Fiery Andhra avakaya, made the traditional way."],
  ["Urad Dal", "Golden Grain", "staples", "Dals & Pulses", "500 g", 85, 99, "🫘", "Split urad dal for tempering and vadas."],
  ["Chana Dal", "Golden Grain", "staples", "Dals & Pulses", "500 g", 70, 80, "🫘", "Bengal gram dal for tempering and chutney."],
  ["Groundnuts", "Golden Grain", "staples", "Dals & Pulses", "500 g", 85, 99, "🥜", "Raw peanuts for pulihora, poha and chutney."],
  ["Poha (Atukulu)", "Golden Grain", "staples", "Atta & Flours", "500 g", 42, 50, "🍚", "Thick flattened rice for quick breakfast."],
  ["Vermicelli (Semiya)", "Golden Grain", "staples", "Atta & Flours", "400 g", 45, 52, "🍜", "Roasted semiya for payasam and upma."],
  ["Appadalu (Papad)", "Amma's Kitchen", "snacks", "Popcorn & Namkeen", "200 g", 45, 55, "🫓", "Crisp urad papads to fry with lunch."],
  ["Murukku", "Desi Bites", "snacks", "Popcorn & Namkeen", "200 g", 55, 65, "🥨", "Crunchy rice murukku (janthikalu)."],
  ["Spicy Mixture", "Desi Bites", "snacks", "Popcorn & Namkeen", "200 g", 50, 60, "🥨", "Hot and spicy Andhra mixture."],
  ["Gulab Jamun Mix", "Amma's Kitchen", "snacks", "Sweets", "200 g", 89, 105, "🍡", "Instant mix for soft gulab jamuns."],
  // Cool drinks and refreshers
  ["Cola", "Fizzup", "drinks", "Soft Drinks", "750 ml", 40, 45, "🥤", "Chilled fizzy cola.", ["bestseller"]],
  ["Lemon Soda", "Fizzup", "drinks", "Soft Drinks", "750 ml", 40, 45, "🍋", "Clear lemon-lime soda, crisp and refreshing."],
  ["Orange Fizz", "Fizzup", "drinks", "Soft Drinks", "750 ml", 40, 45, "🍊", "Sparkling orange drink."],
  ["Jeera Soda", "Desi Fizz", "drinks", "Soft Drinks", "250 ml", 20, 25, "🥤", "Tangy cumin masala soda, great after biryani."],
  ["Mango Drink", "Sunny Sip", "drinks", "Juices", "600 ml", 40, 45, "🥭", "Thick mango drink made with real pulp.", ["bestseller"]],
  ["Energy Drink", "Volt", "drinks", "Soft Drinks", "250 ml", 99, 115, "⚡", "Caffeinated energy drink."],
  ["Soda Water", "Desi Fizz", "drinks", "Water & Soda", "750 ml", 20, 22, "🫧", "Plain sparkling soda."],
  ["Packaged Drinking Water", "Aqua Pure", "drinks", "Water & Soda", "1 L", 20, 20, "💧", "Purified mineral water."],
  ["Ice Cubes", "Aqua Pure", "drinks", "Water & Soda", "1 kg", 30, 35, "🧊", "Hygienic party ice."],
  ["Masala Buttermilk", "Green Meadows", "drinks", "Milk Drinks & Lassi", "200 ml", 15, 18, "🥛", "Spiced majjiga with ginger and curry leaves."],
  ["Sweet Lassi", "Green Meadows", "drinks", "Milk Drinks & Lassi", "200 ml", 25, 30, "🥛", "Thick, chilled sweet lassi."],
  ["Rose Milk", "Green Meadows", "drinks", "Milk Drinks & Lassi", "200 ml", 30, 35, "🌹", "Chilled rose-flavoured milk."],
  ["Badam Milk", "Green Meadows", "drinks", "Milk Drinks & Lassi", "200 ml", 35, 40, "🥛", "Almond milk with saffron and cardamom."],
  ["Vanilla Ice Cream", "Chill Bowl", "drinks", "Ice Creams", "700 ml", 179, 220, "🍨", "Creamy vanilla tub for the family."],
  ["Mango Kulfi", "Chill Bowl", "drinks", "Ice Creams", "4 pcs", 120, 140, "🍦", "Rich mango kulfi sticks."],
  // Party and pooja needs
  ["Paper Plates", "PartyPal", "cleaning", "Party & Pooja Needs", "25 pcs", 49, 60, "🍽️", "Sturdy disposable plates."],
  ["Paper Cups", "PartyPal", "cleaning", "Party & Pooja Needs", "50 pcs", 45, 55, "🥤", "Disposable cups for drinks and chai."],
  ["Agarbatti", "Divya", "cleaning", "Party & Pooja Needs", "100 sticks", 45, 50, "🪔", "Sandalwood incense sticks."],
  ["Camphor (Karpooram)", "Divya", "cleaning", "Party & Pooja Needs", "50 g", 55, 65, "🕯️", "Pure camphor tablets for aarti."],
  ["Deepam Oil", "Divya", "cleaning", "Party & Pooja Needs", "500 ml", 99, 115, "🪔", "Lamp oil for pooja."],
  // Extra pack sizes for drinks
  ["Cola", "Fizzup", "drinks", "Soft Drinks", "2.25 L", 95, 110, "🥤", "Chilled fizzy cola."],
  ["Packaged Drinking Water", "Aqua Pure", "drinks", "Water & Soda", "5 L", 70, 80, "💧", "Purified mineral water."],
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
