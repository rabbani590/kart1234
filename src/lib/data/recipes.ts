// Ready-to-cook recipe kits and drink / party packs. One tap adds every ingredient.
// Quantities are for `serves` people (4 by default): main items scale with the number
// of people, pantry items (`fixed`) don't. Items are catalogue product groups
// (the product name slugified, see products.ts). Pakkinti AI uses these too.
// Telugu for names, descriptions and steps lives in src/lib/i18n/te.ts.

export type KitLine = { group: string; qty: number; fixed?: boolean; optional?: boolean };
export type KitCollection = "curries" | "biryani" | "dal" | "tiffin" | "snacks" | "drinks" | "gym" | "packs";
export type Kit = {
  slug: string;
  name: string;
  icon: string;
  collection: KitCollection;
  veg: boolean;
  minutes: number;
  serves: number;
  keys: string[]; // words Pakkinti AI matches, e.g. "gongura chicken"
  desc: string;
  lines: KitLine[];
  steps: string[];
  tip?: string;
  pair?: string[]; // drinks and sides that go well with it
};

export const COLLECTIONS: { id: KitCollection; name: string; icon: string }[] = [
  { id: "curries", name: "Curries & kura", icon: "🍛" },
  { id: "biryani", name: "Biryani & rice", icon: "🍚" },
  { id: "dal", name: "Pappu, sambar & pulusu", icon: "🥘" },
  { id: "tiffin", name: "Breakfast & tiffin", icon: "🥞" },
  { id: "snacks", name: "Snacks & sweets", icon: "🧆" },
  { id: "drinks", name: "Cool drinks & coolers", icon: "🥤" },
  { id: "gym", name: "Gym packs", icon: "💪" },
  { id: "packs", name: "Party & festival packs", icon: "🎉" },
];

// I = scales with people, S = pantry item (fixed), O = optional pantry item
const I = (group: string, qty = 1): KitLine => ({ group, qty });
const S = (group: string, qty = 1): KitLine => ({ group, qty, fixed: true });
const O = (group: string, qty = 1): KitLine => ({ group, qty, fixed: true, optional: true });

// Oil and salt are in most kitchens, so they start unticked.
const BASE = [O("sunflower-oil"), O("iodised-salt")];
const MASALA = [S("ginger-garlic-paste"), S("turmeric-powder"), S("red-chilli-powder")];
const TADKA = [S("mustard-seeds"), S("cumin-seeds-jeera"), S("curry-leaves")];
const COOL = ["jeera-soda", "masala-buttermilk", "cola"];

const kit = (k: Omit<Kit, "serves"> & { serves?: number }): Kit => ({ serves: 4, ...k });

export const KITS: Kit[] = [
  // ---------------------------------------------------------------- curries
  kit({
    slug: "andhra-chicken-curry", name: "Andhra chicken curry", icon: "🍗", collection: "curries", veg: false, minutes: 45,
    keys: ["chicken curry", "kodi kura", "andhra chicken curry"],
    desc: "Spicy home-style kodi kura with onion, tomato and Guntur chilli.",
    lines: [I("chicken-curry-cut", 2), S("onion"), I("hybrid-tomato"), S("green-chilli"), ...MASALA, S("chicken-masala"), S("coriander-leaves"), S("curry-leaves"), ...BASE],
    steps: [
      "Fry sliced onions and green chillies in oil until golden, then add ginger garlic paste.",
      "Add chicken with turmeric, chilli powder and salt. Cook covered for 10 minutes.",
      "Add chopped tomato and chicken masala, simmer until the oil separates, then finish with coriander.",
    ],
    tip: "A spoon of ghee at the end makes it taste like a dhaba curry.",
    pair: ["sona-masoori-rice", ...COOL],
  }),
  kit({
    slug: "gongura-chicken", name: "Gongura chicken", icon: "🍗", collection: "curries", veg: false, minutes: 50,
    keys: ["gongura chicken", "gongura kodi"],
    desc: "Tangy sorrel leaves cooked down with chicken, an Andhra classic.",
    lines: [I("chicken-curry-cut", 2), I("gongura-leaves", 2), S("onion"), S("green-chilli"), S("garlic"), ...MASALA, S("coriander-powder"), ...BASE],
    steps: [
      "Sauté gongura leaves with green chillies until mushy, then grind coarsely.",
      "Cook chicken with onion, ginger garlic paste, turmeric, chilli and coriander powder.",
      "Stir in the gongura paste and simmer for 10 minutes until thick.",
    ],
    pair: ["sona-masoori-rice", ...COOL],
  }),
  kit({
    slug: "chicken-fry", name: "Chicken fry", icon: "🔥", collection: "curries", veg: false, minutes: 35,
    keys: ["chicken fry", "kodi vepudu", "chicken 65"],
    desc: "Dry, spicy Andhra chicken fry with curry leaves.",
    lines: [I("chicken-curry-cut", 2), S("onion"), S("green-chilli"), S("curry-leaves"), ...MASALA, S("garam-masala"), S("lemon"), ...BASE],
    steps: [
      "Marinate chicken with ginger garlic paste, chilli, turmeric, salt and lemon for 20 minutes.",
      "Cook it in oil on high heat until the water dries up.",
      "Add onions, green chillies, curry leaves and garam masala. Fry until crisp.",
    ],
    pair: ["cola", "lemon-soda"],
  }),
  kit({
    slug: "mutton-curry", name: "Mutton curry", icon: "🍖", collection: "curries", veg: false, minutes: 70,
    keys: ["mutton curry", "mamsam kura", "goat curry"],
    desc: "Slow-cooked mutton in a rich onion and spice gravy.",
    lines: [I("mutton-curry-cut", 2), I("onion"), I("hybrid-tomato"), S("green-chilli"), ...MASALA, S("garam-masala"), S("coriander-powder"), S("coriander-leaves"), ...BASE],
    steps: [
      "Pressure cook mutton with turmeric, salt and ginger garlic paste for 5 whistles.",
      "Fry onions until brown, add tomato, chilli, coriander powder and garam masala.",
      "Add the mutton with its stock and simmer until the gravy coats the pieces.",
    ],
    pair: ["sona-masoori-rice", ...COOL],
  }),
  kit({
    slug: "gongura-mutton", name: "Gongura mutton", icon: "🍖", collection: "curries", veg: false, minutes: 75,
    keys: ["gongura mutton", "gongura mamsam"],
    desc: "Tender mutton in tangy gongura, the pride of Andhra kitchens.",
    lines: [I("mutton-curry-cut", 2), I("gongura-leaves", 2), I("onion"), S("green-chilli"), ...MASALA, S("garam-masala"), ...BASE],
    steps: [
      "Pressure cook mutton with turmeric, salt and ginger garlic paste.",
      "Cook gongura leaves with green chillies until soft and mash.",
      "Fry onions, add mutton, gongura and garam masala. Simmer until thick.",
    ],
    pair: ["sona-masoori-rice", ...COOL],
  }),
  kit({
    slug: "prawns-curry", name: "Prawns curry", icon: "🦐", collection: "curries", veg: false, minutes: 30,
    keys: ["prawns curry", "prawn curry", "royyala kura", "prawns"],
    desc: "Coastal Andhra royyala kura with tomato and coconut.",
    lines: [I("fresh-prawns", 2), S("onion"), I("hybrid-tomato"), S("green-chilli"), O("fresh-coconut"), ...MASALA, S("coriander-leaves"), ...BASE],
    steps: [
      "Toss prawns with turmeric, chilli and salt.",
      "Fry onions and green chillies, add ginger garlic paste and tomato and cook until soft.",
      "Add prawns and a little grated coconut. Cook for 6 to 8 minutes only so they stay tender.",
    ],
    pair: ["sona-masoori-rice", "lemon-soda"],
  }),
  kit({
    slug: "fish-pulusu", name: "Fish pulusu", icon: "🐟", collection: "curries", veg: false, minutes: 40,
    keys: ["fish pulusu", "chepala pulusu", "fish curry"],
    desc: "Tangy tamarind fish curry, best the next day.",
    lines: [I("fresh-rohu-fish", 2), S("onion"), I("hybrid-tomato"), S("tamarind"), S("green-chilli"), ...MASALA, S("coriander-powder"), ...TADKA, ...BASE],
    steps: [
      "Soak tamarind in warm water and squeeze out the juice.",
      "Fry onions and chillies, add tomato, turmeric, chilli and coriander powder, then the tamarind water.",
      "When it boils, slide in the fish and simmer gently without stirring for 15 minutes.",
    ],
    pair: ["sona-masoori-rice", "masala-buttermilk"],
  }),
  kit({
    slug: "egg-curry", name: "Egg curry", icon: "🥚", collection: "curries", veg: false, minutes: 30,
    keys: ["egg curry", "guddu kura", "egg"],
    desc: "Boiled eggs in a spicy onion tomato gravy.",
    lines: [I("farm-eggs"), S("onion"), I("hybrid-tomato"), S("green-chilli"), ...MASALA, S("garam-masala"), S("coriander-leaves"), ...BASE],
    steps: [
      "Boil, peel and lightly fry the eggs with a pinch of turmeric and chilli.",
      "Cook onions, ginger garlic paste and tomato into a thick masala.",
      "Add water and garam masala, drop in the eggs and simmer for 5 minutes.",
    ],
    pair: ["sona-masoori-rice", ...COOL],
  }),
  kit({
    slug: "paneer-butter-masala", name: "Paneer butter masala", icon: "🧀", collection: "curries", veg: true, minutes: 35,
    keys: ["paneer butter masala", "paneer", "butter paneer"],
    desc: "Creamy restaurant-style tomato gravy with soft paneer.",
    lines: [I("fresh-paneer", 2), I("salted-butter"), I("hybrid-tomato", 2), S("onion"), O("fresh-cream"), O("cashew-nuts"), S("ginger-garlic-paste"), S("red-chilli-powder"), S("garam-masala"), S("sugar"), S("iodised-salt")],
    steps: [
      "Cook onion, tomato and a few cashews, then blend smooth.",
      "Melt butter, add ginger garlic paste, the puree, chilli powder and garam masala.",
      "Add paneer cubes, a pinch of sugar and cream. Simmer for 5 minutes.",
    ],
    pair: ["sweet-lassi", "cola"],
  }),
  kit({
    slug: "gutti-vankaya", name: "Gutti vankaya", icon: "🍆", collection: "curries", veg: true, minutes: 40,
    keys: ["gutti vankaya", "stuffed brinjal", "brinjal curry", "vankaya kura"],
    desc: "Whole brinjals stuffed with peanut and spice masala.",
    lines: [I("brinjal-vankaya", 2), S("groundnuts"), S("onion"), S("tamarind"), ...MASALA, S("coriander-powder"), S("jaggery"), ...BASE],
    steps: [
      "Roast peanuts and grind with onion, chilli, coriander powder and a little jaggery.",
      "Slit the brinjals and stuff them with the masala.",
      "Cook in oil covered on low heat, add tamarind water and simmer until soft.",
    ],
    pair: ["sona-masoori-rice", "masala-buttermilk"],
  }),
  kit({
    slug: "bendakaya-fry", name: "Bendakaya fry", icon: "🫛", collection: "curries", veg: true, minutes: 25,
    keys: ["bendakaya fry", "bhindi fry", "okra fry", "bendakaya"],
    desc: "Crisp lady finger fry with peanuts and spices.",
    lines: [I("lady-finger-bhindi", 2), S("onion"), S("groundnuts"), ...TADKA, S("red-chilli-powder"), S("turmeric-powder"), ...BASE],
    steps: [
      "Wash and dry the bhindi completely, then cut into rounds.",
      "Temper mustard, jeera and curry leaves, add onion and bhindi.",
      "Fry uncovered until crisp, then add chilli powder, salt and crushed peanuts.",
    ],
    pair: ["sona-masoori-rice", "appadalu-papad"],
  }),
  kit({
    slug: "aloo-kurma", name: "Aloo kurma", icon: "🥔", collection: "curries", veg: true, minutes: 35,
    keys: ["aloo kurma", "potato curry", "aloo curry", "bangaladumpa kura"],
    desc: "Potatoes in a mild coconut and spice gravy, perfect with chapati.",
    lines: [I("potato", 1), S("onion"), I("hybrid-tomato"), O("fresh-coconut"), S("green-chilli"), ...MASALA, S("garam-masala"), S("coriander-leaves"), ...BASE],
    steps: [
      "Boil and cube the potatoes.",
      "Fry onion, green chilli, ginger garlic paste and tomato, then add the spices.",
      "Add potatoes, ground coconut and water. Simmer for 10 minutes.",
    ],
    pair: ["whole-wheat-atta", "sweet-lassi"],
  }),
  kit({
    slug: "veg-kurma", name: "Mixed veg kurma", icon: "🥕", collection: "curries", veg: true, minutes: 35,
    keys: ["veg kurma", "mixed veg", "vegetable kurma", "mixed vegetable curry"],
    desc: "Carrot, potato and capsicum in a creamy cashew coconut kurma.",
    lines: [I("carrot-ooty"), I("potato"), I("capsicum"), S("onion"), I("hybrid-tomato"), O("cashew-nuts"), O("fresh-coconut"), ...MASALA, S("garam-masala"), ...BASE],
    steps: [
      "Cut the vegetables and boil them until just soft.",
      "Grind coconut and cashews to a paste. Fry onion, tomato and spices.",
      "Add vegetables and paste, simmer for 8 minutes.",
    ],
    pair: ["sweet-lassi", "cola"],
  }),

  // ---------------------------------------------------------------- biryani & rice
  kit({
    slug: "chicken-biryani", name: "Chicken biryani", icon: "🍗", collection: "biryani", veg: false, minutes: 75,
    keys: ["chicken biryani", "biryani", "dum biryani"],
    desc: "Hyderabadi-style dum biryani with marinated chicken.",
    lines: [I("chicken-curry-cut", 2), I("basmati-rice"), I("onion"), I("hybrid-tomato"), I("thick-curd"), S("biryani-masala"), S("ginger-garlic-paste"), S("green-chilli"), S("mint-leaves"), S("coriander-leaves"), S("lemon"), S("sunflower-oil"), O("desi-ghee")],
    steps: [
      "Marinate chicken in curd, ginger garlic paste, biryani masala, mint and lemon for an hour.",
      "Fry onions until golden. Boil rice until 70% cooked.",
      "Layer chicken, rice, fried onions and ghee. Seal and cook on low heat (dum) for 25 minutes.",
    ],
    tip: "Marinate the chicken in curd and masala for at least an hour for the best dum biryani.",
    pair: ["jeera-soda", "cola", "masala-buttermilk"],
  }),
  kit({
    slug: "mutton-biryani", name: "Mutton biryani", icon: "🍖", collection: "biryani", veg: false, minutes: 100,
    keys: ["mutton biryani"],
    desc: "Rich dum biryani with tender mutton and saffron-ghee rice.",
    lines: [I("mutton-curry-cut", 2), I("basmati-rice"), I("onion"), I("thick-curd"), S("biryani-masala"), S("ginger-garlic-paste"), S("green-chilli"), S("mint-leaves"), S("lemon"), S("desi-ghee"), S("sunflower-oil")],
    steps: [
      "Marinate mutton overnight or pressure cook it half way with the marinade.",
      "Boil rice with whole spices until 70% cooked.",
      "Layer, seal and cook on dum for 30 minutes.",
    ],
    pair: ["jeera-soda", "cola", "masala-buttermilk"],
  }),
  kit({
    slug: "prawns-biryani", name: "Prawns biryani", icon: "🦐", collection: "biryani", veg: false, minutes: 60,
    keys: ["prawns biryani", "prawn biryani", "royyala biryani"],
    desc: "Coastal biryani with juicy prawns and mint.",
    lines: [I("fresh-prawns", 2), I("basmati-rice"), I("onion"), I("thick-curd"), S("biryani-masala"), S("ginger-garlic-paste"), S("green-chilli"), S("mint-leaves"), S("lemon"), S("sunflower-oil"), O("desi-ghee")],
    steps: [
      "Marinate prawns in curd, masala, mint and lemon for 20 minutes.",
      "Cook onions golden and add the prawns for 4 minutes.",
      "Layer with part-cooked rice and cook on dum for 15 minutes.",
    ],
    pair: ["jeera-soda", "lemon-soda"],
  }),
  kit({
    slug: "veg-biryani", name: "Veg biryani", icon: "🥕", collection: "biryani", veg: true, minutes: 50,
    keys: ["veg biryani", "vegetable biryani"],
    desc: "Fragrant biryani with carrot, potato and capsicum.",
    lines: [I("basmati-rice"), I("carrot-ooty"), I("potato"), I("capsicum"), I("onion"), I("thick-curd"), S("biryani-masala"), S("ginger-garlic-paste"), S("mint-leaves"), S("sunflower-oil"), O("desi-ghee")],
    steps: [
      "Cook vegetables with curd, biryani masala and mint.",
      "Boil rice until 70% cooked.",
      "Layer, top with fried onions and ghee, and cook on dum for 20 minutes.",
    ],
    pair: ["jeera-soda", "masala-buttermilk"],
  }),
  kit({
    slug: "pulihora", name: "Pulihora", icon: "🍋", collection: "biryani", veg: true, minutes: 30,
    keys: ["pulihora", "tamarind rice", "puliyogare"],
    desc: "Temple-style tamarind rice with peanuts and curry leaves.",
    lines: [O("sona-masoori-rice"), S("tamarind"), S("groundnuts"), S("chana-dal"), S("urad-dal"), S("green-chilli"), S("mustard-seeds"), S("curry-leaves"), S("turmeric-powder"), S("jaggery"), ...BASE],
    steps: [
      "Cook rice and spread it out to cool with a little oil and turmeric.",
      "Boil tamarind juice with chillies, jaggery and salt until thick.",
      "Temper peanuts, dals, mustard and curry leaves. Mix everything into the rice.",
    ],
    pair: ["masala-buttermilk", "appadalu-papad"],
  }),
  kit({
    slug: "lemon-rice", name: "Lemon rice", icon: "🍋", collection: "biryani", veg: true, minutes: 20,
    keys: ["lemon rice", "nimmakaya pulihora", "chitrannam"],
    desc: "Quick, tangy lunch box rice with peanuts.",
    lines: [O("sona-masoori-rice"), I("lemon"), S("groundnuts"), S("chana-dal"), S("green-chilli"), S("ginger"), S("mustard-seeds"), S("curry-leaves"), S("turmeric-powder"), ...BASE],
    steps: [
      "Cook rice and let it cool.",
      "Temper peanuts, chana dal, mustard, chillies, ginger, curry leaves and turmeric.",
      "Mix into the rice with lemon juice and salt.",
    ],
    pair: ["appadalu-papad", "mango-pickle-avakaya"],
  }),
  kit({
    slug: "curd-rice", name: "Curd rice", icon: "🥣", collection: "biryani", veg: true, minutes: 15,
    keys: ["curd rice", "perugu annam", "daddojanam"],
    desc: "Cooling curd rice with a crunchy tempering.",
    lines: [O("sona-masoori-rice"), I("thick-curd", 2), O("toned-fresh-milk"), S("green-chilli"), S("ginger"), ...TADKA, S("coriander-leaves"), S("iodised-salt"), O("cucumber")],
    steps: [
      "Mash soft cooked rice with curd, a little milk and salt.",
      "Temper mustard, jeera, curry leaves, chilli and ginger and pour over.",
      "Add grated cucumber and coriander. Serve chilled.",
    ],
    pair: ["mango-pickle-avakaya", "appadalu-papad"],
  }),

  // ---------------------------------------------------------------- dal, sambar, pulusu
  kit({
    slug: "tomato-pappu", name: "Tomato pappu", icon: "🍅", collection: "dal", veg: true, minutes: 30,
    keys: ["tomato pappu", "tomato dal", "pappu"],
    desc: "Everyday Andhra dal with tomatoes and a garlic tempering.",
    lines: [S("toor-dal"), I("hybrid-tomato", 2), S("green-chilli"), S("garlic"), S("turmeric-powder"), ...TADKA, S("coriander-leaves"), O("desi-ghee"), ...BASE],
    steps: [
      "Pressure cook dal with tomatoes, chillies and turmeric.",
      "Mash well and add salt.",
      "Temper with garlic, mustard, jeera and curry leaves. Finish with ghee.",
    ],
    pair: ["sona-masoori-rice", "mango-pickle-avakaya", "appadalu-papad"],
  }),
  kit({
    slug: "palakura-pappu", name: "Palakura pappu", icon: "🥬", collection: "dal", veg: true, minutes: 30,
    keys: ["palakura pappu", "spinach dal", "palak dal", "akukura pappu"],
    desc: "Spinach and dal, simple and healthy.",
    lines: [S("toor-dal"), I("spinach-palak", 2), S("onion"), S("green-chilli"), S("garlic"), S("turmeric-powder"), ...TADKA, ...BASE],
    steps: [
      "Cook dal with spinach, onion, chillies and turmeric.",
      "Mash lightly and add salt.",
      "Temper with garlic, mustard, jeera and curry leaves.",
    ],
    pair: ["sona-masoori-rice", "appadalu-papad"],
  }),
  kit({
    slug: "mamidikaya-pappu", name: "Mamidikaya pappu", icon: "🥭", collection: "dal", veg: true, minutes: 30,
    keys: ["mamidikaya pappu", "raw mango dal", "mango dal"],
    desc: "Tangy raw mango dal, a summer favourite.",
    lines: [S("toor-dal"), I("raw-mango"), S("green-chilli"), S("turmeric-powder"), S("red-chilli-powder"), ...TADKA, ...BASE],
    steps: [
      "Cook dal with chopped raw mango, chillies and turmeric.",
      "Mash and add salt and chilli powder.",
      "Temper with mustard, jeera and curry leaves.",
    ],
    pair: ["sona-masoori-rice", "appadalu-papad"],
  }),
  kit({
    slug: "sambar", name: "Sambar", icon: "🥘", collection: "dal", veg: true, minutes: 40,
    keys: ["sambar", "sambar rice", "sambar and rice", "dal rice", "drumstick sambar"],
    desc: "Andhra sambar with drumstick, tomato and carrot.",
    lines: [S("toor-dal"), S("tamarind"), S("sambar-powder"), I("drumstick"), I("hybrid-tomato"), S("onion"), I("carrot-ooty"), ...TADKA, S("coriander-leaves"), ...BASE],
    steps: [
      "Pressure cook toor dal and mash it.",
      "Boil vegetables in tamarind water with sambar powder and salt.",
      "Add the dal, simmer for 5 minutes and temper with mustard and curry leaves.",
    ],
    pair: ["sona-masoori-rice", "appadalu-papad"],
  }),
  kit({
    slug: "tomato-rasam", name: "Tomato rasam (charu)", icon: "🍲", collection: "dal", veg: true, minutes: 20,
    keys: ["rasam", "charu", "tomato rasam", "chaaru"],
    desc: "Peppery tamarind tomato charu for cold days.",
    lines: [I("hybrid-tomato"), S("tamarind"), S("garlic"), S("green-chilli"), S("cumin-seeds-jeera"), S("mustard-seeds"), S("curry-leaves"), S("coriander-leaves"), S("turmeric-powder"), ...BASE],
    steps: [
      "Boil tomatoes in tamarind water with salt and turmeric.",
      "Add crushed garlic, jeera and chillies.",
      "Temper with mustard and curry leaves and add coriander.",
    ],
    pair: ["sona-masoori-rice", "appadalu-papad"],
  }),
  kit({
    slug: "majjiga-pulusu", name: "Majjiga pulusu", icon: "🥛", collection: "dal", veg: true, minutes: 25,
    keys: ["majjiga pulusu", "kadhi", "buttermilk curry"],
    desc: "Buttermilk curry with bottle gourd and coconut.",
    lines: [I("thick-curd", 2), I("bottle-gourd"), S("besan"), O("fresh-coconut"), S("green-chilli"), S("ginger"), ...TADKA, S("turmeric-powder"), ...BASE],
    steps: [
      "Whisk curd with besan, turmeric, salt and water.",
      "Cook bottle gourd pieces and add ground coconut, ginger and chilli.",
      "Pour in the curd and heat gently without boiling. Temper and serve.",
    ],
    pair: ["sona-masoori-rice", "appadalu-papad"],
  }),

  // ---------------------------------------------------------------- tiffin
  kit({
    slug: "idli-dosa", name: "Idli, dosa and chutney", icon: "🥞", collection: "tiffin", veg: true, minutes: 20,
    keys: ["idli", "dosa", "idli dosa", "tiffin"],
    desc: "Ready batter plus coconut chutney and sambar powder.",
    lines: [I("idli-dosa-batter", 1), I("fresh-coconut"), S("chana-dal"), S("green-chilli"), S("sambar-powder"), ...TADKA, S("sunflower-oil")],
    steps: [
      "Steam idlis for 10 minutes or spread thin dosas on a hot tawa.",
      "Grind coconut, roasted chana dal, chilli and salt for chutney.",
      "Temper the chutney with mustard and curry leaves.",
    ],
    pair: ["filter-coffee-powder", "toned-fresh-milk"],
  }),
  kit({
    slug: "upma", name: "Upma", icon: "🍲", collection: "tiffin", veg: true, minutes: 15,
    keys: ["upma", "rava upma"],
    desc: "Soft rava upma with onion and curry leaves.",
    lines: [I("bombay-rava-sooji"), S("onion"), S("green-chilli"), S("ginger"), S("chana-dal"), S("mustard-seeds"), S("curry-leaves"), S("sunflower-oil"), O("cashew-nuts")],
    steps: [
      "Dry roast rava and keep aside.",
      "Temper mustard, chana dal, ginger, chillies, curry leaves and onion.",
      "Add twice the water, salt, then the rava slowly while stirring.",
    ],
    pair: ["tea-powder", "filter-coffee-powder"],
  }),
  kit({
    slug: "poha", name: "Poha (atukulu upma)", icon: "🍚", collection: "tiffin", veg: true, minutes: 15,
    keys: ["poha", "atukulu", "atukula upma"],
    desc: "Light flattened rice with peanuts and lemon.",
    lines: [I("poha-atukulu"), S("onion"), S("groundnuts"), S("green-chilli"), S("lemon"), S("mustard-seeds"), S("curry-leaves"), S("turmeric-powder"), S("sunflower-oil")],
    steps: [
      "Rinse poha and let it soften for 5 minutes.",
      "Fry peanuts, then mustard, curry leaves, chillies, onion and turmeric.",
      "Add poha and salt, toss, and squeeze lemon on top.",
    ],
    pair: ["tea-powder"],
  }),
  kit({
    slug: "pesarattu", name: "Pesarattu", icon: "🟢", collection: "tiffin", veg: true, minutes: 25,
    keys: ["pesarattu", "moong dosa"],
    desc: "Green gram dosa with ginger, the Andhra breakfast hero.",
    lines: [I("moong-dal"), S("ginger"), S("green-chilli"), S("onion"), S("cumin-seeds-jeera"), S("sunflower-oil"), O("bombay-rava-sooji")],
    steps: [
      "Soak moong dal for 4 hours and grind with ginger, chillies and jeera.",
      "Spread thin on a hot tawa and sprinkle chopped onion.",
      "Serve with upma inside for the classic MLA pesarattu.",
    ],
    pair: ["filter-coffee-powder"],
  }),
  kit({
    slug: "bread-omelette", name: "Bread omelette", icon: "🍳", collection: "tiffin", veg: false, minutes: 10,
    keys: ["bread omelette", "omelette"],
    desc: "Quick street-style bread omelette.",
    lines: [I("whole-wheat-bread"), I("farm-eggs"), S("onion"), S("green-chilli"), S("salted-butter"), S("coriander-leaves"), S("iodised-salt")],
    steps: [
      "Beat eggs with onion, chilli, coriander and salt.",
      "Pour on a buttered pan and place bread slices on top.",
      "Flip, fold and toast until golden.",
    ],
    pair: ["tea-powder", "orange-juice"],
  }),

  // ---------------------------------------------------------------- snacks & sweets
  kit({
    slug: "onion-pakodi", name: "Onion pakodi", icon: "🧅", collection: "snacks", veg: true, minutes: 20,
    keys: ["pakodi", "pakoda", "pakora", "onion pakodi", "snacks for rain"],
    desc: "Crunchy rainy-day pakodi with hot chai.",
    lines: [I("besan"), I("onion"), S("green-chilli"), S("curry-leaves"), S("sunflower-oil"), S("iodised-salt"), O("tea-powder")],
    steps: [
      "Slice onions thin and rub with salt and chillies.",
      "Add besan and curry leaves with very little water.",
      "Drop small bunches in hot oil and fry until crisp.",
    ],
    pair: ["tea-powder", "toned-fresh-milk"],
  }),
  kit({
    slug: "mirchi-bajji", name: "Mirchi bajji", icon: "🌶️", collection: "snacks", veg: true, minutes: 20,
    keys: ["mirchi bajji", "bajji", "mirapakaya bajji"],
    desc: "Stuffed chilli fritters, Vijayawada style.",
    lines: [I("besan"), I("green-chilli", 2), S("onion"), S("lemon"), S("red-chilli-powder"), S("sunflower-oil"), S("iodised-salt")],
    steps: [
      "Slit the chillies and remove seeds.",
      "Dip in a thick besan batter with chilli powder and salt.",
      "Fry until golden. Stuff with chopped onion and lemon juice.",
    ],
    pair: ["tea-powder", "cola"],
  }),
  kit({
    slug: "semiya-payasam", name: "Semiya payasam", icon: "🍮", collection: "snacks", veg: true, minutes: 25,
    keys: ["payasam", "semiya payasam", "kheer", "vermicelli kheer"],
    desc: "Festive vermicelli kheer with ghee-fried cashews.",
    lines: [I("toned-fresh-milk", 2), S("vermicelli-semiya"), S("sugar"), S("desi-ghee"), S("cashew-nuts"), S("raisins"), S("cardamom-elaichi")],
    steps: [
      "Roast vermicelli in ghee until golden.",
      "Boil milk, add the vermicelli and cook until soft. Add sugar.",
      "Fry cashews and raisins in ghee and add with crushed cardamom.",
    ],
  }),
  kit({
    slug: "rava-kesari", name: "Rava kesari", icon: "🟠", collection: "snacks", veg: true, minutes: 20,
    keys: ["kesari", "rava kesari", "sheera"],
    desc: "Quick sooji sweet for pooja and guests.",
    lines: [I("bombay-rava-sooji"), I("sugar"), S("desi-ghee"), S("cashew-nuts"), S("raisins"), S("cardamom-elaichi")],
    steps: [
      "Fry cashews and raisins in ghee, then roast the rava.",
      "Add hot water and cook until thick.",
      "Add sugar and cardamom and stir until it leaves the pan.",
    ],
  }),
  kit({
    slug: "gulab-jamun", name: "Gulab jamun", icon: "🍡", collection: "snacks", veg: true, minutes: 40,
    keys: ["gulab jamun", "jamun"],
    desc: "Soft jamuns in cardamom sugar syrup.",
    lines: [I("gulab-jamun-mix"), I("sugar"), S("cardamom-elaichi"), S("sunflower-oil"), O("desi-ghee")],
    steps: [
      "Knead the mix into a soft dough and roll into smooth balls.",
      "Fry on low heat until deep brown.",
      "Soak in warm sugar syrup with cardamom for 2 hours.",
    ],
    pair: ["vanilla-ice-cream"],
  }),

  // ---------------------------------------------------------------- drinks
  kit({
    slug: "masala-chai", name: "Masala chai", icon: "🍵", collection: "drinks", veg: true, minutes: 10,
    keys: ["chai", "tea", "tea time", "masala chai"],
    desc: "Strong ginger chai with rusk.",
    lines: [I("toned-fresh-milk"), S("tea-powder"), S("sugar"), S("ginger"), O("cardamom-elaichi"), O("milk-rusk")],
    steps: ["Boil water with crushed ginger and cardamom.", "Add tea powder and sugar, boil for a minute.", "Add milk, bring to a boil twice and strain."],
  }),
  kit({
    slug: "filter-coffee", name: "Filter coffee", icon: "☕", collection: "drinks", veg: true, minutes: 15,
    keys: ["filter coffee", "coffee"],
    desc: "South Indian filter coffee, frothy and strong.",
    lines: [I("toned-fresh-milk"), S("filter-coffee-powder"), S("sugar")],
    steps: ["Brew decoction in a coffee filter with hot water.", "Boil milk and add sugar.", "Mix with decoction and pour between tumblers for froth."],
  }),
  kit({
    slug: "cool-drinks-party", name: "Cool drinks party pack", icon: "🥤", collection: "drinks", veg: true, minutes: 0, serves: 10,
    keys: ["cool drinks", "cooldrinks", "soft drinks", "cold drinks", "cool drink"],
    desc: "Big bottles of cola, lemon soda and orange with ice and cups.",
    lines: [I("cola", 2), I("lemon-soda", 2), I("orange-fizz", 1), I("packaged-drinking-water", 2), S("ice-cubes", 2), S("paper-cups")],
    steps: ["Chill bottles for at least 2 hours.", "Fill cups halfway with ice.", "Keep water handy for kids and elders."],
  }),
  kit({
    slug: "summer-coolers", name: "Summer coolers", icon: "🧊", collection: "drinks", veg: true, minutes: 0,
    keys: ["summer", "coolers", "summer drinks", "beat the heat", "majjiga"],
    desc: "Buttermilk, lassi, rose milk and coconut water to beat the heat.",
    lines: [I("masala-buttermilk", 2), I("sweet-lassi"), I("rose-milk"), I("tender-coconut-water"), O("mango-kulfi")],
    steps: ["Keep everything in the fridge.", "Serve buttermilk with lunch and coconut water in the afternoon.", "Kulfi for dessert."],
  }),
  kit({
    slug: "nimmakaya-sharbat", name: "Nimmakaya sharbat", icon: "🍋", collection: "drinks", veg: true, minutes: 5,
    keys: ["lemon juice", "nimmakaya", "sharbat", "lemonade", "nimbu pani"],
    desc: "Fresh lemon soda sharbat with a pinch of salt.",
    lines: [I("lemon"), S("sugar"), S("soda-water", 2), S("ice-cubes"), O("mint-leaves"), S("iodised-salt")],
    steps: ["Squeeze lemons into a jug with sugar and a pinch of salt.", "Add crushed mint and ice.", "Top up with chilled soda just before serving."],
  }),

  // ---------------------------------------------------------------- gym
  // Ready baskets for one person for about a week. No promises about results: they are only food.
  kit({
    slug: "gym-muscle-gain", name: "Muscle gain pack", icon: "💪", collection: "gym", veg: false, minutes: 0, serves: 1,
    keys: ["muscle gain", "gym pack", "bulking", "protein pack"],
    desc: "Eggs, chicken, paneer, soya, oats, bananas and milk for one person for a week.",
    lines: [I("farm-eggs", 2), I("chicken-curry-cut", 2), I("fresh-paneer", 2), I("soya-chunks"), I("rolled-oats"), I("banana-robusta", 2), I("full-cream-milk", 3), O("groundnuts")],
    steps: ["Eat oats with milk and banana in the morning.", "Have eggs, soya or paneer with lunch.", "Cook chicken for dinner on training days."],
  }),
  kit({
    slug: "gym-muscle-gain-veg", name: "Veg muscle gain pack", icon: "🥛", collection: "gym", veg: true, minutes: 0, serves: 1,
    keys: ["veg muscle gain", "veg protein", "veg gym pack"],
    desc: "Paneer, soya, chana, sprouts, oats, bananas and milk, without eggs or meat.",
    lines: [I("fresh-paneer", 3), I("soya-chunks", 2), I("kala-chana"), I("moong-sprouts", 2), I("rolled-oats"), I("banana-robusta", 2), I("full-cream-milk", 3), O("groundnuts")],
    steps: ["Eat oats with milk and banana in the morning.", "Have boiled chana or sprouts as a snack.", "Cook soya or paneer curry for lunch and dinner."],
  }),
  kit({
    slug: "gym-weight-loss", name: "Weight loss pack", icon: "🥗", collection: "gym", veg: true, minutes: 0, serves: 1,
    keys: ["weight loss", "diet pack", "slim"],
    desc: "Vegetables, greens, sprouts, dal, curd and millets for one person for a week.",
    lines: [I("moong-sprouts", 2), I("cucumber"), I("hybrid-tomato"), I("carrot-ooty"), I("spinach-palak", 2), I("lemon"), I("moong-dal"), I("foxtail-millet-korralu"), I("thick-curd", 2), O("ragi-flour")],
    steps: ["Start lunch with a cucumber, carrot and sprouts salad.", "Cook korralu in place of rice.", "Have palakura pappu or moong dal for dinner."],
  }),
  kit({
    slug: "gym-student-budget", name: "Student budget pack", icon: "🎒", collection: "gym", veg: false, minutes: 0, serves: 1,
    keys: ["student budget", "hostel pack", "cheap protein"],
    desc: "Low-cost protein for a hostel room: eggs, soya, chana and bananas.",
    lines: [I("farm-eggs"), I("soya-chunks"), I("kala-chana"), I("banana-robusta"), O("roasted-chana-putnalu")],
    steps: ["Boil two eggs for breakfast with a banana.", "Soak chana overnight and boil it in the morning.", "Add soya chunks to any curry or rice."],
  }),

  // ---------------------------------------------------------------- packs
  kit({
    slug: "party-snacks", name: "Party snacks pack", icon: "🎉", collection: "packs", veg: true, minutes: 0, serves: 6,
    keys: ["party", "party snacks", "movie night", "snacks", "match night", "cricket"],
    desc: "Chips, namkeen, cool drinks, plates and cups for a house party.",
    lines: [I("classic-salted-chips", 2), I("masala-chips", 2), I("aloo-bhujia"), I("spicy-mixture"), I("butter-popcorn"), I("cola"), I("lemon-soda"), S("ice-cubes"), S("paper-plates"), S("paper-cups")],
    steps: ["Chill the drinks.", "Serve snacks in bowls or on paper plates.", "Keep extra ice ready."],
  }),
  kit({
    slug: "sudden-guests", name: "Sudden guests kit", icon: "🚪", collection: "packs", veg: true, minutes: 10, serves: 6,
    keys: ["guests", "sudden guests", "relatives coming", "visitors"],
    desc: "Chai, biscuits, mixture and a cool drink, ready in 10 minutes.",
    lines: [I("toned-fresh-milk"), S("tea-powder"), S("sugar"), I("digestive-biscuits"), I("spicy-mixture"), I("murukku"), I("mango-drink"), O("gulab-jamun-mix")],
    steps: ["Put the chai on.", "Plate mixture, murukku and biscuits.", "Serve mango drink chilled for the kids."],
  }),
  kit({
    slug: "sankranti-festival", name: "Sankranti festival kit", icon: "🪁", collection: "packs", veg: true, minutes: 0,
    keys: ["sankranti", "pongal", "festival"],
    desc: "Rice, jaggery, ghee, dry fruits and pooja items for Sankranti.",
    lines: [O("sona-masoori-rice"), S("moong-dal"), I("jaggery"), S("desi-ghee"), S("cashew-nuts"), S("raisins"), S("cardamom-elaichi"), S("toned-fresh-milk", 2), S("agarbatti"), S("camphor-karpooram"), S("deepam-oil"), O("murukku"), O("rangoli-colours"), O("paper-kites")],
    steps: ["Cook rice and moong dal in milk for sweet pongal.", "Melt jaggery and add with ghee, cashews, raisins and cardamom.", "Offer at pooja with lamps and camphor."],
  }),
  kit({
    slug: "ugadi-pachadi", name: "Ugadi pachadi kit", icon: "🌼", collection: "packs", veg: true, minutes: 10,
    keys: ["ugadi", "ugadi pachadi"],
    desc: "Raw mango, jaggery, tamarind and chilli for the six-taste pachadi.",
    lines: [I("raw-mango"), S("jaggery"), S("tamarind"), S("green-chilli"), S("iodised-salt"), O("banana-robusta"), S("agarbatti"), O("mango-leaves-toranam")],
    steps: ["Soak tamarind and take the juice.", "Add finely chopped raw mango, grated jaggery, chilli and a pinch of salt.", "Add neem flowers if you have them. Serve after pooja."],
  }),
  kit({
    slug: "pooja-essentials", name: "Pooja essentials", icon: "🪔", collection: "packs", veg: true, minutes: 0,
    keys: ["pooja", "puja", "pooja items", "vratham"],
    desc: "Agarbatti, camphor, deepam oil, coconut, bananas and prasadam.",
    lines: [S("agarbatti"), S("camphor-karpooram"), S("deepam-oil"), S("fresh-coconut", 2), S("banana-robusta"), S("jaggery"), O("bombay-rava-sooji"), O("desi-ghee")],
    steps: ["Light the deepam and agarbatti.", "Break the coconut and offer bananas.", "Make rava kesari for prasadam."],
  }),
  kit({
    slug: "sunday-lunch", name: "Sunday chicken lunch", icon: "🍽️", collection: "packs", veg: false, minutes: 60,
    keys: ["sunday lunch", "sunday special", "full meals", "non veg meals"],
    desc: "Chicken curry, rice, pappu, papad, pickle and buttermilk.",
    lines: [I("chicken-curry-cut", 2), O("sona-masoori-rice"), S("toor-dal"), I("hybrid-tomato"), S("onion"), ...MASALA, S("chicken-masala"), S("appadalu-papad"), S("mango-pickle-avakaya"), I("masala-buttermilk", 1), ...BASE],
    steps: ["Start the rice and tomato pappu.", "Make the chicken curry.", "Fry papads and serve with avakaya and chilled buttermilk."],
  }),

  // ---------------------------------------------------------------- festival packs (see src/lib/data/festivals.ts)
  kit({
    slug: "vinayaka-chavithi", name: "Vinayaka Chavithi kit", icon: "🐘", collection: "packs", veg: true, minutes: 0,
    keys: ["vinayaka chavithi", "ganesh chaturthi", "ganesha", "vinayaka"],
    desc: "Clay Ganesh idol, flowers, pooja items and everything for kudumulu.",
    lines: [S("clay-ganesh-idol-eco"), S("marigold-garland-banti"), S("mango-leaves-toranam"), S("kumkum"), S("pasupu-pooja-turmeric"), S("agarbatti"), S("camphor-karpooram"), S("cotton-wicks-vattulu"), S("deepam-oil"), S("fresh-coconut", 2), S("banana-robusta"), I("rice-flour"), I("chana-dal"), S("jaggery"), O("desi-ghee")],
    steps: ["Place the clay idol on a plank with a toranam of mango leaves.", "Make kudumulu: steam rice-flour balls with a filling of chana dal, jaggery and coconut.", "Do the pooja with flowers, kumkum and deepam, and offer kudumulu and bananas."],
  }),
  kit({
    slug: "varalakshmi-vratham", name: "Varalakshmi Vratham kit", icon: "🪷", collection: "packs", veg: true, minutes: 0,
    keys: ["varalakshmi", "varalakshmi vratham", "vratham", "sravana sukravaram"],
    desc: "Vratham kit, lotus, jasmine, coconut, betel leaves and rava kesari for naivedyam.",
    lines: [S("varalakshmi-vratham-kit"), S("lotus-flower"), S("jasmine-flowers-malle-poolu"), S("marigold-garland-banti"), S("fresh-coconut", 2), S("banana-robusta"), S("betel-leaves-tamalapaku"), S("deepam-oil"), I("bombay-rava-sooji"), S("sugar"), S("desi-ghee"), S("cashew-nuts")],
    steps: ["Decorate the kalasam with the ammavari mukham, flowers and jewellery.", "Tie the thoram after the pooja and offer tambulam to ladies.", "Make rava kesari with ghee and cashews for naivedyam."],
  }),
  kit({
    slug: "sri-rama-navami", name: "Panakam & vadapappu kit", icon: "🏹", collection: "packs", veg: true, minutes: 15,
    keys: ["sri rama navami", "rama navami", "panakam", "vadapappu"],
    desc: "Jaggery, pepper, cardamom and moong dal for Sri Rama Navami prasadam.",
    lines: [I("jaggery"), S("black-pepper"), S("cardamom-elaichi"), I("lemon"), I("moong-dal"), S("fresh-coconut"), S("banana-robusta"), S("betel-leaves-tamalapaku"), S("agarbatti")],
    steps: ["Panakam: dissolve jaggery in water, add crushed pepper, cardamom and a squeeze of lemon.", "Vadapappu: soak moong dal for an hour, drain and mix with grated coconut.", "Offer both to Sri Rama and share with everyone."],
  }),
  kit({
    slug: "deepavali", name: "Deepavali kit", icon: "🪔", collection: "packs", veg: true, minutes: 0,
    keys: ["deepavali", "diwali", "lakshmi pooja"],
    desc: "Clay diyas, wicks, oil, rangoli, flowers and sweets. No crackers.",
    lines: [S("clay-diyas", 2), S("cotton-wicks-vattulu"), S("deepam-oil"), S("rangoli-colours"), S("marigold-garland-banti", 2), S("mango-leaves-toranam"), S("lotus-flower"), I("gulab-jamun-mix"), S("cashew-nuts"), S("agarbatti"), S("camphor-karpooram")],
    steps: ["Draw a rangoli and tie the toranam in the morning.", "Do Lakshmi pooja with lotus and marigold in the evening.", "Light the diyas around the house and share gulab jamuns."],
  }),
  kit({
    slug: "dasara", name: "Dasara pooja kit", icon: "🏵️", collection: "packs", veg: true, minutes: 0,
    keys: ["dasara", "dussehra", "navaratri", "vijayadasami", "ayudha pooja"],
    desc: "Flowers, lemons for vahana pooja, kumkum, pasupu, coconut and prasadam.",
    lines: [S("marigold-garland-banti", 2), S("rose-petals"), S("lemon", 2), S("fresh-coconut", 2), S("kumkum"), S("pasupu-pooja-turmeric"), S("agarbatti"), S("camphor-karpooram"), S("banana-robusta"), I("bombay-rava-sooji"), S("sugar"), S("desi-ghee")],
    steps: ["Clean and decorate tools and vehicles with pasupu, kumkum and garlands.", "Break a coconut and crush lemons under the wheels for vahana pooja.", "Offer kesari and bananas to Durga Ammavaru."],
  }),
  kit({
    slug: "maha-shivaratri", name: "Maha Shivaratri kit", icon: "🔱", collection: "packs", veg: true, minutes: 0,
    keys: ["shivaratri", "maha shivaratri", "upavasam", "fasting"],
    desc: "Milk for abhishekam, fruits for the fast, deepam and pooja items.",
    lines: [I("toned-fresh-milk", 2), S("fresh-coconut"), I("banana-robusta"), S("dates-kharjura"), S("pasupu-pooja-turmeric"), S("deepam-oil"), S("cotton-wicks-vattulu"), S("agarbatti"), S("camphor-karpooram"), O("sandalwood-paste-gandham")],
    steps: ["Do abhishekam to the Shiva lingam with milk and water.", "Keep the fast with fruits, dates and milk.", "Keep the deepam lit through the night jagaram."],
  }),
  kit({
    slug: "krishnashtami", name: "Krishnashtami kit", icon: "🪈", collection: "packs", veg: true, minutes: 15,
    keys: ["krishnashtami", "janmashtami", "krishna", "gokulashtami"],
    desc: "Butter, curd, milk, atukulu and jaggery: everything little Krishna loves.",
    lines: [S("salted-butter"), I("thick-curd"), I("toned-fresh-milk"), I("poha-atukulu"), S("jaggery"), S("banana-robusta"), S("jasmine-flowers-malle-poolu"), S("agarbatti"), S("cardamom-elaichi")],
    steps: ["Mix atukulu with jaggery, grated coconut and cardamom for prasadam.", "Offer butter, curd and milk.", "Draw little feet from the door to the pooja room with rice flour."],
  }),
  kit({
    slug: "christmas", name: "Christmas feast pack", icon: "🎄", collection: "packs", veg: false, minutes: 60, serves: 6,
    keys: ["christmas", "xmas", "new year party"],
    desc: "Plum cake, chicken biryani essentials and cool drinks for the family.",
    lines: [S("plum-cake"), I("chicken-curry-cut", 2), I("basmati-rice"), S("biryani-masala"), S("ginger-garlic-paste"), S("onion"), S("thick-curd"), I("cola"), O("vanilla-ice-cream"), S("paper-plates")],
    steps: ["Marinate the chicken with curd, masala and ginger garlic paste.", "Make the biryani in layers and cook on dum.", "Cut the plum cake and serve with cold drinks and ice cream."],
  }),
  kit({
    slug: "ramzan-sheer-khurma", name: "Ramzan sheer khurma kit", icon: "🌙", collection: "packs", veg: true, minutes: 30,
    keys: ["ramzan", "ramadan", "eid", "sheer khurma", "iftar", "bakrid"],
    desc: "Semiya, milk, dates and dry fruits for sheer khurma, plus dates for iftar.",
    lines: [I("vermicelli-semiya"), I("full-cream-milk", 2), S("sugar"), I("dates-kharjura"), S("cashew-nuts"), S("raisins"), S("cardamom-elaichi"), S("desi-ghee"), O("mutton-curry-cut")],
    steps: ["Roast semiya and dry fruits in ghee.", "Add milk and simmer until creamy, then add sugar, chopped dates and cardamom.", "Serve warm or chilled after Eid namaz."],
  }),
  kit({
    slug: "holi", name: "Holi colours pack", icon: "🌈", collection: "packs", veg: true, minutes: 0, serves: 6,
    keys: ["holi", "colours", "rang"],
    desc: "Herbal colours, cool lassi and snacks for Holi with friends.",
    lines: [I("herbal-holi-colours"), I("sweet-lassi", 2), I("spicy-mixture"), I("lemon-soda"), O("gulab-jamun-mix")],
    steps: ["Apply coconut oil on skin and hair before playing.", "Play with herbal colours only.", "Cool down with lassi and snacks."],
  }),
  kit({
    slug: "karthika-deepam", name: "Karthika deepam kit", icon: "🪔", collection: "packs", veg: true, minutes: 0,
    keys: ["karthika", "karthika pournami", "karthika masam", "deepam"],
    desc: "Clay diyas, wicks, oil and banana leaves for Karthika Pournami deepalu.",
    lines: [S("clay-diyas", 2), S("cotton-wicks-vattulu", 2), S("deepam-oil"), S("banana-leaves"), S("pasupu-pooja-turmeric"), S("kumkum"), S("jasmine-flowers-malle-poolu"), S("camphor-karpooram")],
    steps: ["Clean the lamps and apply pasupu and kumkum.", "Light 365 wicks or as many diyas as you like in the evening.", "Float a deepam on a banana leaf in water if you are near a canal or temple tank."],
  }),
];

export const kitBySlug = (slug: string) => KITS.find((k) => k.slug === slug);
export const kitsIn = (c: KitCollection) => KITS.filter((k) => k.collection === c);
