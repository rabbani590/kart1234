// Made by `npm run sync` from the website's code. Don't edit; types are in website.d.ts.

// scripts/website-shim.ts
import kits from "../data/recipes.json";
import dictionary from "../data/telugu.json";
var te = dictionary;
var KITS = kits.kits;
var kitBySlug = (slug) => KITS.find((k) => k.slug === slug);
var products = [];
var setProducts = (list) => {
  products = list;
};
var allProducts = () => products;
var readyList = () => [];
var discountOf = (p) => p.mrp > p.price ? Math.round((p.mrp - p.price) / p.mrp * 100) : 0;
function variantsOf(p, list = products) {
  const all = list.filter((x) => x.group === p.group).sort((a, b) => a.price - b.price);
  const left = all.filter((x) => x.inStock);
  return left.length ? left : all;
}
function onePerGroup(list) {
  const seen = /* @__PURE__ */ new Set();
  return list.filter((p) => !seen.has(p.group) && seen.add(p.group));
}
var getDeals = (minOff = 20) => onePerGroup(products.filter((p) => p.inStock && discountOf(p) >= minOff));

// ../src/lib/search/loose-spelling.ts
function looseSpelling(s) {
  return s.toLowerCase().replace(/[^a-z]/g, "").replace(/m(?=[^aeioumpby])/g, "n").replace(/(ph|f)/g, "p").replace(/([kgcjtdpbs])h/g, "$1").replace(/ee|ii/g, "i").replace(/oo|uu/g, "u").replace(/w/g, "v").replace(/z/g, "j").replace(/(.)\1+/g, "$1");
}

// ../src/lib/search/local-names.ts
var LOCAL_NAMES = {
  // gym and diet foods
  mealmaker: "soya-chunks",
  soya: "soya-chunks",
  soyachunks: "soya-chunks",
  senagalu: "kala-chana",
  sanagalu: "kala-chana",
  molakalu: "moong-sprouts",
  sprouts: "moong-sprouts",
  putnalu: "roasted-chana-putnalu",
  oats: "rolled-oats",
  korralu: "foxtail-millet-korralu",
  korra: "foxtail-millet-korralu",
  samalu: "little-millet-samalu",
  sama: "little-millet-samalu",
  millets: "foxtail-millet-korralu",
  ragi: "ragi-flour",
  ragulu: "ragi-flour",
  // local farm-fresh, pooja and festival items
  beerakaya: "ridge-gourd-beerakaya",
  beerakayalu: "ridge-gourd-beerakaya",
  turai: "ridge-gourd-beerakaya",
  thotakura: "thotakura-amaranth",
  totakura: "thotakura-amaranth",
  amaranth: "thotakura-amaranth",
  menthikura: "menthi-kura-methi",
  methi: "menthi-kura-methi",
  aratikaya: "raw-banana-aratikaya",
  aratikayalu: "raw-banana-aratikaya",
  karpuram: "camphor-karpooram",
  karpura: "karpura-banana",
  banti: "marigold-garland-banti",
  bantipoolu: "marigold-garland-banti",
  marigold: "marigold-garland-banti",
  garland: "marigold-garland-banti",
  dandalu: "marigold-garland-banti",
  malle: "jasmine-flowers-malle-poolu",
  mallepoolu: "jasmine-flowers-malle-poolu",
  jasmine: "jasmine-flowers-malle-poolu",
  poolu: "jasmine-flowers-malle-poolu",
  flowers: "jasmine-flowers-malle-poolu",
  gulabi: "rose-petals",
  tamara: "lotus-flower",
  lotus: "lotus-flower",
  mamidaku: "mango-leaves-toranam",
  mamidakulu: "mango-leaves-toranam",
  toranam: "mango-leaves-toranam",
  aritaku: "banana-leaves",
  aritakulu: "banana-leaves",
  tamalapaku: "betel-leaves-tamalapaku",
  tamalapakulu: "betel-leaves-tamalapaku",
  paan: "betel-leaves-tamalapaku",
  betel: "betel-leaves-tamalapaku",
  kumkum: "kumkum",
  kumkuma: "kumkum",
  gandham: "sandalwood-paste-gandham",
  chandanam: "sandalwood-paste-gandham",
  vattulu: "cotton-wicks-vattulu",
  wicks: "cotton-wicks-vattulu",
  pramidalu: "clay-diyas",
  pramida: "clay-diyas",
  diya: "clay-diyas",
  diyas: "clay-diyas",
  kundhi: "brass-diya",
  vinayaka: "clay-ganesh-idol-eco",
  ganesh: "clay-ganesh-idol-eco",
  ganesha: "clay-ganesh-idol-eco",
  muggulu: "rangoli-colours",
  rangoli: "rangoli-colours",
  galipatam: "paper-kites",
  galipatalu: "paper-kites",
  kites: "paper-kites",
  kite: "paper-kites",
  gulal: "herbal-holi-colours",
  kharjuram: "dates-kharjura",
  karjuram: "dates-kharjura",
  khajur: "dates-kharjura",
  dates: "dates-kharjura",
  miriyalu: "black-pepper",
  pepper: "black-pepper",
  biyyampindi: "rice-flour",
  biyyappindi: "rice-flour",
  cake: "plum-cake",
  milk: "toned-fresh-milk",
  pala: "toned-fresh-milk",
  paalu: "toned-fresh-milk",
  palu: "toned-fresh-milk",
  doodh: "toned-fresh-milk",
  dudh: "toned-fresh-milk",
  egg: "farm-eggs",
  eggs: "farm-eggs",
  guddu: "farm-eggs",
  gudlu: "farm-eggs",
  kodiguddu: "farm-eggs",
  anda: "farm-eggs",
  ande: "farm-eggs",
  bread: "whole-wheat-bread",
  tomato: "hybrid-tomato",
  tomatoes: "hybrid-tomato",
  tamata: "hybrid-tomato",
  tamatar: "hybrid-tomato",
  tomatalu: "hybrid-tomato",
  onion: "onion",
  onions: "onion",
  ullipaya: "onion",
  ullipayalu: "onion",
  ulli: "onion",
  pyaz: "onion",
  pyaaz: "onion",
  potato: "potato",
  potatoes: "potato",
  aloo: "potato",
  alu: "potato",
  bangaladumpa: "potato",
  bangaladumpalu: "potato",
  curd: "thick-curd",
  perugu: "thick-curd",
  dahi: "thick-curd",
  yogurt: "thick-curd",
  rice: "sona-masoori-rice",
  biyyam: "sona-masoori-rice",
  chawal: "sona-masoori-rice",
  basmati: "basmati-rice",
  atta: "whole-wheat-atta",
  wheat: "whole-wheat-atta",
  godhuma: "whole-wheat-atta",
  godhumapindi: "whole-wheat-atta",
  gehun: "whole-wheat-atta",
  dal: "toor-dal",
  pappu: "toor-dal",
  kandi: "toor-dal",
  kandipappu: "toor-dal",
  kandulu: "toor-dal",
  toor: "toor-dal",
  tur: "toor-dal",
  tuvar: "toor-dal",
  arhar: "toor-dal",
  moong: "moong-dal",
  pesara: "moong-dal",
  pesarapappu: "moong-dal",
  pesalu: "moong-dal",
  mung: "moong-dal",
  oil: "sunflower-oil",
  nune: "sunflower-oil",
  noone: "sunflower-oil",
  tel: "sunflower-oil",
  ghee: "desi-ghee",
  neyyi: "desi-ghee",
  nei: "desi-ghee",
  salt: "iodised-salt",
  uppu: "iodised-salt",
  namak: "iodised-salt",
  sugar: "sugar",
  chakkera: "sugar",
  panchadara: "sugar",
  cheeni: "sugar",
  chini: "sugar",
  jaggery: "jaggery",
  bellam: "jaggery",
  gud: "jaggery",
  gur: "jaggery",
  tea: "tea-powder",
  chai: "tea-powder",
  teapodi: "tea-powder",
  coffee: "filter-coffee-powder",
  kaapi: "filter-coffee-powder",
  kapi: "filter-coffee-powder",
  chicken: "chicken-curry-cut",
  kodi: "chicken-curry-cut",
  kodimamsam: "chicken-curry-cut",
  murgi: "chicken-curry-cut",
  mutton: "mutton-curry-cut",
  mamsam: "mutton-curry-cut",
  meka: "mutton-curry-cut",
  fish: "fresh-rohu-fish",
  chepa: "fresh-rohu-fish",
  chepalu: "fresh-rohu-fish",
  machli: "fresh-rohu-fish",
  banana: "banana-robusta",
  bananas: "banana-robusta",
  arati: "banana-robusta",
  aratipandu: "banana-robusta",
  aratipallu: "banana-robusta",
  kela: "banana-robusta",
  apple: "shimla-apple",
  apples: "shimla-apple",
  seb: "shimla-apple",
  chilli: "green-chilli",
  chillies: "green-chilli",
  mirchi: "green-chilli",
  mirapakaya: "green-chilli",
  mirapakayalu: "green-chilli",
  pachimirchi: "green-chilli",
  coriander: "coriander-leaves",
  kothimeera: "coriander-leaves",
  kottimeera: "coriander-leaves",
  dhaniya: "coriander-leaves",
  dhania: "coriander-leaves",
  ginger: "ginger",
  allam: "ginger",
  adrak: "ginger",
  garlic: "garlic",
  vellulli: "garlic",
  vellullipaya: "garlic",
  lehsun: "garlic",
  lasun: "garlic",
  lemon: "lemon",
  nimmakaya: "lemon",
  nimmakayalu: "lemon",
  nimbu: "lemon",
  mint: "mint-leaves",
  pudina: "mint-leaves",
  turmeric: "turmeric-powder",
  pasupu: "turmeric-powder",
  haldi: "turmeric-powder",
  chips: "classic-salted-chips",
  butter: "salted-butter",
  venna: "salted-butter",
  makhan: "salted-butter",
  paneer: "fresh-paneer",
  cheese: "cheese-slices",
  soap: "neem-soap",
  sabbu: "neem-soap",
  toothpaste: "toothpaste",
  shampoo: "herbal-shampoo",
  detergent: "detergent-powder",
  surf: "detergent-powder",
  diapers: "baby-diapers-m",
  rava: "bombay-rava-sooji",
  ravva: "bombay-rava-sooji",
  upmaravva: "bombay-rava-sooji",
  sooji: "bombay-rava-sooji",
  suji: "bombay-rava-sooji",
  besan: "besan",
  senagapindi: "besan",
  noodles: "instant-noodles",
  // added with recipe kits
  brinjal: "brinjal-vankaya",
  vankaya: "brinjal-vankaya",
  baingan: "brinjal-vankaya",
  bhindi: "lady-finger-bhindi",
  okra: "lady-finger-bhindi",
  bendakaya: "lady-finger-bhindi",
  drumstick: "drumstick",
  munagakaya: "drumstick",
  gongura: "gongura-leaves",
  coconut: "fresh-coconut",
  kobbari: "fresh-coconut",
  prawns: "fresh-prawns",
  prawn: "fresh-prawns",
  royyalu: "fresh-prawns",
  sorakaya: "bottle-gourd",
  cream: "fresh-cream",
  batter: "idli-dosa-batter",
  cashew: "cashew-nuts",
  cashews: "cashew-nuts",
  jeedipappu: "cashew-nuts",
  kismis: "raisins",
  raisins: "raisins",
  elaichi: "cardamom-elaichi",
  yalakulu: "cardamom-elaichi",
  pickle: "mango-pickle-avakaya",
  avakaya: "mango-pickle-avakaya",
  papad: "appadalu-papad",
  appadalu: "appadalu-papad",
  poha: "poha-atukulu",
  atukulu: "poha-atukulu",
  semiya: "vermicelli-semiya",
  vermicelli: "vermicelli-semiya",
  peanuts: "groundnuts",
  palli: "groundnuts",
  murukku: "murukku",
  mixture: "spicy-mixture",
  cola: "cola",
  coke: "cola",
  pepsi: "cola",
  sprite: "lemon-soda",
  soda: "soda-water",
  fanta: "orange-fizz",
  water: "packaged-drinking-water",
  neellu: "packaged-drinking-water",
  ice: "ice-cubes",
  buttermilk: "masala-buttermilk",
  majjiga: "masala-buttermilk",
  lassi: "sweet-lassi",
  icecream: "vanilla-ice-cream",
  kulfi: "mango-kulfi",
  maaza: "mango-drink",
  frooti: "mango-drink",
  plates: "paper-plates",
  cups: "paper-cups",
  agarbatti: "agarbatti",
  camphor: "camphor-karpooram",
  karpooram: "camphor-karpooram"
};
var VOWELS = {
  అ: "a",
  ఆ: "aa",
  ఇ: "i",
  ఈ: "ii",
  ఉ: "u",
  ఊ: "uu",
  ఋ: "ru",
  ఎ: "e",
  ఏ: "ee",
  ఐ: "ai",
  ఒ: "o",
  ఓ: "oo",
  ఔ: "au"
};
var SIGNS = {
  "ా": "aa",
  "ి": "i",
  "ీ": "ii",
  "ు": "u",
  "ూ": "uu",
  "ృ": "ru",
  "ె": "e",
  "ే": "ee",
  "ై": "ai",
  "ొ": "o",
  "ో": "oo",
  "ౌ": "au"
};
var CONSONANTS = {
  క: "k",
  ఖ: "kh",
  గ: "g",
  ఘ: "gh",
  ఙ: "n",
  చ: "ch",
  ఛ: "chh",
  జ: "j",
  ఝ: "jh",
  ఞ: "n",
  ట: "t",
  ఠ: "th",
  డ: "d",
  ఢ: "dh",
  ణ: "n",
  త: "t",
  థ: "th",
  ద: "d",
  ధ: "dh",
  న: "n",
  ప: "p",
  ఫ: "ph",
  బ: "b",
  భ: "bh",
  మ: "m",
  య: "y",
  ర: "r",
  ఱ: "r",
  ల: "l",
  ళ: "l",
  వ: "v",
  శ: "sh",
  ష: "sh",
  స: "s",
  హ: "h"
};
function teluguToLatin(text) {
  let out = "";
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      if (next === "్")
        i++;
      else if (next && SIGNS[next]) {
        out += SIGNS[next];
        i++;
      } else out += "a";
    } else if (VOWELS[c]) out += VOWELS[c];
    else if (SIGNS[c]) out += SIGNS[c];
    else if (c === "ం" || c === "ఁ") out += "m";
    else if (c === "ః") out += "h";
    else out += c;
  }
  return out;
}
var keyCache = /* @__PURE__ */ new Map();
function looseKeys(p, withSection = true) {
  const id = `${p.name}|${p.subcategory}|${p.group}|${withSection}`;
  let keys = keyCache.get(id);
  if (!keys) {
    const names = withSection ? [p.name, p.subcategory] : [p.name];
    const forms = [...names];
    for (const en of names)
      if (te[en]) forms.push(teluguToLatin(te[en]));
    for (const [word, group] of Object.entries(LOCAL_NAMES))
      if (group === p.group) forms.push(word);
    const all = forms.flatMap((f) => [f, ...f.split(/[\s,&()/-]+/)]).map(looseSpelling).filter(Boolean);
    keys = [...new Set(all)];
    keyCache.set(id, keys);
  }
  return keys;
}
function groupForWord(word, catalogue) {
  if (LOCAL_NAMES[word]) return LOCAL_NAMES[word];
  const l = looseSpelling(word);
  if (l.length < 4) return void 0;
  return catalogue.find((p) => looseKeys(p).includes(l))?.group;
}
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best2 = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best2 = Math.min(best2, cur[j]);
    }
    if (best2 > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
function fuzzyGroupForWord(word, catalogue) {
  const l = looseSpelling(word);
  if (l.length < 4) return void 0;
  const max = l.length >= 7 ? 2 : 1;
  let best2;
  for (const p of catalogue)
    for (const k of looseKeys(p, false)) {
      if (k.length < 4) continue;
      const d = distance(l, k, max);
      if (d <= max && (!best2 || d < best2.d)) best2 = { group: p.group, d };
    }
  return best2?.group;
}

// ../src/lib/i18n/translate.ts
function fill(s, vars) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => k in vars ? String(vars[k]) : m);
}
var patterns = null;
function byPattern(en) {
  patterns ??= Object.entries(te).filter(([k]) => k.includes("{")).map(([k, v]) => {
    const names = [];
    const src = k.split(/(\{\w+\})/).map((part) => {
      const m = /^\{(\w+)\}$/.exec(part);
      if (m) {
        names.push(m[1]);
        return m[1] === "n" || m[1] === "m" ? "(\\d[\\d,.]*)" : "(.+?)";
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }).join("");
    return { re: new RegExp(`^${src}$`), names, te: v };
  });
  for (const p of patterns) {
    const m = p.re.exec(en);
    if (m && m.slice(1).every((v) => v.length <= 60)) return fill(p.te, Object.fromEntries(p.names.map((n, i) => [n, te[m[i + 1]] ?? m[i + 1]])));
  }
  return void 0;
}
function translate(lang, en, vars) {
  if (lang === "en") return fill(en, vars);
  const hit = te[en];
  if (hit !== void 0) return fill(hit, vars);
  return !vars && byPattern(en) || fill(en, vars);
}

// ../src/lib/ai/assistant.ts
var L = (group, qty = 1, opts = {}) => ({ group, qty, ...opts });
var KIT_RECIPES = KITS.map((k) => ({
  name: k.name,
  keys: [.../* @__PURE__ */ new Set([k.name.toLowerCase().replace(/\s*\(.*?\)/g, ""), ...k.keys])],
  serves: k.serves,
  lines: k.lines,
  tip: k.tip
}));
var BASKETS = [
  {
    name: "Breakfast",
    keys: ["breakfast", "bread omelette", "omelette"],
    lines: [L("whole-wheat-bread"), L("farm-eggs"), L("salted-butter", 1, { fixed: true }), L("toned-fresh-milk"), L("banana-robusta")]
  },
  {
    name: "Fruit salad",
    keys: ["fruit salad", "fruits", "healthy"],
    lines: [L("banana-robusta"), L("shimla-apple"), L("pomegranate"), L("cucumber"), L("lemon", 1, { fixed: true })]
  },
  {
    name: "Weekly groceries",
    keys: ["weekly", "week", "this week", "weekly groceries", "groceries"],
    lines: [
      L("toned-fresh-milk", 4),
      L("farm-eggs"),
      L("whole-wheat-bread"),
      L("onion"),
      L("hybrid-tomato", 2),
      L("potato"),
      L("banana-robusta"),
      L("thick-curd", 2),
      L("coriander-leaves", 2),
      L("green-chilli", 1),
      L("carrot-ooty"),
      L("toor-dal", 1, { fixed: true, optional: true }),
      L("tea-powder", 1, { fixed: true, optional: true }),
      L("classic-salted-chips", 1, { optional: true })
    ]
  },
  {
    name: "Monthly kitchen restock",
    keys: ["monthly", "month", "restock", "kirana"],
    lines: [
      L("sona-masoori-rice", 2),
      L("whole-wheat-atta"),
      L("toor-dal", 2),
      L("moong-dal"),
      L("sunflower-oil", 3),
      L("iodised-salt", 1, { fixed: true }),
      L("sugar", 2),
      L("tea-powder"),
      L("turmeric-powder", 1, { fixed: true }),
      L("red-chilli-powder", 1, { fixed: true }),
      L("mustard-seeds", 1, { fixed: true }),
      L("cumin-seeds-jeera", 1, { fixed: true }),
      L("tamarind", 1, { fixed: true }),
      L("detergent-powder", 1, { fixed: true }),
      L("dishwash-liquid", 1, { fixed: true }),
      L("toothpaste", 1),
      L("neem-soap", 1, { fixed: true }),
      L("desi-ghee", 1, { fixed: true, optional: true })
    ]
  },
  {
    name: "Cleaning kit",
    keys: ["cleaning", "clean the house", "laundry"],
    lines: [L("detergent-powder", 1, { fixed: true }), L("dishwash-liquid", 1, { fixed: true }), L("floor-cleaner", 1, { fixed: true })]
  },
  {
    name: "Baby essentials",
    keys: ["baby", "diaper", "diapers"],
    lines: [L("baby-diapers-m", 1, { fixed: true }), L("baby-wipes", 1, { fixed: true }), L("banana-robusta", 1, { fixed: true })]
  }
];
var RECIPES = [...KIT_RECIPES, ...BASKETS];
var SYNONYMS = LOCAL_NAMES;
var NUMBER_WORDS = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  dozen: 12
};
var TELUGU = [
  [/(\d+)\s*(?:మందికి|మంది|మనుషులకు)/g, "for $1 people"],
  // Spoken quantities: "అర కిలో", "పావు కిలో", "ఒక కిలో", "రెండు లీటర్లు"
  [/అర\s*(?=కిలో|కేజీ|కేజి|లీటర్)/g, " 0.5 "],
  [/పావు\s*(?=కిలో|కేజీ|కేజి|లీటర్)/g, " 0.25 "],
  [/(^|\s)(?:ఒక|ఒకటి|ఓ)(?=\s|$)/g, "$1 1 "],
  [/(^|\s)రెండు(?=\s|$)/g, "$1 2 "],
  [/(^|\s)మూడు(?=\s|$)/g, "$1 3 "],
  [/(^|\s)నాలుగు(?=\s|$)/g, "$1 4 "],
  [/(^|\s)ఐదు(?=\s|$)/g, "$1 5 "],
  [/(^|\s)ఆరు(?=\s|$)/g, "$1 6 "],
  [/(^|\s)ఏడు(?=\s|$)/g, "$1 7 "],
  [/(^|\s)ఎనిమిది(?=\s|$)/g, "$1 8 "],
  [/(^|\s)తొమ్మిది(?=\s|$)/g, "$1 9 "],
  [/(^|\s)పది(?=\s|$)/g, "$1 10 "],
  [/(^|\s)పన్నెండు(?=\s|$)/g, "$1 12 "],
  [/₹?\s*(\d+)\s*(?:లోపు|లోపల|కంటే తక్కువ)/g, "under $1"],
  ["చెక్అవుట్", "checkout"],
  ["ఆర్డర్ చేయండి", "place order"],
  ["ఇప్పుడే ఆర్డర్", "order now"],
  ["కార్ట్ ఖాళీ", "clear cart"],
  ["కార్ట్ చూపించు", "show cart"],
  ["నా కార్ట్", "show cart"],
  ["చివరి ఆర్డర్", "last order"],
  ["మళ్లీ ఆర్డర్", "reorder"],
  ["ఎప్పుడూ కొనేవి", "my usuals"],
  ["డీల్స్", "deals"],
  ["ఆఫర్లు", "offers"],
  ["తగ్గింపు", "discount"],
  ["కూపన్", "coupon"],
  ["నమస్కారం", "namaskaram"],
  ["నమస్తే", "namaste"],
  ["హలో", "hello"],
  ["సహాయం", "help"],
  ["చికెన్ బిర్యానీ", "chicken biryani"],
  ["మటన్ బిర్యానీ", "mutton biryani"],
  ["వెజ్ బిర్యానీ", "veg biryani"],
  ["బిర్యానీ", "biryani"],
  ["సాంబార్", "sambar"],
  ["పప్పు అన్నం", "dal rice"],
  ["కోడి కూర", "chicken curry"],
  ["చికెన్ కర్రీ", "chicken curry"],
  ["గుడ్డు కూర", "egg curry"],
  ["ఎగ్ కర్రీ", "egg curry"],
  ["పనీర్ బటర్ మసాలా", "paneer butter masala"],
  ["ఉప్మా", "upma"],
  ["పకోడీ", "pakodi"],
  ["బజ్జీ", "bajji"],
  ["చాయ్", "chai"],
  ["టీ టైమ్", "tea time"],
  ["అల్పాహారం", "breakfast"],
  ["పార్టీ", "party"],
  ["ఫ్రూట్ సలాడ్", "fruit salad"],
  ["వారపు సరుకులు", "weekly groceries"],
  ["వారానికి", "weekly"],
  ["నెల సరుకులు", "monthly"],
  ["నెలకు", "monthly"],
  ["శుభ్రపరిచే", "cleaning"],
  ["పిల్లల", "baby"],
  ["టమాటాలు", "tomato"],
  ["టమాటా", "tomato"],
  ["టమాట", "tomato"],
  ["ఉల్లిపాయలు", "onion"],
  ["ఉల్లిపాయ", "onion"],
  ["ఉల్లి", "onion"],
  ["ఆలుగడ్డ", "potato"],
  ["బంగాళదుంప", "potato"],
  ["అరటిపండ్లు", "banana"],
  ["అరటి", "banana"],
  ["నూనె", "oil"],
  ["ఉప్పు", "salt"],
  ["చక్కెర", "sugar"],
  ["పెరుగు", "curd"],
  ["నెయ్యి", "ghee"],
  ["చేపలు", "fish"],
  ["చేప", "fish"],
  ["మిర్చి", "chilli"],
  ["పప్పు", "dal"],
  ["బియ్యం", "rice"],
  ["గుడ్లు", "eggs"],
  ["పాలు", "milk"],
  ["సరుకులు", "groceries"],
  ["డజను", "dozen"],
  ["కిలోలు", "kg"],
  ["కిలో", "kg"],
  ["కేజీలు", "kg"],
  ["కేజీ", "kg"],
  ["కేజి", "kg"],
  ["కిలోల", "kg"],
  ["లీటర్ల", "l"],
  ["ప్యాకెట్ల", "pack"],
  ["ఇవ్వండి", ""],
  ["పంపండి", ""],
  ["తీసుకురండి", ""],
  ["గ్రాములు", "g"],
  ["గ్రాం", "g"],
  ["లీటర్లు", "l"],
  ["ప్యాకెట్లు", "pack"],
  ["లీటర్", "l"],
  ["ప్యాకెట్", "pack"],
  [" మరియు ", " and "],
  [" ఇంకా ", " and "],
  ["కావాలి", ""],
  ["కి ", " "]
];
var teNames = null;
function fromTelugu(input, reorder = true) {
  if (!/[\u0C00-\u0C7F]/.test(input)) return input;
  let s = input.replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 3174));
  for (const [from2, to] of TELUGU) if (typeof from2 !== "string") s = s.replace(from2, to);
  const words = TELUGU.filter((e) => typeof e[0] === "string").sort((a, b) => b[0].length - a[0].length);
  for (const [from2, to] of words) s = s.split(from2).join(` ${to} `);
  const known = /* @__PURE__ */ new Set([...[...readyList(), ...allProducts()].flatMap((p) => [p.name, p.subcategory]), ...KITS.map((k) => k.name)]);
  teNames ??= Object.entries(te).filter(([en]) => known.has(en)).map(([en, tel]) => [tel.replace(/\s*\(.*?\)\s*/g, " ").trim(), en.toLowerCase()]).filter(([tel]) => tel.length > 1).sort((a, b) => b[0].length - a[0].length);
  for (const [tel, en] of teNames) if (s.includes(tel)) s = s.split(tel).join(` ${en} `);
  if (reorder) s = s.replace(/([a-z][a-z ()]*?)\s+(\d+(?:\.\d+)?)\s*(kg|l|g|ml)\b/g, "$2 $3 $1");
  return s.replace(/\s+/g, " ").trim();
}
var sizesOf = (g) => {
  const p = allProducts().find((x) => x.group === g);
  return p ? variantsOf(p) : [];
};
var byGroup = (g) => sizesOf(g)[0];
var itemName = (g) => readyList().find((p) => p.group === g)?.name ?? g.replace(/-/g, " ");
var allGroups = () => onePerGroup(allProducts());
var price = (picks) => picks.reduce((s, p) => s + (allProducts().find((x) => x.id === p.id)?.price ?? 0) * p.qty, 0);
var picksTotal = price;
function parsePeople(t) {
  const m = t.match(/(?:for|serves?|feed)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/) ?? t.match(/(\d+)\s*(?:people|persons|members|guests|pax)/);
  if (!m) return null;
  const n = Number(m[1]) || NUMBER_WORDS[m[1]];
  return n > 0 && n <= 50 ? n : null;
}
function parseBudget(t) {
  const m = t.match(/(?:under|below|within|less than|budget(?: of)?|max(?:imum)?|upto|up to)\s*(?:rs\.?|₹|inr)?\s*(\d{2,6})/) ?? t.match(/(?:₹|rs\.?)\s*(\d{2,6})\s*(?:budget|only|max)/);
  return m ? Number(m[1]) : null;
}
function findRecipe(t) {
  let best2 = null;
  for (const r of RECIPES)
    for (const k of r.keys)
      if (new RegExp(`\\b${k}\\b`).test(t) && (!best2 || k.length > best2.len)) best2 = { r, len: k.length };
  return best2?.r ?? null;
}
function recipePicks(r, people) {
  const scale = people / (r.serves ?? 4);
  const picks = [];
  for (const line of r.lines) {
    const p = byGroup(line.group);
    if (!p) continue;
    const qty = line.fixed ? line.qty : Math.max(1, Math.round(line.qty * scale));
    picks.push({ id: p.id, qty, note: line.optional ? "optional" : void 0 });
  }
  return picks;
}
function fitBudget(picks, budget) {
  const out = picks.map((p) => ({ ...p }));
  const dropped = [];
  const name = (id) => allProducts().find((x) => x.id === id)?.name ?? "";
  while (price(out) > budget) {
    const opt = out.findLastIndex((p) => p.note === "optional");
    if (opt >= 0) {
      dropped.push(name(out[opt].id));
      out.splice(opt, 1);
      continue;
    }
    const many = out.findLastIndex((p) => p.qty > 1);
    if (many >= 0) {
      out[many].qty--;
      continue;
    }
    if (!out.length) break;
    dropped.push(name(out[out.length - 1].id));
    out.pop();
  }
  return { picks: out, dropped };
}
var packSize = (unit) => {
  const m = unit.toLowerCase().match(/([\d.]+)\s*(kg|g|l|ml)\b/);
  if (!m) return NaN;
  return Number(m[1]) * (m[2] === "g" || m[2] === "ml" ? 1e-3 : 1);
};
function parseListItem(raw, fuzzy = false) {
  let t = raw.trim().replace(/^(and|also|plus|some|get|add|buy|i need|need|want|please)\s+/g, "").trim();
  if (!t) return {};
  let qty = 1;
  let unit = null;
  const m = t.match(/^(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|dozen|a dozen)\s*(kg|g|gm|grams?|l|ltr|litres?|liters?|ml|pcs|pieces?|packs?|packets?|dozen)?\s+(?:of\s+)?(.+)$/);
  if (m) {
    const n = m[1] === "a dozen" ? 12 : Number(m[1]) || NUMBER_WORDS[m[1]] || 1;
    qty = m[2] === "dozen" ? n * 12 : n;
    unit = m[2] ?? null;
    t = m[3];
    if (unit && /^(g|gm|grams?|ml)$/.test(unit)) {
      qty = qty / 1e3;
      unit = unit === "ml" ? "l" : "kg";
    }
  }
  if (/[\u0C00-\u0C7F]/.test(t)) t = teluguToLatin(t);
  const words = t.toLowerCase().replace(/ice ?creams?/g, "icecream").replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  let group;
  const hits = words.filter((w) => SYNONYMS[w]);
  if (hits.length) {
    const nameOf = (g2) => allProducts().find((p) => p.group === g2)?.name.toLowerCase() ?? "";
    const fits2 = hits.find((h) => hits.every((o) => o === h || nameOf(SYNONYMS[h]).includes(o)));
    group = SYNONYMS[fits2 ?? hits[hits.length - 1]];
  }
  if (group && !sizesOf(group).length) group = void 0;
  if (!group) for (const w of words) group ??= groupForWord(w, allProducts());
  if (!group) {
    let best2 = 0;
    for (const p of allGroups()) {
      const hay = `${p.name} ${p.brand} ${p.subcategory}`.toLowerCase();
      const score = fuzzy ? words.filter((w) => w.length >= 4 && hay.split(/[^a-z]+/).some((h) => h === w || h === w.replace(/s$/, ""))).length : words.filter((w) => w.length > 2 && hay.includes(w.replace(/s$/, ""))).length;
      if (score > best2) {
        best2 = score;
        group = p.group;
      }
    }
  }
  let guess = false;
  if (!group && fuzzy)
    for (const w of words) {
      group ??= fuzzyGroupForWord(w, allProducts());
      if (group) guess = true;
    }
  if (!group) return { miss: raw.trim() };
  const g = (r) => guess ? { ...r, guess } : r;
  const variants = sizesOf(group);
  if (!variants.length) return { miss: raw.trim() };
  if (/egg/.test(group) && (!unit || /^(dozen|pcs|pieces?)$/.test(unit)) && qty >= 6) {
    const exact = variants.find((v) => parseInt(v.unit) === qty);
    if (exact) return g({ pick: { id: exact.id, qty: 1 } });
    return g({ pick: { id: variants[0].id, qty: Math.max(1, Math.round(qty / 12)) } });
  }
  if (unit && /^(kg|l|ltr|litre|litres|liter|liters)$/.test(unit)) {
    const sized = variants.filter((v) => packSize(v.unit) > 0);
    const exact = sized.find((v) => Math.abs(packSize(v.unit) - qty) < 1e-6);
    if (exact) return g({ pick: { id: exact.id, qty: 1 } });
    if (sized.length) {
      const fits2 = [...sized].sort((a, b) => packSize(b.unit) - packSize(a.unit)).find((v) => packSize(v.unit) <= qty) ?? sized[0];
      return g({ pick: { id: fits2.id, qty: Math.max(1, Math.round(qty / packSize(fits2.unit))) } });
    }
    return g({ pick: { id: variants[0].id, qty: Math.max(1, Math.round(qty)) } });
  }
  if (fuzzy && !unit && qty > 10) return { pick: { id: variants[0].id, qty: 1 }, guess: true };
  return g({ pick: { id: variants[0].id, qty: Math.max(1, Math.min(Math.round(qty), 20)) } });
}
function readListLine(raw) {
  const read = raw.replace(/\s+/g, " ").trim();
  let t = teluguToLatin(fromTelugu(read)).toLowerCase().replace(/(^|\s)[|!il](?=\s*(?:kg|kgs|g|gm|l|ltr|ml|pcs|pack|packet|dozen)\b)/g, "$11").replace(/½/g, "0.5").replace(/¼/g, "0.25").replace(/¾/g, "0.75").replace(/\b1\s*\/\s*2\b/g, "0.5").replace(/\b1\s*\/\s*4\b/g, "0.25").replace(/\b3\s*\/\s*4\b/g, "0.75").replace(/^\s*(?:\d{1,2}\s*[.)](?!\d)|[-*•·>~]+|[☐□✓✔]+)\s*/, "").replace(/(\d),(\d)/g, "$1.$2").replace(/(\d)\s*(?:kgs|kilos?|kilograms?)\b/g, "$1 kg").replace(/(\d)\s*(?:pkts?|packets?)\b/g, "$1 pack").replace(/(\d)\s*(?:nos?|pcs?)\b\.?/g, "$1 pcs").replace(/\b[a-z0-9]*[a-z][a-z0-9]*\b/g, (w) => /^\d+(\.\d+)?(kg|g|gm|l|ml|pcs|pack)$/.test(w) ? w : w.replace(/0/g, "o").replace(/1/g, "l").replace(/5/g, "s")).replace(/[|_=:;"“”'’()[\]{}]/g, " ").replace(/\s+[-–—]+\s*|\s*[-–—]+\s+/g, " ").replace(/\s+/g, " ").trim();
  const after = t.match(/^(.*?[a-z].*?)\s*(?:x|×|\*)?\s*(\d+(?:\.\d+)?)\s*(kg|g|gm|grams?|l|ltr|ml|pcs|pack|packs|dozen)?$/);
  if (after && !/^\d/.test(t)) t = `${after[2]}${after[3] ? ` ${after[3]}` : ""} ${after[1]}`;
  t = t.replace(/^(\d+(?:\.\d+)?)\s*(?:x|×|\*)\s*/, "$1 ").replace(/^(\d+(?:\.\d+)?)(kg|g|gm|l|ml|pcs|pack)\b/, "$1 $2");
  if (!/[a-z]{2}/.test(t)) return { read };
  const r = parseListItem(t, true);
  return r.pick ? { read, pick: r.pick, guess: r.guess } : { read };
}
function readList(text) {
  return text.split(/\n|,|;/).map((l) => l.trim()).filter((l) => /[a-zA-Z\u0C00-\u0C7F]{2}/.test(l)).map(readListLine);
}
function mergePicks(picks) {
  const map = /* @__PURE__ */ new Map();
  for (const p of picks) {
    const e = map.get(p.id);
    if (e) e.qty += p.qty;
    else map.set(p.id, { ...p });
  }
  return [...map.values()];
}
var CHIPS_START = ["Chicken biryani for 4", "Weekly groceries under ₹800", "2 milk, bread and a dozen eggs", "Reorder my last order", "Today's best deals"];
var SPOKEN_NUMBERS = { ...NUMBER_WORDS, twelve: 12, twenty: 20 };
function readSpoken(text) {
  const s = fromTelugu(text, false).toLowerCase().replace(/\bhalf\s+(?:a\s+)?(?=kg|kilo|litre|liter|l\b)/g, "0.5 ").replace(/\b(?:a\s+)?quarter\s+(?:kg|kilo)\b/g, "0.25 kg").replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty)\b/g, (w) => String(SPOKEN_NUMBERS[w])).replace(/(\d)\s*(?:kilos?|kgs?|kilograms?)\b/g, "$1 kg").replace(/(\d)\s*(?:litres?|liters?|ltrs?)\b/g, "$1 l").replace(/(\d)\s*(?:packets?|pkts?)\b/g, "$1 pack");
  const parts = [];
  const chunks = s.split(new RegExp("\\s*(?:[,;]|(?<!\\d)\\.|\\.(?!\\d)|\\band\\b|\\balso\\b|\\bthen\\b|\\n)\\s*"));
  const items = chunks.flatMap(
    (c) => /^\s*\d/.test(c) ? c.split(/\s+(?=\d)/) : c.split(new RegExp("(?<=\\d\\s*(?:kg|g|l|ml|pack|pcs|dozen))\\s+(?=[a-z\\u0C00-\\u0C7F])|(?<=\\d)\\s+(?!(?:kg|g|l|ml|pack|pcs|dozen)\\b)(?=[a-z\\u0C00-\\u0C7F])"))
  );
  for (const raw of items) {
    const part = raw.trim();
    if (!part) continue;
    if (/^\d+(?:\.\d+)?\s*(?:kg|g|l|ml|pack|pcs|dozen)?$/.test(part) && parts.length && !/\d/.test(parts[parts.length - 1])) {
      parts[parts.length - 1] += ` ${part}`;
      continue;
    }
    parts.push(part);
  }
  return parts.filter((p) => /[a-z\u0C00-\u0C7F]{2}/.test(p)).map(readListLine);
}
function welcome(lang = "en") {
  return {
    text: translate(lang, "Hi! I'm Pakkinti AI 👋 Tell me what you're cooking or what you need, and I'll fill your cart. You can type, or tap the mic and speak."),
    chips: CHIPS_START
  };
}
function ask(input, ctx, lang = "en") {
  const tr = (en, vars) => translate(lang, en, vars);
  const items = (n) => tr(n > 1 ? "{n} items" : "{n} item", { n });
  const t = fromTelugu(input).toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim();
  if (!t) return welcome(lang);
  if (/\b(checkout|check out|place (the |my )?order|order now|confirm( order)?|pay now|buy now|proceed)\b/.test(t)) {
    const count = Object.values(ctx.cart).reduce((a, b) => a + b, 0);
    if (!count) return { text: tr("Your cart is empty right now. Tell me what you need first, for example “weekly groceries”."), chips: CHIPS_START };
    return { text: tr("Great, taking you to checkout with {items}. Pick your address and payment there and you're done.", { items: items(count) }), run: "checkout" };
  }
  if (/\b(clear|empty|remove all|reset)\b.*\bcart\b/.test(t)) {
    return { text: tr("Done, I've emptied your cart."), run: "clear-cart", chips: CHIPS_START };
  }
  if (/\b(what('?s| is) in|show|view|see)\b.*\bcart\b|^cart$/.test(t)) {
    const picks2 = Object.entries(ctx.cart).map(([id, qty]) => ({ id: Number(id), qty }));
    if (!picks2.length) return { text: tr("Your cart is empty."), chips: CHIPS_START };
    return { text: tr("Here's your cart: {items}, ₹{total}.", { items: items(picks2.length), total: price(picks2) }), picks: picks2, actions: ["checkout"], chips: ["Place my order", "Clear my cart"] };
  }
  const greeting = /^(hi|hello|hey|namaste|namaskaram|help|what can you do)\b/.test(t);
  if (!greeting && !allProducts().length) return { text: tr("We're filling our shelves. Products are coming soon.") };
  if (/\b(reorder|re-order|order again|last order|previous order|same as last|my usual|usuals|repeat)\b/.test(t)) {
    const last = ctx.pastOrders[0];
    if (/\busual/.test(t) && ctx.pastOrders.length > 1) {
      const freq = /* @__PURE__ */ new Map();
      for (const o of ctx.pastOrders) for (const l of o) freq.set(l.productId, (freq.get(l.productId) ?? 0) + 1);
      const picks3 = [...freq.entries()].filter(([, n]) => n >= 2).map(([id]) => ({ id, qty: 1 }));
      if (picks3.length) return { text: tr("These are the things you buy most often (₹{total}).", { total: price(picks3) }), picks: picks3, actions: ["add-all", "checkout"] };
    }
    if (!last?.length) return { text: tr("I couldn't find a past order yet. Once you order, I can repeat it in one tap."), chips: CHIPS_START };
    const picks2 = last.map((l) => ({ id: l.productId, qty: l.qty }));
    return { text: tr("Here's your last order again, ₹{total} at today's prices.", { total: price(picks2) }), picks: picks2, actions: ["add-all", "checkout"], chips: ["Show my usuals", "Place my order"] };
  }
  if (/\b(deal|deals|offer|offers|discount|cheap|sale)\b/.test(t)) {
    const deals = getDeals(20).sort((a, b) => discountOf(b) - discountOf(a)).slice(0, 8);
    if (!deals.length) return { text: tr("There are no deals today."), chips: CHIPS_START };
    return {
      text: tr("Today's best deals, up to {n}% off:", { n: discountOf(deals[0]) }),
      picks: deals.map((p) => ({ id: p.id, qty: 1, note: `${discountOf(p)}% ${tr("off")}` })),
      actions: ["add-all"],
      chips: ["Use coupon codes", "Weekly groceries under ₹800"]
    };
  }
  if (/\b(coupon|code|promo)\b/.test(t)) {
    return { text: tr("Coupons that work today are on the Offers page and in the coupon box at checkout."), chips: CHIPS_START };
  }
  if (greeting) return welcome(lang);
  if (/\b(dinner|lunch|cook|idea|ideas|what should i)\b/.test(t) && !findRecipe(t)) {
    return { text: tr("Here are a few ideas. Tap one and I'll add everything you need:"), chips: ["Chicken biryani for 4", "Sambar and rice", "Paneer butter masala", "Egg curry", "Veg biryani for 3"] };
  }
  const change = ctx.about && /^(make it |now |and |ok )*(for \S+( people)?|(under|below|within) \S+)$/.test(t) && !findRecipe(t) ? ctx.about : null;
  const budget = parseBudget(t) ?? change?.budget ?? null;
  const looksLikeList = /,|\n/.test(t);
  const recipe = change ? RECIPES.find((r) => r.name === change.name) ?? null : looksLikeList ? null : findRecipe(t);
  if (recipe) {
    const people = parsePeople(t) ?? change?.people ?? recipe.serves ?? 4;
    let picks2 = recipePicks(recipe, people);
    const lacking = recipe.lines.filter((l) => !l.optional && !byGroup(l.group)).map((l) => tr(itemName(l.group)));
    if (!picks2.length) return { text: tr("We don't have the items for {name} yet. They are coming soon.", { name: tr(recipe.name) }), chips: CHIPS_START };
    let dropped = [];
    if (budget) ({ picks: picks2, dropped } = fitBudget(picks2, budget));
    const name = tr(recipe.name);
    const serving = /weekly|monthly|kit|essentials|snacks|pack|coolers/i.test(recipe.name) ? name : tr("{name} for {n}", { name, n: people });
    let text = lacking.length ? tr("{what}: here's what our shop has, ₹{total}.", { what: serving, total: price(picks2) }) : tr("{what}: here's everything you need, ₹{total}.", { what: serving, total: price(picks2) });
    if (budget)
      text += " " + (price(picks2) <= budget ? tr("That fits your ₹{budget} budget.", { budget }) : tr("That's the closest I can get to ₹{budget}.", { budget }));
    if (recipe.tip) text += ` ${tr("Tip:")} ${tr(recipe.tip)}`;
    return {
      text,
      picks: picks2,
      skipped: dropped.length || lacking.length ? [...lacking.map((name2) => tr("{name} (not in our shop yet)", { name: name2 })), ...dropped.map((d) => tr("{name} (left out to fit budget)", { name: tr(d) }))] : void 0,
      actions: ["add-all", "checkout"],
      chips: ["Place my order", "Make it for 6", "Under ₹500"],
      about: { name: recipe.name, people, budget }
    };
  }
  const parts = t.replace(/\b(i need|i want|please|get me|add|buy|order|send)\b/g, ",").split(/,|\band\b|\n|;|\+|&/).map((s) => s.trim()).filter((s) => s.length > 1);
  const picks = [];
  const misses = [];
  for (const part of parts) {
    const r = parseListItem(part);
    if (r.pick) picks.push(r.pick);
    else if (r.miss) misses.push(r.miss);
  }
  if (picks.length) {
    let merged = mergePicks(picks);
    let dropped = [];
    if (budget) ({ picks: merged, dropped } = fitBudget(merged, budget));
    return {
      text: tr("Got it, I found {items} for ₹{total}. Adjust the quantities if you like, then add them to your cart.", {
        items: items(merged.length),
        total: price(merged)
      }),
      picks: merged,
      skipped: [
        ...misses.map((m) => tr("“{name}” (not found)", { name: m })),
        ...dropped.map((d) => tr("{name} (left out to fit budget)", { name: tr(d) }))
      ],
      actions: ["add-all", "checkout"],
      chips: ["Place my order", "Today's best deals"]
    };
  }
  return {
    text: tr("Sorry, I didn't catch that. Try a dish (“chicken biryani for 4”), a list (“2 milk, bread, eggs”) or a plan (“weekly groceries under ₹800”)."),
    chips: CHIPS_START
  };
}
function boughtTogether(p, limit = 6) {
  const score = /* @__PURE__ */ new Map();
  for (const r of RECIPES) {
    if (!r.lines.some((l) => l.group === p.group)) continue;
    for (const l of r.lines) if (l.group !== p.group) score.set(l.group, (score.get(l.group) ?? 0) + 1);
  }
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => byGroup(g)).filter((x) => Boolean(x)).slice(0, limit);
}

// ../src/lib/data/festivals.ts
var FESTIVALS = [
  {
    id: "christmas-2026",
    name: "Christmas",
    icon: "🎄",
    start: "2026-12-25",
    kits: ["christmas", "cool-drinks-party", "party-snacks"],
    groups: ["plum-cake", "vanilla-ice-cream", "cola", "paper-plates", "paper-cups"],
    wish: "Merry Christmas! Cake, biryani and drinks delivered in minutes.",
    tint: "from-red-100 to-emerald-50",
    lead: 14
  },
  {
    id: "sankranti-2027",
    name: "Sankranti",
    icon: "🪁",
    start: "2027-01-14",
    end: "2027-01-16",
    kits: ["sankranti-festival", "pooja-essentials", "sudden-guests"],
    groups: ["rangoli-colours", "paper-kites", "jaggery", "desi-ghee", "marigold-garland-banti", "mango-leaves-toranam", "murukku"],
    wish: "Bhogi, Sankranti and Kanuma: muggulu colours, kites and pongali items, all in one place.",
    tint: "from-amber-100 to-orange-50"
  },
  {
    id: "shivaratri-2027",
    name: "Maha Shivaratri",
    icon: "🔱",
    start: "2027-03-06",
    kits: ["maha-shivaratri"],
    groups: ["toned-fresh-milk", "banana-robusta", "dates-kharjura", "deepam-oil", "cotton-wicks-vattulu"],
    wish: "Milk for abhishekam and fruits for your upavasam.",
    tint: "from-sky-100 to-indigo-50",
    lead: 10
  },
  {
    id: "ramzan-2027",
    name: "Ramzan",
    icon: "🌙",
    start: "2027-03-10",
    kits: ["ramzan-sheer-khurma", "mutton-biryani"],
    groups: ["dates-kharjura", "vermicelli-semiya", "cashew-nuts", "mutton-curry-cut", "full-cream-milk"],
    wish: "Eid Mubarak! Sheer khurma, dates and biryani essentials.",
    tint: "from-emerald-100 to-teal-50",
    lead: 30
  },
  {
    id: "holi-2027",
    name: "Holi",
    icon: "🌈",
    start: "2027-03-22",
    kits: ["holi"],
    groups: ["herbal-holi-colours", "sweet-lassi", "spicy-mixture"],
    wish: "Play safe with herbal colours, then cool down with lassi.",
    tint: "from-pink-100 to-yellow-50",
    lead: 10
  },
  {
    id: "ugadi-2027",
    name: "Ugadi",
    icon: "🌼",
    start: "2027-04-07",
    kits: ["ugadi-pachadi", "pooja-essentials", "pulihora"],
    groups: ["raw-mango", "jaggery", "tamarind", "mango-leaves-toranam", "marigold-garland-banti"],
    wish: "Happy new year! Six tastes for Ugadi pachadi and a toranam for the door.",
    tint: "from-lime-100 to-yellow-50"
  },
  {
    id: "rama-navami-2027",
    name: "Sri Rama Navami",
    icon: "🏹",
    start: "2027-04-15",
    kits: ["sri-rama-navami"],
    groups: ["jaggery", "black-pepper", "moong-dal", "betel-leaves-tamalapaku"],
    wish: "Panakam and vadapappu for Sri Rama Navami.",
    tint: "from-orange-100 to-amber-50",
    lead: 10
  },
  {
    id: "bakrid-2027",
    name: "Bakrid",
    icon: "🌙",
    start: "2027-05-17",
    kits: ["mutton-biryani", "mutton-curry", "ramzan-sheer-khurma"],
    groups: ["mutton-curry-cut", "basmati-rice", "biryani-masala", "dates-kharjura"],
    wish: "Eid al-Adha Mubarak! Mutton, biryani rice and masalas.",
    tint: "from-emerald-100 to-lime-50",
    lead: 10
  },
  {
    id: "varalakshmi-2027",
    name: "Varalakshmi Vratham",
    icon: "🪷",
    start: "2027-08-13",
    kits: ["varalakshmi-vratham", "pooja-essentials"],
    groups: ["varalakshmi-vratham-kit", "lotus-flower", "jasmine-flowers-malle-poolu", "betel-leaves-tamalapaku", "fresh-coconut"],
    wish: "Vratham kit, lotus and jasmine for Varalakshmi Ammavaru.",
    tint: "from-pink-100 to-amber-50",
    lead: 14
  },
  {
    id: "krishnashtami-2027",
    name: "Krishnashtami",
    icon: "🪈",
    start: "2027-08-24",
    kits: ["krishnashtami"],
    groups: ["salted-butter", "thick-curd", "poha-atukulu", "jaggery"],
    wish: "Butter, curd and atukulu for little Krishna.",
    tint: "from-sky-100 to-yellow-50",
    lead: 10
  },
  {
    id: "vinayaka-chavithi-2027",
    name: "Vinayaka Chavithi",
    icon: "🐘",
    start: "2027-09-04",
    kits: ["vinayaka-chavithi", "pooja-essentials"],
    groups: ["clay-ganesh-idol-eco", "rice-flour", "marigold-garland-banti", "mango-leaves-toranam", "fresh-coconut"],
    wish: "Book your eco clay Ganesha early, with everything for kudumulu.",
    tint: "from-orange-100 to-rose-50"
  },
  {
    id: "dasara-2027",
    name: "Dasara",
    icon: "🏵️",
    start: "2027-10-07",
    end: "2027-10-09",
    kits: ["dasara", "pooja-essentials", "sudden-guests"],
    groups: ["marigold-garland-banti", "lemon", "fresh-coconut", "kumkum", "pasupu-pooja-turmeric"],
    wish: "Durgashtami and Vijayadasami: flowers, lemons and coconuts for ayudha pooja.",
    tint: "from-yellow-100 to-red-50"
  },
  {
    id: "deepavali-2027",
    name: "Deepavali",
    icon: "🪔",
    start: "2027-10-29",
    kits: ["deepavali", "gulab-jamun", "sudden-guests"],
    groups: ["clay-diyas", "deepam-oil", "cotton-wicks-vattulu", "rangoli-colours", "gulab-jamun-mix"],
    wish: "Diyas, rangoli and sweets for a bright Deepavali.",
    tint: "from-amber-100 to-fuchsia-50"
  },
  {
    id: "karthika-2027",
    name: "Karthika Pournami",
    icon: "🪔",
    start: "2027-11-13",
    kits: ["karthika-deepam"],
    groups: ["clay-diyas", "cotton-wicks-vattulu", "deepam-oil", "banana-leaves"],
    wish: "Diyas and wicks for Karthika deepalu.",
    tint: "from-amber-100 to-sky-50",
    lead: 10
  },
  {
    id: "christmas-2027",
    name: "Christmas",
    icon: "🎄",
    start: "2027-12-25",
    kits: ["christmas", "cool-drinks-party", "party-snacks"],
    groups: ["plum-cake", "vanilla-ice-cream", "cola", "paper-plates"],
    wish: "Merry Christmas! Cake, biryani and drinks delivered in minutes.",
    tint: "from-red-100 to-emerald-50",
    lead: 14
  }
];
var DAY = 864e5;
var istDay = (ms) => Math.floor((ms + 5.5 * 36e5) / DAY);
var dayOf = (ymd) => Math.floor(Date.parse(`${ymd}T00:00:00Z`) / DAY);
function festivalStatus(f, now) {
  const today = istDay(now);
  const start = dayOf(f.start);
  const end = dayOf(f.end ?? f.start);
  if (today > end) return null;
  return { festival: f, daysLeft: Math.max(0, start - today), today: today >= start };
}
function upcomingFestivals(now) {
  return FESTIVALS.map((f) => festivalStatus(f, now)).filter((s) => !!s && s.daysLeft <= (s.festival.lead ?? 21)).sort((a, b) => a.daysLeft - b.daysLeft);
}
function festivalCalendar(now) {
  return FESTIVALS.map((f) => festivalStatus(f, now)).filter((s) => !!s);
}
function festivalDateLabel(f, lang = "en") {
  const fmt = (ymd) => (/* @__PURE__ */ new Date(`${ymd}T00:00:00Z`)).toLocaleDateString(lang === "te" ? "te-IN" : "en-IN", { day: "numeric", month: "short", weekday: "short", timeZone: "UTC" });
  return f.end ? `${fmt(f.start)} – ${fmt(f.end)}` : fmt(f.start);
}

// ../src/lib/data/mandi.ts
var MANDI_GROUPS = [
  "hybrid-tomato",
  "country-tomato-natu",
  "onion",
  "potato",
  "brinjal-vankaya",
  "farm-brinjal-gutti",
  "lady-finger-bhindi",
  "ridge-gourd-beerakaya",
  "green-chilli",
  "carrot-ooty",
  "capsicum",
  "cucumber",
  "drumstick",
  "raw-mango",
  "ginger",
  "garlic",
  "coriander-leaves",
  "spinach-palak"
];
function packKg(unit) {
  const m = unit.match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/i);
  if (!m) return null;
  return m[2].toLowerCase() === "kg" ? Number(m[1]) : Number(m[1]) / 1e3;
}
var perKg = (p) => {
  const kg = packKg(p.unit);
  return kg ? Math.round(p.price / kg) : null;
};
function istDate(now, offsetDays = 0) {
  return new Date(now + 5.5 * 36e5 + offsetDays * 864e5).toISOString().slice(0, 10);
}

// ../src/lib/sample-data.ts
var SAMPLE_DATA = false;

// ../src/lib/data/farms.ts
var SAMPLE_FARMS = [
  {
    brand: "Ramana Rao Farm",
    farmer: "Ramana Rao",
    village: "Katur",
    km: 6,
    icon: "👨‍🌾",
    grows: "Natu tomatoes, brinjal and ridge gourd on 3 acres, with cow-dung manure.",
    since: 2026,
    picked: "Picked at 5 AM"
  },
  {
    brand: "Satyavathi Greens",
    farmer: "Satyavathi",
    village: "Gandigunta",
    km: 4,
    icon: "👩‍🌾",
    grows: "Leafy greens: thotakura, menthi kura and palakura, grown without chemical sprays.",
    since: 2026,
    picked: "Cut at sunrise"
  },
  {
    brand: "Akunuru Banana Garden",
    farmer: "Srinivas",
    village: "Akunuru",
    km: 8,
    icon: "👨‍🌾",
    grows: "Karpura and cooking bananas from a family garden on the Krishna canal.",
    since: 2026,
    picked: "Ripened naturally, no carbide"
  },
  {
    brand: "Venkateswara Dairy",
    farmer: "Venkateswarlu",
    village: "Kalavapamula",
    km: 5,
    icon: "🐃",
    grows: "Twelve murrah buffaloes, milked twice a day. Curd is set in clay pots.",
    since: 2026,
    picked: "Milked at 5 AM"
  },
  {
    brand: "Nagamani Poultry",
    farmer: "Nagamani",
    village: "Vallurupalem",
    km: 9,
    icon: "👩‍🌾",
    grows: "Free-range natu kodi hens in a backyard farm.",
    since: 2026,
    picked: "Collected every morning"
  }
];
var FARMS = SAMPLE_DATA ? SAMPLE_FARMS : [];
var farmByBrand = (brand) => FARMS.find((f) => f.brand === brand);

// ../src/lib/complaints.ts
var COMPLAINT_TOPICS = [
  { id: "late", label: "Late or missing delivery", icon: "⏰" },
  { id: "items", label: "Item quality or wrong items", icon: "🥬" },
  { id: "payment", label: "Payment or refund", icon: "💳" },
  { id: "rider", label: "Rider behaviour", icon: "🛵" },
  { id: "shop", label: "A store or restaurant", icon: "🏪" },
  { id: "app", label: "App or website problem", icon: "📱" },
  { id: "other", label: "Something else", icon: "💬" }
];
var COMPLAINT_STATUS_LABEL = { open: "Waiting for our reply", answered: "We replied", closed: "Closed" };
var COMPLAINT_TEXT_MAX = 1e3;
var COMPLAINT_PHOTOS = 3;
var REOPEN_DAYS = 30;
var topicOf = (id) => COMPLAINT_TOPICS.find((t) => t.id === id) ?? COMPLAINT_TOPICS[COMPLAINT_TOPICS.length - 1];
var canWrite = (c, now) => c.status !== "closed" || now - c.updatedAt < REOPEN_DAYS * 864e5;

// ../src/lib/nutrition.ts
var PER_LABEL = { "100g": "per 100 g", "100ml": "per 100 ml", pack: "per pack", serving: "per serving", piece: "per piece" };
var NUTRIENTS = [
  { key: "kcal", label: "Energy", unit: "kcal", max: 5e3 },
  { key: "protein", label: "Protein", unit: "g", max: 1e3 },
  { key: "carbs", label: "Carbohydrate", unit: "g", max: 1e3 },
  { key: "sugar", label: "Total sugars", unit: "g", max: 1e3 },
  { key: "addedSugar", label: "Added sugars", unit: "g", max: 1e3 },
  { key: "fibre", label: "Fibre", unit: "g", max: 1e3 },
  { key: "fat", label: "Total fat", unit: "g", max: 1e3 },
  { key: "sodium", label: "Sodium", unit: "mg", max: 5e4 }
];
var NEEDS = [
  { id: "low-sugar", label: "Low sugar", icon: "🍬" },
  { id: "low-salt", label: "Low salt", icon: "🧂" },
  { id: "veg", label: "Vegetarian", icon: "🟢" },
  { id: "jain", label: "Jain", icon: "🙏" },
  { id: "no-peanuts", label: "No peanuts", icon: "🥜" }
];
var LOW_SUGAR_G = { "100g": 5, "100ml": 2.5 };
var LOW_SODIUM_MG = 120;
function packSize2(unit) {
  const out = {};
  const u = unit.toLowerCase().replace(/,/g, "");
  const size = u.match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|kgs|g|gm|gms|grams?|ml|l|ltr|litres?|liters?)\b/);
  if (size) {
    const n = Number(size[1] ?? 1) * Number(size[2]);
    if (size[3].startsWith("k")) out.g = n * 1e3;
    else if (size[3].startsWith("g")) out.g = n;
    else if (size[3] === "ml") out.ml = n;
    else out.ml = n * 1e3;
  }
  const pieces = u.match(/(\d+)\s*(pcs?|pieces?|eggs?|nos?|slices?)\b/);
  if (pieces) out.pieces = Number(pieces[1]);
  return out;
}
function inPack(item, key) {
  const n = item.nutrition;
  const v = n?.[key];
  if (!n || v === void 0) return null;
  if (n.per === "pack") return v;
  const size = packSize2(item.unit);
  const times = n.per === "100g" ? size.g && size.g / 100 : n.per === "100ml" ? size.ml && size.ml / 100 : n.per === "piece" ? size.pieces : void 0;
  return times ? v * times : null;
}
function per100(item, key) {
  const n = item.nutrition;
  const v = n?.[key];
  if (!n || v === void 0) return null;
  if (n.per === "100g" || n.per === "100ml") return { value: v, of: n.per };
  const all = inPack(item, key);
  const size = packSize2(item.unit);
  if (all === null) return null;
  if (size.g) return { value: all / size.g * 100, of: "100g" };
  return size.ml ? { value: all / size.ml * 100, of: "100ml" } : null;
}
function proteinPer10(item) {
  const g = inPack(item, "protein");
  return g === null || item.price <= 0 ? null : g / item.price * 10;
}
function isVeg(item) {
  const d = item.food?.diet;
  return d ? d === "veg" || d === "vegan" : item.veg;
}
var from = (ok) => ok ? "yes" : "no";
function fits(need, item) {
  if (need === "veg") {
    const veg = isVeg(item);
    return veg === void 0 ? "unknown" : from(veg);
  }
  if (need === "jain") {
    if (isVeg(item) === false || item.food?.jain === false) return "no";
    return item.food?.jain ? "yes" : "unknown";
  }
  if (need === "no-peanuts") {
    const p = item.food?.peanuts;
    return p ? from(p === "none") : "unknown";
  }
  const x = per100(item, need === "low-sugar" ? "sugar" : "sodium");
  if (!x) return "unknown";
  return from(x.value <= (need === "low-sugar" ? LOW_SUGAR_G[x.of] : LOW_SODIUM_MG));
}
function fitsAll(needs, item) {
  const no = needs.filter((n) => fits(n, item) === "no");
  const unknown = needs.filter((n) => fits(n, item) === "unknown");
  return { fit: no.length ? "no" : unknown.length ? "unknown" : "yes", no, unknown };
}
var hasFacts = (item) => !!item.nutrition && NUTRIENTS.some((n) => item.nutrition[n.key] !== void 0) || !!item.food && Object.keys(item.food).length > 0;
var NOT_MEDICAL = "This is not medical advice. For diabetes, allergies or any illness, read the packet and ask your doctor.";

// ../src/lib/filters.ts
var NO_FILTERS = { sort: "relevance", brands: [], price: "", off: 0, rating: 0, inStock: false, needs: [] };
var FILTER_SORTS = [
  { id: "relevance", label: "Relevance" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "discount", label: "Discount" },
  { id: "protein", label: "Protein per ₹10" }
  // only where some item's protein is known
];
var BANDS = [
  { id: "0-50", label: "Up to ₹50", from: 0, to: 50 },
  { id: "50-100", label: "₹51 to ₹100", from: 51, to: 100 },
  { id: "100-200", label: "₹101 to ₹200", from: 101, to: 200 },
  { id: "200-500", label: "₹201 to ₹500", from: 201, to: 500 },
  { id: "500-", label: "Above ₹500", from: 501, to: Infinity }
];
var OFFS = [10, 20, 30, 50];
var RATINGS = [4, 4.5];
var offOf = (p) => p.mrp > p.price ? Math.round((p.mrp - p.price) / p.mrp * 100) : 0;
var starsOf = (p) => p.ratingCount > 0 ? p.rating : 0;
var inBand = (p, id) => {
  const b = BANDS.find((x) => x.id === id);
  return !b || p.price >= b.from && p.price <= b.to;
};
function filterChoices(list, inStock) {
  const useful = (n) => n > 0 && n < list.length;
  const count = (keep) => list.filter(keep).length;
  const brands = /* @__PURE__ */ new Map();
  for (const p of list) if (p.brand) brands.set(p.brand, (brands.get(p.brand) ?? 0) + 1);
  return {
    brands: brands.size > 1 ? [...brands].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)) : [],
    prices: BANDS.map((b) => ({ id: b.id, label: b.label, n: count((p) => inBand(p, b.id)) })).filter((b) => useful(b.n)),
    offs: OFFS.map((off) => ({ off, n: count((p) => offOf(p) >= off) })).filter((x) => useful(x.n)),
    ratings: RATINGS.map((stars) => ({ stars, n: count((p) => starsOf(p) >= stars) })).filter((x) => useful(x.n)),
    stock: useful(count((p) => inStock(p.id))),
    protein: list.some((p) => proteinPer10(p))
  };
}
var filtersOn = (f) => f.brands.length + (f.price ? 1 : 0) + (f.off ? 1 : 0) + (f.rating ? 1 : 0) + (f.inStock ? 1 : 0) + (f.needs.length ? 1 : 0);
function applyFilters(list, f, inStock) {
  const out = list.filter(
    (p) => (!f.brands.length || f.brands.includes(p.brand)) && (!f.price || inBand(p, f.price)) && (!f.off || offOf(p) >= f.off) && (!f.rating || starsOf(p) >= f.rating) && (!f.inStock || inStock(p.id)) && (!f.needs.length || fitsAll(f.needs, p).fit === "yes")
  );
  if (f.sort === "price-asc") out.sort((a, b) => a.price - b.price);
  if (f.sort === "price-desc") out.sort((a, b) => b.price - a.price);
  if (f.sort === "discount") out.sort((a, b) => offOf(b) - offOf(a));
  if (f.sort === "protein") out.sort((a, b) => (proteinPer10(b) ?? -1) - (proteinPer10(a) ?? -1));
  return out;
}

// ../src/lib/healthy.ts
var HEALTHY = [
  { id: "less-oil", name: "Less oil", icon: "💧" },
  { id: "less-salt", name: "Less salt", icon: "🧂" },
  { id: "no-sugar", name: "No sugar", icon: "🚫" },
  { id: "extra-protein", name: "Extra protein", icon: "💪", food: true }
  // more food: it has a price and a veg mark
];
var healthyOf = (o) => HEALTHY.find((h) => h.name.toLowerCase() === o.name.trim().toLowerCase());
function splitAddons(addons) {
  const all = addons ?? [];
  return {
    healthy: HEALTHY.flatMap((h) => all.find((a) => healthyOf(a) === h) ?? []),
    extras: all.filter((a) => !healthyOf(a))
  };
}
var nutritionLine = (n, t = (en, vars) => en.replace("{n}", String(vars?.n))) => n ? [n.kcal !== void 0 && t("{n} kcal", { n: n.kcal }), n.protein !== void 0 && t("{n} g protein", { n: n.protein })].filter(Boolean).join(" · ") : "";
var NOT_MEDICAL_DISH = "This is not medical advice. For diabetes, allergies or any illness, ask your doctor.";

// ../src/lib/shops.ts
var MAX_ADDONS = 16;
var PER_SHOP = 1e6;
var MAX_ITEM_ID = 999999999;
var CHOICE = 1e9;
var MAX_LINE_ID = CHOICE * (99 + 100 * (2 ** MAX_ADDONS - 1)) + MAX_ITEM_ID;
var baseId = (id) => id % CHOICE;
var lineId = (item, size, addons) => baseId(item) + CHOICE * ((size ?? 0) + 100 * addons.reduce((n, a) => n + 2 ** (a - 1), 0));
function choiceOf(id) {
  const code = Math.floor(id / CHOICE);
  const mask = Math.floor(code / 100);
  return { size: code % 100, addons: Array.from({ length: MAX_ADDONS }, (_, i) => i + 1).filter((a) => Math.floor(mask / 2 ** (a - 1)) % 2) };
}
var isShopItem = (id) => baseId(id) >= PER_SHOP;
var shopIdOf = (id) => isShopItem(id) ? `ST${String(Math.floor(baseId(id) / PER_SHOP)).padStart(2, "0")}` : null;
var hasOptions = (p) => !!(p.sizes?.length || p.addons?.length);
function usualSize(p) {
  const sizes = p.sizes ?? [];
  const on = sizes.filter((s) => !s.off);
  return [...on.length ? on : sizes].sort((a, b) => a.price - b.price)[0];
}
function factsWith(p, size, addons) {
  let nutrition = (p.sizes?.length ? size?.nutrition : p.nutrition) ?? null;
  const more = addons.filter((a) => healthyOf(a)?.food ?? !healthyOf(a));
  if (addons.length > more.length) nutrition = null;
  for (const a of more) {
    const n = a.nutrition;
    if (!nutrition || !n || n.per !== nutrition.per) {
      nutrition = null;
      break;
    }
    const sum = { per: n.per };
    for (const { key } of NUTRIENTS) {
      const [x, y] = [nutrition[key], n[key]];
      if (x !== void 0 && y !== void 0) sum[key] = Math.round((x + y) * 100) / 100;
    }
    nutrition = sum;
  }
  let food = p.food ?? null;
  let veg = p.veg;
  if (more.length) {
    if (veg) veg = more.some((a) => a.veg === false) ? false : more.every((a) => a.veg) ? true : void 0;
    if (food) food = { ...food.diet && (food.diet === "nonveg" || more.every((a) => a.veg)) ? { diet: food.diet === "vegan" ? "veg" : food.diet } : {}, ...food.jain === false ? { jain: false } : {}, ...food.peanuts && food.peanuts !== "none" ? { peanuts: food.peanuts } : {} };
  }
  return { nutrition, food, veg };
}
function pickedItem(p, id) {
  const { size: sizeNo, addons: nos } = choiceOf(id);
  if (!hasOptions(p)) return sizeNo || nos.length ? void 0 : p;
  const size = sizeNo ? p.sizes?.find((s) => s.id === sizeNo) : usualSize(p);
  const addons = nos.map((n) => p.addons?.find((a) => a.id === n));
  if (sizeNo && !size || addons.some((a) => !a)) return void 0;
  const extras = addons;
  const more = extras.reduce((n, a) => n + a.price, 0);
  const facts = factsWith(p, size, extras);
  return {
    ...p,
    ..."nutrition" in p || facts.nutrition ? { nutrition: facts.nutrition } : {},
    ...p.food ? { food: facts.food } : {},
    ...p.veg !== void 0 ? { veg: facts.veg } : {},
    id,
    price: (size?.price ?? p.price) + more,
    mrp: (size?.price ?? p.mrp) + more,
    unit: [size?.name ?? p.unit, ...extras.map((a) => a.name)].join(" + "),
    ...size ? { size: size.name } : {},
    ...extras.length ? { extras: extras.map((a) => a.name) } : {},
    ...size?.off || extras.some((a) => a.off) ? { optionOff: true } : {}
  };
}

// ../src/lib/pricing.ts
var DELIVERY_FEE = 25;
var FREE_DELIVERY_ABOVE = 199;

// ../src/lib/together.ts
var MAX_HOMES = 5;
var MIN_ITEMS = 50;
var OPEN_MINUTES = [30, 60, 120];
var sharedDelivery = (homes) => Math.ceil(DELIVERY_FEE / Math.max(1, homes));
var waitsForNeighbours = (o, now) => !!o.together && !o.cancelledAt && o.together.homes === void 0 && now < o.together.closesAt;
var sharesDelivery = (o) => (o.together?.homes ?? 1) > 1;
var clockIST = (at) => new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).toUpperCase();

// ../src/lib/delivery-slot.ts
var WINDOWS = [
  { label: "7 – 9 AM", from: 7 },
  { label: "9 – 11 AM", from: 9 },
  { label: "12 – 2 PM", from: 12 },
  { label: "5 – 7 PM", from: 17 },
  { label: "7 – 9 PM", from: 19 }
];
var DAY_MS = 864e5;
var inIndia = (at) => new Date(at + 5.5 * 36e5);
var slotDate = (now, daysLater = 0) => inIndia(now + daysLater * DAY_MS).toISOString().slice(0, 10);
function openWindows(date, now) {
  if (date === slotDate(now, 1)) return WINDOWS.map((w) => w.label);
  if (date !== slotDate(now)) return [];
  const hour = inIndia(now).getUTCHours();
  return WINDOWS.filter((w) => w.from > hour).map((w) => w.label);
}
function orderSlotLabel(s, now, t = (x) => x) {
  const day = s.date === slotDate(now) ? t("Today") : s.date === slotDate(now, 1) ? t("Tomorrow") : (/* @__PURE__ */ new Date(`${s.date}T00:00:00Z`)).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  return `${day}, ${s.window}`;
}

// ../src/lib/repeats.ts
var HOUR = 36e5;
var IST = 5.5 * HOUR;
var addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 24 * HOUR).toISOString().slice(0, 10);
var weekday = (date) => (/* @__PURE__ */ new Date(`${date}T00:00:00Z`)).getUTCDay();
var WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
function weekdaysText(days, t) {
  if (days.length === 7) return t("Every day");
  const off = EVERY_DAY.filter((d) => !days.includes(d));
  if (off.length <= 2) return t("Every day except {days}", { days: off.map((d) => t(WEEKDAYS[d])).join(", ") });
  return days.map((d) => t(WEEKDAYS[d])).join(", ");
}
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function dayText(date, now, t) {
  if (date === slotDate(now)) return t("Today");
  if (date === slotDate(now, 1)) return t("Tomorrow");
  return `${t(WEEKDAYS[weekday(date)])}, ${Number(date.slice(8))} ${t(MONTHS[Number(date.slice(5, 7)) - 1])}`;
}
var DAY_STATES = {
  planned: { icon: "✓", label: "Coming" },
  ordered: { icon: "📦", label: "Order made" },
  delivered: { icon: "✅", label: "Delivered" },
  skipped: { icon: "–", label: "Skipped" },
  missed: { icon: "✕", label: "No delivery" },
  cancelled: { icon: "✕", label: "Cancelled" },
  paused: { icon: "⏸", label: "Paused" },
  off: { icon: "✕", label: "Store is off" }
};

// ../src/lib/recipes.ts
var productForGroup = (group, list = allProducts()) => {
  const p = list.find((x) => x.group === group);
  return p ? variantsOf(p, list)[0] : void 0;
};
function kitGaps(kit, list = allProducts()) {
  const needed = kit.lines.filter((l) => !l.optional);
  const missing = needed.filter((l) => !productForGroup(l.group, list)).map((l) => readyList().find((p) => p.group === l.group)?.name ?? l.group);
  return { missing, enough: missing.length * 2 <= needed.length };
}

// ../src/lib/diet-plan.ts
function groceryList(dishes, list = allProducts()) {
  const map = /* @__PURE__ */ new Map();
  for (const { kit, people } of dishes) {
    const scale = people / kit.serves;
    for (const line of kit.lines) {
      const e = map.get(line.group) ?? { scaled: 0, fixed: 0, optional: true, meals: 0 };
      if (line.fixed) e.fixed = Math.max(e.fixed, line.qty);
      else e.scaled += line.qty * scale;
      e.optional &&= !!line.optional;
      e.meals++;
      map.set(line.group, e);
    }
  }
  const out = [];
  for (const [group, e] of map) {
    const product = productForGroup(group, list);
    if (!product) continue;
    const qty = Math.max(1, Math.ceil(e.scaled - 0.01) + e.fixed);
    out.push({ product, qty: Math.min(qty, 20), optional: e.optional, meals: e.meals });
  }
  return out.sort((a, b) => a.product.category.localeCompare(b.product.category) || b.meals - a.meals);
}
var NEVER_JAIN = /* @__PURE__ */ new Set(["onion", "garlic", "ginger", "ginger-garlic-paste", "potato", "carrot-ooty", "beetroot", "radish"]);
var PEANUT = /* @__PURE__ */ new Set(["groundnuts"]);
function kitFit(kit, needs, list = allProducts()) {
  const no = [];
  const unknown = [];
  let bad = needs.includes("veg") && !kit.veg;
  if (needs.length) {
    for (const line of kit.lines) {
      const never = needs.includes("jain") && NEVER_JAIN.has(line.group) || needs.includes("no-peanuts") && PEANUT.has(line.group);
      const p = productForGroup(line.group, list);
      if (never) bad = true;
      if (!p) continue;
      if (never) no.push(p);
      else if (!line.optional) {
        const { fit } = fitsAll(needs, p);
        if (fit === "no") no.push(p);
        if (fit === "unknown") unknown.push(p);
      }
    }
  }
  return { fit: bad || no.length ? "no" : unknown.length ? "unknown" : "yes", no, unknown };
}
var GOALS = [
  { id: "everyday", label: "Everyday home food", icon: "🍛", hint: "Tiffin, pappu and a curry each day" },
  { id: "protein", label: "More protein", icon: "💪", hint: "More dal, eggs, chicken, fish and paneer" },
  { id: "light", label: "Lighter meals", icon: "🥗", hint: "More dal, greens and vegetables, no biryani" }
];
var PLAN_MEALS = ["Breakfast", "Lunch", "Dinner"];
var slugs = (...s) => s.flatMap((x) => kitBySlug(x) ?? []);
var inCollection = (...c) => KITS.filter((k) => c.includes(k.collection));
function choices(goal, meal) {
  const rest = meal === "Breakfast" ? inCollection("tiffin") : goal === "light" ? inCollection("dal", "curries") : inCollection("dal", "curries", "biryani");
  if (goal === "protein") {
    if (meal === "Breakfast") return { first: slugs("pesarattu", "bread-omelette", "idli-dosa"), rest };
    if (meal === "Lunch") return { first: slugs("palakura-pappu", "egg-curry", "sambar", "tomato-pappu", "fish-pulusu"), rest };
    return { first: slugs("andhra-chicken-curry", "paneer-butter-masala", "egg-curry", "fish-pulusu", "gongura-chicken", "mamidikaya-pappu"), rest };
  }
  if (goal === "light") {
    if (meal === "Breakfast") return { first: slugs("pesarattu", "idli-dosa", "upma", "poha"), rest };
    if (meal === "Lunch") return { first: slugs("palakura-pappu", "tomato-rasam", "tomato-pappu", "majjiga-pulusu", "sambar"), rest };
    return { first: slugs("bendakaya-fry", "sambar", "gutti-vankaya", "palakura-pappu", "egg-curry"), rest };
  }
  if (meal === "Breakfast") return { first: rest, rest };
  if (meal === "Lunch") return { first: inCollection("dal"), rest };
  return { first: inCollection("curries"), rest };
}
function dishesFor(goal, meal, needs, list = allProducts()) {
  const { first, rest } = choices(goal, meal);
  return [.../* @__PURE__ */ new Set([...first, ...rest])].filter((k) => kitGaps(k, list).enough && kitFit(k, needs, list).fit !== "no");
}
var STAPLES = {
  rice: ["sona-masoori-rice", "basmati-rice", "brown-rice"],
  millet: ["foxtail-millet-korralu", "little-millet-samalu"]
};
var GRAMS_A_MEAL = 75;
function staplePacks(staple, grams, needs, list) {
  const packs = list.flatMap((product) => {
    const g = STAPLES[staple].includes(product.group) ? packSize2(product.unit).g : void 0;
    if (!g || needs.some((n) => fits(n, product) === "no")) return [];
    const qty = Math.min(20, Math.ceil(grams / g));
    return [{ product, qty, optional: false, meals: 14 }];
  });
  return packs.sort((a, b) => a.product.price * a.qty - b.product.price * b.qty)[0] ?? null;
}
var DAYS_A_WEEK = 7;
var cost = (items) => items.reduce((n, i) => i.optional ? n : n + i.product.price * i.qty, 0);
function makeWeek({ goal, budget, people, needs, staple, turn = 0 }, list = allProducts()) {
  const pools = PLAN_MEALS.map((m) => dishesFor(goal, m, needs, list));
  if (pools.some((p) => !p.length)) return null;
  const rice = staplePacks(staple, GRAMS_A_MEAL * people * DAYS_A_WEEK * 2, needs, list);
  const price2 = new Map(pools.flat().map((k) => [k.slug, cost(groceryList([{ kit: k, people }], list))]));
  const liked = PLAN_MEALS.map((m, i) => {
    const first = new Set(choices(goal, m).first);
    const fine = pools[i].filter((k) => first.has(k));
    return fine.length ? fine : pools[i];
  });
  const days = Array.from({ length: DAYS_A_WEEK }, (_, d) => PLAN_MEALS.map((_2, i) => liked[i][(d + turn * 2 + i) % liked[i].length]));
  const total = () => {
    const items = groceryList(days.flat().map((kit) => ({ kit, people })), list);
    const same = rice && items.find((x) => x.product.id === rice.product.id);
    if (same && rice) Object.assign(same, { qty: Math.min(20, (same.optional ? 0 : same.qty) + rice.qty), optional: false });
    else if (rice) items.unshift(rice);
    return { items, sum: cost(items) };
  };
  let now = total();
  let best2 = { days: days.map((d) => [...d]), ...now };
  const tries = [false, true].flatMap((veg) => Array.from({ length: DAYS_A_WEEK }, (_, i) => ({ veg, n: DAYS_A_WEEK - i })));
  for (const { veg, n } of tries) {
    if (best2.sum <= budget) break;
    const from2 = pools.map((pool) => veg && pool.some((k) => k.veg) ? pool.filter((k) => k.veg) : pool);
    const cheap = from2.map((pool) => [...pool].sort((a, b) => price2.get(a.slug) - price2.get(b.slug)).slice(0, n));
    days.forEach((day, d) => PLAN_MEALS.forEach((_, i) => day[i] = cheap[i][(d + i + turn) % cheap[i].length]));
    now = total();
    if (now.sum < best2.sum) best2 = { days: days.map((d) => [...d]), ...now };
  }
  days.splice(0, days.length, ...best2.days.map((d) => [...d]));
  now = best2;
  for (const most of [2, 3, DAYS_A_WEEK]) {
    for (let sweep = 0; sweep < 2 && now.sum > budget; sweep++) {
      const before = now.sum;
      for (let slot = 0; slot < DAYS_A_WEEK * PLAN_MEALS.length && now.sum > budget; slot++) {
        const [d, i] = [slot % DAYS_A_WEEK, Math.floor(slot / DAYS_A_WEEK)];
        let pick = days[d][i];
        for (const k of pools[i]) {
          if (k === pick || days.flat().filter((x) => x === k).length >= most) continue;
          const was = days[d][i];
          days[d][i] = k;
          const next = total();
          if (next.sum < now.sum) [now, pick] = [next, k];
          days[d][i] = was;
        }
        days[d][i] = pick;
      }
      if (now.sum < best2.sum) best2 = { days: days.map((d) => [...d]), ...now };
      if (now.sum === before) break;
    }
    if (now.sum <= budget) break;
  }
  if (best2.sum <= budget) {
    const week = best2.days.map((d) => [...d]);
    days.splice(0, days.length, ...week);
    const used = (k) => days.flat().filter((x) => x === k).length;
    for (let d = 0; d < DAYS_A_WEEK; d++) {
      for (let i = 0; i < PLAN_MEALS.length; i++) {
        const was = days[d][i];
        const n = used(was);
        if (n < 2) continue;
        const twice = days[d].filter((k) => k === was).length > 1;
        const others = pools[i].filter((k) => !days[d].includes(k) && (twice || used(k) < n - 1)).sort((a, b) => used(a) - used(b) || price2.get(a.slug) - price2.get(b.slug));
        for (const k of others) {
          days[d][i] = k;
          const next = total();
          if (next.sum <= budget) {
            best2 = { days: days.map((x) => [...x]), ...next };
            break;
          }
          days[d][i] = was;
        }
      }
    }
  }
  return { days: best2.days.map((d) => ({ Breakfast: d[0], Lunch: d[1], Dinner: d[2] })), items: best2.items, total: best2.sum, within: best2.sum <= budget };
}
var PLATE_KINDS = [
  { id: "parent", label: "Parent", icon: "👵", goal: "light", needs: ["low-sugar"] },
  { id: "child", label: "Child", icon: "🧒", goal: "everyday", needs: [] },
  { id: "gym", label: "Gym-goer", icon: "🏋️", goal: "protein", needs: [] },
  { id: "adult", label: "Adult", icon: "🧑", goal: "everyday", needs: [] }
];
var MAX_PLATES = 8;
var MAX_DISHES = 6;
var plateKind = (id) => PLATE_KINDS.find((k) => k.id === id) ?? PLATE_KINDS[3];
var newPlate = (kind, id) => ({ id, kind, name: "", needs: [...plateKind(kind).needs], dishes: [] });
function plateChoices(plate, list = allProducts()) {
  const { goal } = plateKind(plate.kind);
  const packs = plate.kind === "gym" ? inCollection("gym").filter((k) => kitGaps(k, list).enough && kitFit(k, plate.needs, list).fit !== "no") : [];
  return [.../* @__PURE__ */ new Set([...PLAN_MEALS.flatMap((m) => dishesFor(goal, m, plate.needs, list)), ...packs])];
}
function suggestDishes(plate, turn = 0, list = allProducts()) {
  const { goal } = plateKind(plate.kind);
  const out = [];
  for (const m of PLAN_MEALS) {
    const all = dishesFor(goal, m, plate.needs, list).filter((k) => !out.includes(k.slug));
    if (all.length) out.push(all[turn % all.length].slug);
  }
  return out;
}
var platesList = (plates, list = allProducts()) => groceryList(plates.flatMap((p) => p.dishes.flatMap((s) => kitBySlug(s) ?? []).map((kit) => ({ kit, people: 1 }))), list);

// ../src/lib/swaps.ts
var RULES = [
  { from: ["sona-masoori-rice", "basmati-rice"], to: ["foxtail-millet-korralu", "little-millet-samalu", "brown-rice"], note: "Millets are cooked like rice. Try them for one meal a day.", show: ["fibre", "protein"] },
  { from: ["sugar"], to: ["jaggery"], note: "Jaggery is still sugar. With diabetes, count it like sugar and ask your doctor.", show: ["sugar"], never: ["low-sugar"] },
  { from: ["cola", "lemon-soda", "orange-fizz", "energy-drink", "mango-drink"], to: ["masala-buttermilk", "tender-coconut-water", "soda-water"], note: "A cool drink with less sugar.", show: ["sugar"] },
  { from: ["classic-salted-chips", "masala-chips", "aloo-bhujia", "spicy-mixture"], to: ["roasted-chana-putnalu"], note: "A crunchy snack that isn't fried.", show: ["fat", "sodium", "protein"] },
  { from: ["full-cream-milk"], to: ["toned-fresh-milk"], note: "Toned milk has less fat.", show: ["fat"] },
  { from: ["bombay-rava-sooji", "vermicelli-semiya"], to: ["rolled-oats", "ragi-flour"], note: "Oats upma or ragi java for breakfast.", show: ["fibre", "protein"] }
];
var LESS = { "A cool drink with less sugar.": "sugar", "Toned milk has less fat.": "fat" };
function swapsFor(p, needs = [], list = allProducts()) {
  const rule = RULES.find((r) => r.from.includes(p.group));
  if (!rule || rule.never?.some((n) => needs.includes(n))) return [];
  return rule.to.flatMap((group) => {
    const to = productForGroup(group, list);
    if (!to) return [];
    if (needs.some((n) => fits(n, to) === "no" || fits(n, to) === "unknown" && (n === "no-peanuts" || n === "low-sugar"))) return [];
    const facts = rule.show.flatMap((key) => {
      const [a, b] = [per100(p, key), per100(to, key)];
      return a && b && a.of === b.of ? [{ key, from: a.value, to: b.value, of: a.of }] : [];
    });
    const less = LESS[rule.note];
    const known = facts.find((f) => f.key === less);
    if (less && (!known || known.to >= known.from)) return [];
    return [{ from: p, to, note: rule.note, facts }];
  });
}

// ../src/lib/is-food.ts
var NOT_FOOD = /* @__PURE__ */ new Set(["pooja", "personal-care", "cleaning", "stationery"]);
var NOT_FOOD_SUBS = /* @__PURE__ */ new Set(["Diapers & Wipes"]);
var isFood = (p) => !NOT_FOOD.has(p.category) && !NOT_FOOD_SUBS.has(p.subcategory);

// ../src/lib/ration.ts
function packAmount(unit) {
  const w = unit.match(/(?:(\d+)\s*[x×*]\s*)?(\d+(?:\.\d+)?)\s*(kgs?|g|gms?|grams?|l|ltrs?|litres?|liters?|ml)\b/i);
  if (w) return { of: "w", n: Number(w[1] ?? 1) * Number(w[2]) * (/^(k|l)/i.test(w[3]) ? 1e3 : 1) };
  const c = unit.match(/^\s*(\d+)\s*([a-z]+)/i);
  return c ? { of: "pc", n: Number(c[1]) * (/^dozen/i.test(c[2]) ? 12 : 1) } : null;
}
var STAPLES2 = [
  { key: "rice", name: "Rice", icon: "🍚", month: 5e3, level: 1, is: /\brice\b|biyyam|బియ్యం/i, not: /basmati|biryani|flour|bran|\boil\b|puffed|flattened|idli|dosa|brown|బాస్మతి|పిండి|noodle|papad/i },
  { key: "toor-dal", name: "Toor Dal", icon: "🫘", month: 500, level: 1, is: /\btoor\b|\btur dal|arhar|kandi ?pappu|కంది ?పప్పు/i, not: /powder|podi|పొడి/i },
  { key: "oil", name: "Cooking Oil", icon: "🛢️", month: 750, level: 1, is: /(sunflower|groundnut|peanut|palm|rice ?bran|cooking|refined|soya\w*|vegetable)\b.*\boil\b|నూనె/i, not: /deepam|lamp|hair|massage|baby|దీప|కొబ్బరి|ఆముదం/i },
  { key: "salt", name: "Salt", icon: "🧂", month: 250, level: 1, is: /\bsalt\b|ఉప్పు/i, not: /salted|chips|butter|bath|black salt|biscuit/i },
  { key: "sugar", name: "Sugar", icon: "🍚", month: 500, level: 1, is: /\bsugar\b|panchadara|పంచదార|చక్కెర/i, not: /free|no sugar|less|biscuit|candy|cane juice/i },
  { key: "tamarind", name: "Tamarind", icon: "🟤", month: 100, level: 1, is: /tamarind|chintapandu|చింతపండు/i, not: /paste|sauce|candy/i },
  { key: "chilli", name: "Red Chilli Powder", icon: "🔴", month: 75, level: 1, is: /chill?i powder|\bkaram\b|(^|\s)కారం/i, not: /podi|idli/i },
  { key: "turmeric", name: "Turmeric Powder", icon: "🟡", month: 25, level: 1, is: /turmeric|\bhaldi\b|pasupu|పసుపు/i, not: /pooja|soap|cream|milk/i },
  { key: "tea", name: "Tea Powder", icon: "🍵", month: 125, level: 1, is: /\btea (powder|dust)\b|\btea$|టీ ?పొడి|టీ పౌడర్/i, not: /green|iced|ice|lemon/i },
  { key: "atta", name: "Wheat Atta", icon: "🌾", month: 1250, level: 2, is: /\batta\b|wheat flour|గోధుమ ?పిండి/i, not: /noodle|biscuit|bread|ragi|multi/i },
  { key: "urad-dal", name: "Urad Dal", icon: "🫘", month: 250, level: 2, is: /\burad\b|mina ?pappu|minapa|మినప/i, not: /papad|appadal|flour|vada/i },
  { key: "moong-dal", name: "Moong Dal", icon: "🫘", month: 125, level: 2, is: /moong dal|pesara ?pappu|పెసర ?పప్పు/i, not: /namkeen|fried|snack/i },
  { key: "chana-dal", name: "Chana Dal", icon: "🫘", month: 125, level: 2, is: /chana dal|senaga ?pappu|శనగ ?పప్పు/i, not: /namkeen|fried|snack|roasted/i },
  { key: "mustard", name: "Mustard Seeds", icon: "⚫", month: 25, level: 2, is: /mustard seed|\bavalu\b|ఆవాలు/i },
  { key: "cumin", name: "Cumin Seeds (Jeera)", icon: "🌰", month: 25, level: 2, is: /cumin|\bjeera\b|jeelakarra|జీలకర్ర/i, not: /soda|rice|biscuit|drink|water/i },
  { key: "coriander-powder", name: "Coriander Powder", icon: "🫙", month: 50, level: 2, is: /(coriander|dhaniy?a) powder|ధనియాల పొడి/i },
  { key: "detergent", name: "Detergent Powder", icon: "🫧", month: 250, level: 2, is: /detergent|washing powder|బట్టల/i, not: /\bbar\b|dish/i },
  { key: "soap", name: "Bath Soap", icon: "🧼", month: 100, level: 2, is: /\bsoap\b|సబ్బు/i, not: /dish|detergent|hand ?wash|washing|laundry|baby|బట్టల/i, piece: 100 },
  { key: "toothpaste", name: "Toothpaste", icon: "🪥", month: 40, level: 2, is: /tooth ?paste|టూత్ ?పేస్ట్/i },
  { key: "dishwash", name: "Dishwash", icon: "🧽", month: 125, level: 2, is: /dish ?wash|గిన్నెలు/i },
  { key: "rava", name: "Bombay Rava (Sooji)", icon: "🌾", month: 200, level: 2, is: /\brava\b|\bsooji\b|\bsuji\b|రవ్వ/i, not: /idli|dosa|mix/i },
  { key: "groundnuts", name: "Groundnuts", icon: "🥜", month: 125, level: 2, is: /ground ?nuts?\b|peanuts?\b|palli|వేరుశనగ|పల్లీ/i, not: /oil|butter|chikki|salted|masala|fried/i },
  { key: "poha", name: "Poha (Atukulu)", icon: "🍚", month: 125, level: 3, is: /\bpoha\b|atukulu|అటుకులు/i, not: /mix|chivda/i },
  { key: "jaggery", name: "Jaggery", icon: "🟫", month: 125, level: 3, is: /jaggery|\bbellam\b|బెల్లం/i, not: /chikki|powder drink/i },
  { key: "besan", name: "Besan", icon: "🌾", month: 125, level: 3, is: /\bbesan\b|gram flour|శనగ ?పిండి/i },
  { key: "ghee", name: "Desi Ghee", icon: "🧈", month: 125, level: 3, is: /\bghee\b|నెయ్యి/i, not: /biscuit|sweet|mysore|roast/i },
  { key: "vermicelli", name: "Vermicelli (Semiya)", icon: "🍜", month: 100, level: 3, is: /vermicelli|semiya|సేమియా/i, not: /mix/i },
  { key: "floor-cleaner", name: "Floor Cleaner", icon: "🧹", month: 250, level: 3, is: /floor cleaner|phenyl|phenol/i }
];
var stapleOf = (name) => STAPLES2.find((s) => s.is.test(name) && !s.not?.test(name));
var RATION_PEOPLE = [2, 4, 6];
var MAX_QTY = 20;
var ENOUGH = 0.9;
function best(need, list, max) {
  let pick = null;
  for (const c of list) {
    const full = Math.max(1, Math.ceil(need * ENOUGH / c.amount));
    const qty = Math.min(full, c.stock, MAX_QTY, Math.floor(max / c.product.price));
    if (qty < 1) continue;
    const covers = Math.min(1, qty * c.amount / need / ENOUGH);
    const x = { c, qty, cost: qty * c.product.price, covers };
    if (!pick || covers > pick.covers || covers === pick.covers && (x.cost < pick.cost || x.cost === pick.cost && c.amount > pick.c.amount)) pick = x;
  }
  return pick;
}
function makeRation(products2, stockOf, wish) {
  const { people, budget, home = [], must = [], choose = {}, qty: typed = {} } = wish;
  const found = /* @__PURE__ */ new Map();
  for (const product of products2) {
    const s = stapleOf(product.name);
    const a = s && packAmount(product.unit);
    const amount = !a ? 0 : a.of === "w" ? a.n : a.n * (s.piece ?? 0);
    const stock = stockOf(product);
    if (s && amount > 0 && stock > 0 && product.price > 0) found.set(s.key, [...found.get(s.key) ?? [], { product, stock, amount }]);
  }
  const need = (s) => s.month * people;
  const listOf = (s) => {
    const all = found.get(s.key) ?? [];
    const own = all.filter((c) => c.product.id === choose[s.key]);
    return own.length ? own : all;
  };
  const line = (s, x) => {
    const qty = Math.min(typed[s.key] ?? x.qty, x.c.stock, MAX_QTY);
    return {
      staple: s,
      product: x.c.product,
      qty,
      stock: Math.min(x.c.stock, MAX_QTY),
      less: qty * x.c.amount < need(s) * ENOUGH,
      choices: (found.get(s.key) ?? []).map((c) => c.product).sort((a, b) => a.price - b.price)
    };
  };
  const have = STAPLES2.filter((s) => found.has(s.key));
  const wanted = have.filter((s) => !home.includes(s.key));
  const taken = /* @__PURE__ */ new Map();
  let left = budget ?? Infinity;
  const take = (s, part, atLeast, noLimit = false) => {
    const old = taken.get(s.key);
    const x = best(need(s) * part, listOf(s), noLimit ? Infinity : left + (old?.cost ?? 0));
    if (!x || x.covers < atLeast) return;
    if (old && x.qty * x.c.amount <= old.qty * old.c.amount) return;
    left += (old?.cost ?? 0) - x.cost;
    taken.set(s.key, x);
  };
  for (const s of wanted) if (must.includes(s.key) || typed[s.key]) take(s, 1, 0, true);
  const fixed = new Set(taken.keys());
  const rest = wanted.filter((s) => !fixed.has(s.key));
  for (const [key, x] of taken) if (typed[key]) left += x.cost - Math.min(typed[key], x.c.stock, MAX_QTY) * x.c.product.price;
  left = Math.max(0, left);
  const round = (level, part, atLeast) => rest.forEach((s) => s.level === level && take(s, part, atLeast));
  round(1, 0.5, 0);
  round(2, 0.5, 0.5);
  round(1, 1, 0);
  round(2, 1, 0);
  round(3, 1, 0.5);
  const full = (list) => list.map((s) => line(s, best(need(s), listOf(s), Infinity)));
  const lines = wanted.flatMap((s) => taken.has(s.key) ? [line(s, taken.get(s.key))] : []);
  return {
    lines,
    athome: full(have.filter((s) => home.includes(s.key))),
    left: full(wanted.filter((s) => !taken.has(s.key))),
    missing: STAPLES2.filter((s) => !found.has(s.key)),
    total: lines.reduce((n, l) => n + l.product.price * l.qty, 0)
  };
}
export {
  COMPLAINT_PHOTOS,
  COMPLAINT_STATUS_LABEL,
  COMPLAINT_TEXT_MAX,
  COMPLAINT_TOPICS,
  DAY_STATES,
  DELIVERY_FEE,
  EVERY_DAY,
  FARMS,
  FILTER_SORTS,
  FREE_DELIVERY_ABOVE,
  GOALS,
  HEALTHY,
  LOW_SODIUM_MG,
  LOW_SUGAR_G,
  MANDI_GROUPS,
  MAX_DISHES,
  MAX_HOMES,
  MAX_PLATES,
  MIN_ITEMS,
  NEEDS,
  NOT_MEDICAL,
  NOT_MEDICAL_DISH,
  NO_FILTERS,
  NUTRIENTS,
  OPEN_MINUTES,
  PER_LABEL,
  PLAN_MEALS,
  PLATE_KINDS,
  RATION_PEOPLE,
  WEEKDAYS,
  addDays,
  applyFilters,
  ask,
  baseId,
  boughtTogether,
  canWrite,
  clockIST,
  dayText,
  farmByBrand,
  festivalCalendar,
  festivalDateLabel,
  filterChoices,
  filtersOn,
  fits,
  fitsAll,
  groceryList,
  hasFacts,
  hasOptions,
  healthyOf,
  inPack,
  isFood,
  istDate,
  kitFit,
  lineId,
  makeRation,
  makeWeek,
  newPlate,
  nutritionLine,
  openWindows,
  orderSlotLabel,
  per100,
  perKg,
  pickedItem,
  picksTotal,
  plateChoices,
  plateKind,
  platesList,
  proteinPer10,
  readList,
  readListLine,
  readSpoken,
  setProducts,
  sharedDelivery,
  sharesDelivery,
  shopIdOf,
  slotDate,
  splitAddons,
  suggestDishes,
  swapsFor,
  topicOf,
  upcomingFestivals,
  usualSize,
  waitsForNeighbours,
  weekday,
  weekdaysText,
  welcome
};
