// Find products by their Telugu or Hindi names typed in English letters
// ("kandipappu", "ullipayalu", "arhar dal"), the way people actually search.
// Two sources: the Telugu dictionary (te.ts), turned into English letters
// automatically, and a list of common spoken names per item (LOCAL_NAMES).
import { te } from "@/lib/i18n/te";
import type { Product } from "@/lib/types";
import { looseSpelling } from "./loose-spelling";

// Spoken names (Telugu and Hindi, in English letters) -> product group.
// Also used by Pakkinti AI to pick the item someone asked for.
export const LOCAL_NAMES: Record<string, string> = {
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
  karpooram: "camphor-karpooram",
};

// ---- Telugu script -> English letters ----
const VOWELS: Record<string, string> = {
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
  ఔ: "au",
};
const SIGNS: Record<string, string> = {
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
  "ౌ": "au",
};
const CONSONANTS: Record<string, string> = {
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
  హ: "h",
};

export function teluguToLatin(text: string): string {
  let out = "";
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    if (CONSONANTS[c]) {
      out += CONSONANTS[c];
      if (next === "్")
        i++; // no vowel
      else if (next && SIGNS[next]) {
        out += SIGNS[next];
        i++;
      } else out += "a";
    } else if (VOWELS[c]) out += VOWELS[c];
    else if (SIGNS[c]) out += SIGNS[c]; // a stray vowel sign, as misread handwriting gives
    else if (c === "ం" || c === "ఁ") out += "m";
    else if (c === "ః") out += "h";
    else out += c;
  }
  return out;
}

const keyCache = new Map<string, string[]>();
// Every way of writing a product's name (whole names and single words), loosely spelt.
// withSection: also the shelf it sits on ("Sugar, Salt & Jaggery"), which is too loose for guessing.
function looseKeys(p: Product, withSection = true): string[] {
  const id = `${p.name}|${p.subcategory}|${p.group}|${withSection}`;
  let keys = keyCache.get(id);
  if (!keys) {
    const names = withSection ? [p.name, p.subcategory] : [p.name];
    const forms = [...names];
    for (const en of names)
      if (te[en]) forms.push(teluguToLatin(te[en]));
    for (const [word, group] of Object.entries(LOCAL_NAMES))
      if (group === p.group) forms.push(word);
    const all = forms
      .flatMap((f) => [f, ...f.split(/[\s,&()/-]+/)])
      .map(looseSpelling)
      .filter(Boolean);
    keys = [...new Set(all)];
    keyCache.set(id, keys);
  }
  return keys;
}

// A typed word matches a name exactly, is a long enough piece of one ("kandi" in "kandipapu"),
// or ends it, as Telugu compound names end in the main word ("pappu" in "pesarapappu").
const hit = (keys: string[], l: string) =>
  keys.some(
    (k) =>
      k === l ||
      (l.length >= 5 && k.includes(l)) ||
      (l.length >= 4 && k.endsWith(l)),
  );

// True when the shopper's words name this product in English, Telugu or Hindi,
// typed in English letters with any common spelling.
export function matchesLocalName(p: Product, query: string): boolean {
  const keys = looseKeys(p);
  const whole = looseSpelling(query);
  if (whole.length >= 3 && hit(keys, whole)) return true; // "kandi pappu" or "kandipappu"
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .map(looseSpelling)
    .filter(Boolean);
  // Every word found ("toor dal", "arhar dal").
  return words.length > 1 && words.every((w) => w.length >= 2 && hit(keys, w));
}

// Product group a single spoken word names, for Pakkinti AI ("kandipappu" -> toor dal).
export function groupForWord(
  word: string,
  catalogue: Product[],
): string | undefined {
  if (LOCAL_NAMES[word]) return LOCAL_NAMES[word];
  const l = looseSpelling(word);
  if (l.length < 4) return undefined;
  return catalogue.find((p) => looseKeys(p).includes(l))?.group;
}

// Edit distance, for misread handwriting ("tomoto" -> "tomato").
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// Closest product group to a word that may be misspelt or misread: one letter off for
// short words, two for long ones. Only words of 4+ letters, so "tea" never becomes "pea".
export function fuzzyGroupForWord(
  word: string,
  catalogue: Product[],
): string | undefined {
  const l = looseSpelling(word);
  if (l.length < 4) return undefined;
  const max = l.length >= 7 ? 2 : 1;
  let best: { group: string; d: number } | undefined;
  for (const p of catalogue)
    for (const k of looseKeys(p, false)) {
      if (k.length < 4) continue;
      const d = distance(l, k, max);
      if (d <= max && (!best || d < best.d)) best = { group: p.group, d };
    }
  return best?.group;
}
