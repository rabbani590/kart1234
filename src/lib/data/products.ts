import { SAMPLE_DATA } from "@/lib/sample-data";
import type { FoodFacts, Nutrition } from "@/lib/nutrition";
import type { Product } from "@/lib/types";

// Sample catalogue. Replace with GET /products when the backend exists.
// [name, brand, category, subcategory, unit, price, mrp, icon, description, tags?]
type Row = [string, string, string, string, string, number, number, string, string, string[]?];

const rows: Row[] = [
  // Fruits & Vegetables
  ["Banana Robusta", "Pakkinti Fresh", "fruits-vegetables", "Fresh Fruits", "6 pcs", 42, 55, "🍌", "Naturally ripened Robusta bananas, sweet and soft. Great for breakfast and smoothies.", ["bestseller"]],
  ["Shimla Apple", "Pakkinti Fresh", "fruits-vegetables", "Fresh Fruits", "4 pcs (approx. 600 g)", 139, 180, "🍎", "Crisp, juicy apples from Himachal orchards."],
  ["Pomegranate", "Pakkinti Fresh", "fruits-vegetables", "Fresh Fruits", "2 pcs (approx. 500 g)", 119, 150, "🍓", "Deep red arils, rich in antioxidants."],
  ["Robust Mango (Seasonal)", "Pakkinti Fresh", "fruits-vegetables", "Fresh Fruits", "1 kg", 149, 199, "🥭", "Sweet, aromatic mangoes picked at peak ripeness."],
  ["Hybrid Tomato", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "500 g", 24, 32, "🍅", "Firm, red tomatoes for curries and salads.", ["bestseller"]],
  ["Onion", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "1 kg", 38, 49, "🧅", "Everyday onions, medium sized.", ["bestseller"]],
  ["Potato", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "1 kg", 34, 42, "🥔", "Fresh potatoes, ideal for fries and sabzi."],
  ["Carrot (Ooty)", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "500 g", 35, 42, "🥕", "Sweet, crunchy Ooty carrots."],
  ["Coriander Leaves", "Pakkinti Fresh", "fruits-vegetables", "Herbs & Leafy", "100 g", 12, 15, "🌿", "Fragrant fresh coriander for garnish."],
  ["Spinach (Palak)", "Pakkinti Fresh", "fruits-vegetables", "Herbs & Leafy", "250 g", 22, 28, "🥬", "Tender spinach leaves, washed and bundled."],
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
  ["Banana Robusta", "Pakkinti Fresh", "fruits-vegetables", "Fresh Fruits", "12 pcs", 79, 110, "🍌", "Naturally ripened Robusta bananas, sweet and soft. Great for breakfast and smoothies."],
  ["Onion", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "2 kg", 72, 98, "🧅", "Everyday onions, medium sized."],
  ["Toned Fresh Milk", "Green Meadows", "dairy-breakfast", "Milk", "1 L", 55, 56, "🥛", "Pasteurised toned milk, 3% fat."],
  ["Farm Eggs", "Happy Hens", "dairy-breakfast", "Eggs", "30 pcs", 209, 249, "🥚", "Farm-fresh white eggs, protein packed."],
  ["Basmati Rice", "Golden Grain", "staples", "Rice", "5 kg", 589, 799, "🍚", "Long-grain aged basmati rice."],
  ["Whole Wheat Atta", "Golden Grain", "staples", "Atta & Flours", "10 kg", 479, 580, "🌾", "100% whole wheat chakki atta."],
  ["Baby Wipes", "Tiny Steps", "baby-care", "Diapers & Wipes", "72 pcs", 129, 160, "🧻", "Alcohol-free, gentle baby wipes."],
  // Kitchen staples (added later; appended so existing ids never change)
  ["Green Chilli", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "100 g", 10, 12, "🌶️", "Fresh, spicy green chillies."],
  ["Ginger", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "100 g", 18, 22, "🫚", "Fresh ginger root."],
  ["Garlic", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "100 g", 30, 36, "🧄", "Bold, aromatic garlic bulbs."],
  ["Lemon", "Pakkinti Fresh", "fruits-vegetables", "Fresh Fruits", "4 pcs", 20, 25, "🍋", "Juicy lemons."],
  ["Mint Leaves", "Pakkinti Fresh", "fruits-vegetables", "Herbs & Leafy", "1 bunch", 10, 12, "🌿", "Fresh pudina leaves."],
  ["Curry Leaves", "Pakkinti Fresh", "fruits-vegetables", "Herbs & Leafy", "1 bunch", 8, 10, "🍃", "Fresh karivepaku for tempering."],
  ["Cucumber", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "500 g", 28, 35, "🥒", "Crunchy green cucumbers."],
  ["Capsicum", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "250 g", 30, 38, "🫑", "Green bell peppers."],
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
  ["Brinjal (Vankaya)", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "500 g", 30, 38, "🍆", "Small purple brinjals, perfect for gutti vankaya."],
  ["Lady Finger (Bhindi)", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "250 g", 25, 32, "🫛", "Tender bendakaya for fry and pulusu."],
  ["Drumstick", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "250 g", 30, 36, "🥢", "Fresh munagakaya for sambar and curry."],
  ["Bottle Gourd", "Pakkinti Fresh", "fruits-vegetables", "Fresh Vegetables", "1 pc (approx. 700 g)", 32, 40, "🥒", "Tender sorakaya for curry and majjiga pulusu."],
  ["Gongura Leaves", "Pakkinti Fresh", "fruits-vegetables", "Herbs & Leafy", "1 bunch", 15, 20, "🍃", "Tangy gongura (sorrel) leaves, an Andhra favourite."],
  ["Fresh Coconut", "Pakkinti Fresh", "fruits-vegetables", "Fresh Fruits", "1 pc", 35, 45, "🥥", "Mature coconut for chutney and curries."],
  ["Raw Mango", "Pakkinti Fresh", "fruits-vegetables", "Fresh Fruits", "500 g", 40, 50, "🥭", "Sour green mangoes for pachadi and pappu."],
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
  ["Paper Plates", "PartyPal", "cleaning", "Party Needs", "25 pcs", 49, 60, "🍽️", "Sturdy disposable plates."],
  ["Paper Cups", "PartyPal", "cleaning", "Party Needs", "50 pcs", 45, 55, "🥤", "Disposable cups for drinks and chai."],
  ["Agarbatti", "Divya", "pooja", "Pooja Essentials", "100 sticks", 45, 50, "🪔", "Sandalwood incense sticks."],
  ["Camphor (Karpooram)", "Divya", "pooja", "Pooja Essentials", "50 g", 55, 65, "🕯️", "Pure camphor tablets for aarti."],
  ["Deepam Oil", "Divya", "pooja", "Lamps & Oil", "500 ml", 99, 115, "🪔", "Lamp oil for pooja."],
  // Extra pack sizes for drinks
  ["Cola", "Fizzup", "drinks", "Soft Drinks", "2.25 L", 95, 110, "🥤", "Chilled fizzy cola."],
  ["Packaged Drinking Water", "Aqua Pure", "drinks", "Water & Soda", "5 L", 70, 80, "💧", "Purified mineral water."],
  // Local farm-fresh: picked or milked this morning by farmers around Vuyyuru (see src/lib/data/farms.ts)
  ["Country Tomato (Natu)", "Ramana Rao Farm", "fruits-vegetables", "Fresh Vegetables", "500 g", 22, 30, "🍅", "Sour natu tomatoes picked this morning. Best for pappu, charu and pachadi.", ["farm"]],
  ["Farm Brinjal (Gutti)", "Ramana Rao Farm", "fruits-vegetables", "Fresh Vegetables", "500 g", 28, 38, "🍆", "Small round brinjals, tender and seedless. Made for gutti vankaya.", ["farm"]],
  ["Ridge Gourd (Beerakaya)", "Ramana Rao Farm", "fruits-vegetables", "Fresh Vegetables", "500 g", 30, 40, "🥒", "Tender beerakaya for curry, pappu and chutney.", ["farm"]],
  ["Thotakura (Amaranth)", "Satyavathi Greens", "fruits-vegetables", "Herbs & Leafy", "1 bunch", 12, 15, "🥬", "Fresh amaranth leaves cut at sunrise.", ["farm"]],
  ["Menthi Kura (Methi)", "Satyavathi Greens", "fruits-vegetables", "Herbs & Leafy", "1 bunch", 12, 15, "🌿", "Fresh fenugreek leaves for pappu and parotta.", ["farm"]],
  ["Raw Banana (Aratikaya)", "Akunuru Banana Garden", "fruits-vegetables", "Fresh Vegetables", "2 pcs (approx. 500 g)", 25, 32, "🍌", "Green cooking bananas for fry and curry.", ["farm"]],
  ["Karpura Banana", "Akunuru Banana Garden", "fruits-vegetables", "Fresh Fruits", "12 pcs", 60, 72, "🍌", "Small, sweet Karpura bananas, ripened naturally without carbide.", ["farm"]],
  ["Buffalo Milk (Farm)", "Venkateswara Dairy", "dairy-breakfast", "Milk", "1 L", 70, 76, "🥛", "Thick buffalo milk delivered within hours of milking.", ["farm"]],
  ["Clay Pot Curd", "Venkateswara Dairy", "dairy-breakfast", "Paneer & Curd", "500 g", 45, 50, "🏺", "Thick curd set in a clay pot from farm buffalo milk.", ["farm"]],
  ["Country Eggs (Natu Kodi)", "Nagamani Poultry", "dairy-breakfast", "Eggs", "6 pcs", 72, 84, "🥚", "Free-range natu kodi eggs from backyard hens.", ["farm"]],
  // Pooja and temple items
  ["Marigold Garland (Banti)", "Pakkinti Fresh", "pooja", "Flowers & Leaves", "2 m", 40, 50, "🌼", "Fresh orange marigold garland for doors, photos and the pooja room."],
  ["Jasmine Flowers (Malle Poolu)", "Pakkinti Fresh", "pooja", "Flowers & Leaves", "100 g", 50, 60, "💮", "Fragrant jasmine buds for the deity and for your hair."],
  ["Rose Petals", "Pakkinti Fresh", "pooja", "Flowers & Leaves", "100 g", 30, 36, "🌹", "Loose rose petals for archana and decoration."],
  ["Lotus Flower", "Pakkinti Fresh", "pooja", "Flowers & Leaves", "2 pcs", 40, 50, "🪷", "Fresh pink lotus, offered to Lakshmi Devi."],
  ["Mango Leaves (Toranam)", "Pakkinti Fresh", "pooja", "Flowers & Leaves", "1 bunch", 15, 20, "🍃", "Fresh mango leaves to tie a toranam at the door."],
  ["Banana Leaves", "Pakkinti Fresh", "pooja", "Flowers & Leaves", "5 pcs", 25, 30, "🌿", "Full banana leaves for naivedyam and festival meals."],
  ["Betel Leaves (Tamalapaku)", "Pakkinti Fresh", "pooja", "Flowers & Leaves", "20 pcs", 20, 25, "🍃", "Fresh betel leaves for tambulam and pooja."],
  ["Kumkum", "Divya", "pooja", "Pooja Essentials", "50 g", 20, 25, "🔴", "Bright red kumkum for pooja and guests."],
  ["Pasupu (Pooja Turmeric)", "Divya", "pooja", "Pooja Essentials", "50 g", 20, 25, "🟡", "Pure turmeric powder for pooja, gadapa and vratham."],
  ["Sandalwood Paste (Gandham)", "Divya", "pooja", "Pooja Essentials", "40 g", 35, 45, "🟤", "Cooling chandanam for the deity and tilakam."],
  ["Cotton Wicks (Vattulu)", "Divya", "pooja", "Lamps & Oil", "100 pcs", 20, 25, "🕯️", "Round cotton wicks for deepam."],
  ["Clay Diyas", "Divya", "pooja", "Lamps & Oil", "12 pcs", 60, 75, "🪔", "Hand-made clay pramidalu for Deepavali and Karthika masam."],
  ["Brass Diya", "Divya", "pooja", "Lamps & Oil", "1 pc", 249, 299, "🪔", "Traditional brass kundhi for daily deeparadhana."],
  ["Clay Ganesh Idol (Eco)", "Divya", "pooja", "Idols & Festival Decor", "1 pc (9 inch)", 299, 399, "🐘", "Eco-friendly clay Vinayaka idol that dissolves in water."],
  ["Rangoli Colours", "Divya", "pooja", "Idols & Festival Decor", "5 x 100 g", 99, 120, "🎨", "Bright powder colours for Sankranti muggulu."],
  ["Paper Kites", "Divya", "pooja", "Idols & Festival Decor", "5 pcs", 99, 125, "🪁", "Colourful paper kites (galipatalu) for Sankranti. Cotton thread only, no glass manja."],
  ["Herbal Holi Colours", "Divya", "pooja", "Idols & Festival Decor", "4 x 100 g", 149, 180, "🌈", "Skin-safe herbal gulal for Holi."],
  ["Satyanarayana Vratham Kit", "Divya", "pooja", "Pooja Kits", "1 kit", 499, 599, "🛕", "Everything for Satyanarayana swamy vratham: kalasam cloth, betel nuts, kumkum, pasupu, akshintalu, wicks and camphor."],
  ["Varalakshmi Vratham Kit", "Divya", "pooja", "Pooja Kits", "1 kit", 549, 649, "🪷", "Ammavari mukham, kalasam cloth, thoram threads, kumkum, pasupu, bangles and wicks."],
  // Festival food extras
  ["Dates (Kharjura)", "Nutty Farms", "masala-oil", "Dry Fruits & Nuts", "250 g", 120, 145, "🟤", "Soft seedless dates for iftar and sheer khurma."],
  ["Black Pepper", "Spice Route", "masala-oil", "Masalas & Spices", "50 g", 65, 75, "⚫", "Whole black pepper (miriyalu) for panakam and rasam."],
  ["Rice Flour", "Golden Grain", "staples", "Atta & Flours", "500 g", 40, 48, "🌾", "Fine rice flour for kudumulu, chakkilalu and muggulu."],
  ["Plum Cake", "Daily Bake", "bakery", "Cakes & Pastries", "400 g", 249, 299, "🎂", "Rich Christmas plum cake with dry fruits."],
  // School and stationery
  ["Ruled Notebook", "Vidya", "stationery", "Notebooks & Paper", "172 pages", 45, 50, "📓", "Single-line long notebook for school work."],
  ["Drawing Book", "Vidya", "stationery", "Notebooks & Paper", "36 pages", 40, 45, "🖼️", "Thick plain pages for drawing and colouring."],
  ["Pencils", "Vidya", "stationery", "Pens & Pencils", "10 pcs", 50, 60, "✏️", "Dark HB pencils for writing and drawing."],
  ["Eraser", "Vidya", "stationery", "Pens & Pencils", "2 pcs", 10, 10, "🧽", "Soft eraser that doesn't smudge."],
  ["Pencil Sharpener", "Vidya", "stationery", "Pens & Pencils", "1 pc", 5, 5, "✏️", "Small sharpener for school pencils."],
  ["Blue Ball Pens", "Vidya", "stationery", "Pens & Pencils", "5 pcs", 50, 50, "🖊️", "Smooth blue pens for school and office."],
  ["Wooden Ruler", "Vidya", "stationery", "School Needs", "30 cm", 15, 20, "📏", "Straight ruler with centimetres and inches."],
  ["Crayons", "Vidya", "stationery", "Art & Craft", "12 colours", 40, 50, "🖍️", "Bright wax crayons."],
  ["Glue Stick", "Vidya", "stationery", "Art & Craft", "8 g", 25, 30, "🧴", "Clean glue for paper and craft work."],
  ["Lunch Box", "Vidya", "stationery", "School Needs", "1 pc", 149, 199, "🍱", "Lunch box with a tight lid."],
  ["Water Bottle", "Vidya", "stationery", "School Needs", "750 ml", 129, 159, "🚰", "Reusable bottle for the school bag."],
  // Gym and diet foods (appended so ids never change)
  ["Soya Chunks", "Golden Grain", "staples", "Dals & Pulses", "200 g", 45, 55, "🟤", "Dry soya chunks (meal maker) for curry and pulao."],
  ["Kala Chana", "Golden Grain", "staples", "Dals & Pulses", "500 g", 60, 72, "🫘", "Brown chickpeas (senagalu) to soak, boil or sprout."],
  ["Whole Green Gram (Pesalu)", "Golden Grain", "staples", "Dals & Pulses", "500 g", 75, 88, "🟢", "Whole moong for pesarattu and sprouts."],
  ["Moong Sprouts", "Pakkinti Fresh", "fruits-vegetables", "Herbs & Leafy", "200 g", 30, 36, "🌱", "Fresh moong sprouts (molakalu) for salad and breakfast."],
  ["Roasted Chana (Putnalu)", "Golden Grain", "staples", "Dals & Pulses", "500 g", 70, 82, "🫘", "Roasted gram for snacks and chutney."],
  ["Rolled Oats", "Golden Grain", "dairy-breakfast", "Batter & Ready Mix", "500 g", 95, 115, "🥣", "Plain rolled oats for breakfast."],
  ["Foxtail Millet (Korralu)", "Golden Grain", "staples", "Rice", "500 g", 60, 72, "🌾", "Korralu, cooked like rice."],
  ["Little Millet (Samalu)", "Golden Grain", "staples", "Rice", "500 g", 65, 78, "🌾", "Samalu, cooked like rice."],
  ["Brown Rice", "Golden Grain", "staples", "Rice", "1 kg", 85, 99, "🍚", "Unpolished rice."],
  ["Ragi Flour", "Golden Grain", "staples", "Atta & Flours", "500 g", 40, 48, "🌾", "Finger millet flour for ragi java and sangati."],
];

// Made-up packet facts, only on test copies, so the gym and diet screens have something to show.
// On the live site every fact is typed in by the store. A few items are left "not known" on purpose.
const G = (kcal: number, protein: number, carbs: number, sugar: number, fibre: number, fat: number, sodium: number): Nutrition => ({ per: "100g", kcal, protein, carbs, sugar, fibre, fat, sodium });
const ML = (kcal: number, protein: number, carbs: number, sugar: number, fat: number, sodium: number): Nutrition => ({ per: "100ml", kcal, protein, carbs, sugar, fat, sodium });
const PLANT: FoodFacts = { diet: "veg", jain: true, peanuts: "none" };
const ROOT: FoodFacts = { diet: "veg", jain: false, peanuts: "none" };
const SAMPLE_FACTS: Record<string, { nutrition?: Nutrition; food?: FoodFacts }> = !SAMPLE_DATA ? {} : {
  "soya-chunks": { nutrition: G(345, 52, 33, 7.5, 13, 0.5, 20), food: PLANT },
  "kala-chana": { nutrition: G(360, 19, 60, 4, 15, 5, 25), food: PLANT },
  "whole-green-gram-pesalu": { nutrition: G(340, 23, 59, 3, 16, 1.2, 15), food: PLANT },
  "roasted-chana-putnalu": { nutrition: G(370, 21, 58, 3, 14, 6, 30), food: PLANT },
  "foxtail-millet-korralu": { nutrition: G(340, 11, 64, 1, 7, 4, 5), food: PLANT },
  "little-millet-samalu": { nutrition: G(345, 9, 67, 1, 7, 4, 6), food: { ...PLANT, peanuts: "may" } },
  "brown-rice": { nutrition: G(360, 7.5, 76, 0.8, 3.5, 2.7, 5), food: PLANT },
  "rolled-oats": { nutrition: G(380, 13, 65, 1, 10, 7, 5), food: PLANT },
  "ragi-flour": { nutrition: G(330, 7, 72, 1, 11, 1.5, 8), food: PLANT },
  "sona-masoori-rice": { nutrition: G(350, 7, 79, 0.2, 0.5, 0.5, 3), food: PLANT },
  "basmati-rice": { nutrition: G(352, 8, 78, 0.3, 1, 0.6, 3), food: PLANT },
  "toor-dal": { nutrition: G(340, 22, 60, 2, 9, 1.6, 15), food: PLANT },
  "moong-dal": { nutrition: G(345, 24, 59, 2, 8, 1.2, 15), food: PLANT },
  "groundnuts": { nutrition: G(567, 25, 16, 4.5, 8, 49, 18), food: { diet: "veg", jain: true, peanuts: "contains" } },
  "fresh-paneer": { nutrition: G(290, 18, 4, 3, 0, 23, 30), food: PLANT },
  "farm-eggs": { nutrition: { per: "piece", kcal: 72, protein: 6.3, carbs: 0.4, sugar: 0.2, fat: 5, sodium: 70 }, food: { diet: "egg", jain: false, peanuts: "none" } },
  "chicken-curry-cut": { nutrition: G(165, 20, 0, 0, 0, 9, 75), food: { diet: "nonveg", jain: false } },
  "toned-fresh-milk": { nutrition: ML(58, 3.1, 4.7, 4.7, 3, 50), food: PLANT },
  "full-cream-milk": { nutrition: ML(87, 3.3, 5, 5, 6, 50), food: PLANT },
  "masala-buttermilk": { nutrition: ML(25, 1.2, 2, 1.8, 1, 190), food: PLANT },
  "cola": { nutrition: ML(43, 0, 10.7, 10.7, 0, 4), food: PLANT },
  "sugar": { nutrition: G(398, 0, 99.5, 99.5, 0, 0, 1), food: PLANT },
  "jaggery": { nutrition: G(383, 0.4, 95, 85, 0, 0.1, 30), food: PLANT },
  "iodised-salt": { nutrition: G(0, 0, 0, 0, 0, 0, 38700), food: PLANT },
  "classic-salted-chips": { nutrition: G(545, 7, 52, 1, 4, 34, 650), food: ROOT },
  "onion": { food: ROOT }, "potato": { food: ROOT }, "garlic": { food: ROOT }, "ginger": { food: ROOT }, "ginger-garlic-paste": { food: ROOT },
  "hybrid-tomato": { food: PLANT }, "banana-robusta": { food: PLANT },
};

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
    // The farm names are invented (see farms.ts).
    brand: tags?.includes("farm") && !SAMPLE_DATA ? "Pakkinti Fresh" : brand,
    category,
    subcategory,
    unit,
    price,
    mrp,
    icon,
    description,
    tags,
    group: slugify(name),
    ...SAMPLE_FACTS[slugify(name)],
    // Invented, but the same in every build. The live site has no ratings yet: 0 means "show none".
    rating: SAMPLE_DATA ? 3.9 + (hash(name) % 10) / 10 : 0,
    ratingCount: SAMPLE_DATA ? 120 + (hash(name + unit) % 4800) : 0,
  }),
);
