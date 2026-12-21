// YouTube cooking videos for the recipe kits, mostly Telugu channels.
// Each id was checked with YouTube's oEmbed on 2026-12-21 (exists and allows embedding).
// Kits without a video show a "Watch on YouTube" search link instead.
export type RecipeVideo = { id: string; channel: string };

export const RECIPE_VIDEOS: Record<string, RecipeVideo> = {
  "andhra-chicken-curry": { id: "ZJrpwWR3T94", channel: "Daal Pani Recipes" },
  "gongura-chicken": { id: "mguNor3Y_AY", channel: "Renuka thoka" },
  "chicken-fry": { id: "cmxsEDyicTk", channel: "Tasty Vantalu" },
  "mutton-curry": { id: "04VQxjmoCog", channel: "RUCHI VANTILLU" },
  "gongura-mutton": { id: "-R5f0GQ5J70", channel: "Teluguruchi" },
  "prawns-curry": { id: "TzZww8HtFXQ", channel: "Macherla's Kitchen & Vlogs" },
  "fish-pulusu": { id: "Yv-d2x4tkz8", channel: "Lalitha Telugu Vantalu" },
  "egg-curry": { id: "G9uJy-a44J4", channel: "Mana Chef" },
  "paneer-butter-masala": { id: "JB4ISqZgeVY", channel: "RUCHI VANTILLU" },
  "gutti-vankaya": { id: "6BqcLAnwWzE", channel: "Tasty Vantalu" },
  "bendakaya-fry": { id: "t12IXGdwciE", channel: "Tasty Vantalu" },
  "aloo-kurma": { id: "J-B_pTqmozk", channel: "RUCHI VANTILLU" },
  "veg-kurma": { id: "MEv48Z6amGY", channel: "Tasty Vantalu" },
  "chicken-biryani": { id: "-WKevePVB-I", channel: "Vismai Food" },
  "mutton-biryani": { id: "vp9yufRr-yI", channel: "Mana Chef" },
  "prawns-biryani": { id: "ciSWR0-326s", channel: "Lalitha Telugu Vantalu" },
  "veg-biryani": { id: "2OTOfzQHcSQ", channel: "Lalitha Telugu Vantalu" },
  "pulihora": { id: "09PRl0rLrV0", channel: "Yours Chef" },
  "lemon-rice": { id: "efmo14IzXys", channel: "Telugu Taste Buds" },
  "curd-rice": { id: "1tNtQv-FoiE", channel: "Amma Chethi Vanta" },
  "tomato-pappu": { id: "HvVly1oArb4", channel: "ShravsCookBook TV" },
  "palakura-pappu": { id: "9nXhKT31vAc", channel: "Telugu Recipes 4 All" },
  "mamidikaya-pappu": { id: "-3YCDlYp56I", channel: "Cooking with Jaya" },
  "sambar": { id: "uNwDGTdtptY", channel: "Spice Mix Recipes" },
  "tomato-rasam": { id: "I9dGQJAJxRk", channel: "Telugu Recipes 4 All" },
  "majjiga-pulusu": { id: "oM2fIulhgaw", channel: "Tasty Vantalu" },
  "idli-dosa": { id: "sLugJ0A8hcM", channel: "Mana Chef" },
  "upma": { id: "WvEdxRZBDj8", channel: "Renuka thoka" },
  "poha": { id: "H3joKYQQFl0", channel: "Tasty Vantalu" },
  "pesarattu": { id: "DXC2RNBfOBc", channel: "Lalitha Telugu Vantalu" },
  "bread-omelette": { id: "DKfRYCwZfH0", channel: "TeluguStop" },
  "onion-pakodi": { id: "ccNhcxbYQFQ", channel: "Teluguruchi" },
  "mirchi-bajji": { id: "cr5v7OWU0Gw", channel: "Lahari World" },
  "semiya-payasam": { id: "gRKBGnGa_tg", channel: "Yummy Food" },
  "rava-kesari": { id: "63OxtaNQL0Q", channel: "Tasty Vantalu" },
  "gulab-jamun": { id: "a8T72DZ-E-k", channel: "Tasty Spice Eats" },
  "masala-chai": { id: "6RiHKGT1-hg", channel: "Tasty Vantalu" },
  "filter-coffee": { id: "NdddmL2Bfkw", channel: "Masalawali" },
  "nimmakaya-sharbat": { id: "e5QkO0oWO7U", channel: "Yours Chef" },
  "summer-coolers": { id: "Qb6uqcbVOk4", channel: "shravani's kitchen" },
  "sankranti-festival": { id: "XO_cJ_eX-dc", channel: "Amma Chethi Vanta" },
  "ugadi-pachadi": { id: "D-nmMZbXUY0", channel: "Amma Chethi Vanta" },
};

export const youtubeSearchUrl = (dish: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`${dish} recipe in telugu`)}`;
