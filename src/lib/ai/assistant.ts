// Kart AI: a shopping assistant that runs fully in the browser (no server, no AI API).
// It understands recipes ("chicken biryani for 6"), baskets ("weekly groceries under ₹800"),
// plain lists ("2 milk, bread and a dozen eggs"), reorders and checkout requests,
// using simple rules over the catalogue. Swap `ask()` for a real model later
// without changing the chat screen.
import { discountOf, getDeals, onePerGroup, variantsOf } from "@/lib/api";
import { products } from "@/lib/data/products";
import type { Product } from "@/lib/types";
import { te } from "@/lib/i18n/te";
import { translate, type Vars } from "@/lib/i18n/translate";
import type { Lang } from "@/lib/i18n/store";

export type Pick = { id: number; qty: number; note?: string };
export type Action = "add-all" | "checkout" | "view-cart" | "clear-cart";
export type Reply = {
  text: string;
  picks?: Pick[];
  skipped?: string[]; // things we couldn't find or dropped for budget
  actions?: Action[];
  chips?: string[]; // follow-up suggestions
  run?: Action; // an action to perform right away (e.g. go to checkout)
};

export type Context = {
  cart: Record<number, number>;
  pastOrders: { productId: number; qty: number }[][]; // newest first
};

// ---------------------------------------------------------------------------
// Recipes and baskets. Quantities are for 4 people; `fixed` items don't scale.

type Line = { group: string; qty: number; fixed?: boolean; optional?: boolean };
type Recipe = { name: string; keys: string[]; serves?: number; lines: Line[]; tip?: string };

const L = (group: string, qty = 1, opts: Partial<Line> = {}): Line => ({ group, qty, ...opts });

const RECIPES: Recipe[] = [
  {
    name: "Chicken biryani",
    keys: ["chicken biryani", "biryani"],
    lines: [
      L("chicken-curry-cut", 2), L("basmati-rice"), L("onion"), L("hybrid-tomato"), L("thick-curd"),
      L("biryani-masala", 1, { fixed: true }), L("ginger-garlic-paste", 1, { fixed: true }), L("green-chilli", 1, { fixed: true }),
      L("mint-leaves", 1, { fixed: true }), L("coriander-leaves", 1, { fixed: true }), L("lemon", 1, { fixed: true }),
      L("sunflower-oil", 1, { fixed: true }), L("desi-ghee", 1, { fixed: true, optional: true }),
    ],
    tip: "Marinate the chicken in curd and masala for at least an hour for the best dum biryani.",
  },
  {
    name: "Mutton biryani",
    keys: ["mutton biryani"],
    lines: [
      L("mutton-curry-cut", 2), L("basmati-rice"), L("onion"), L("thick-curd"),
      L("biryani-masala", 1, { fixed: true }), L("ginger-garlic-paste", 1, { fixed: true }), L("green-chilli", 1, { fixed: true }),
      L("mint-leaves", 1, { fixed: true }), L("lemon", 1, { fixed: true }), L("desi-ghee", 1, { fixed: true }),
    ],
  },
  {
    name: "Veg biryani",
    keys: ["veg biryani", "vegetable biryani"],
    lines: [
      L("basmati-rice"), L("carrot-ooty"), L("potato"), L("capsicum"), L("onion"), L("thick-curd"),
      L("biryani-masala", 1, { fixed: true }), L("ginger-garlic-paste", 1, { fixed: true }), L("mint-leaves", 1, { fixed: true }),
      L("desi-ghee", 1, { fixed: true, optional: true }),
    ],
  },
  {
    name: "Sambar and rice",
    keys: ["sambar", "dal rice"],
    lines: [
      L("toor-dal", 1, { fixed: true }), L("sona-masoori-rice", 1, { fixed: true }), L("tamarind", 1, { fixed: true }),
      L("sambar-powder", 1, { fixed: true }), L("hybrid-tomato"), L("onion", 1, { fixed: true }), L("carrot-ooty"),
      L("curry-leaves", 1, { fixed: true }), L("mustard-seeds", 1, { fixed: true }), L("coriander-leaves", 1, { fixed: true }),
    ],
  },
  {
    name: "Chicken curry",
    keys: ["chicken curry", "chicken fry", "kodi kura"],
    lines: [
      L("chicken-curry-cut", 2), L("onion", 1, { fixed: true }), L("hybrid-tomato"), L("ginger-garlic-paste", 1, { fixed: true }),
      L("red-chilli-powder", 1, { fixed: true }), L("turmeric-powder", 1, { fixed: true }), L("garam-masala", 1, { fixed: true }),
      L("coriander-leaves", 1, { fixed: true }), L("sunflower-oil", 1, { fixed: true }),
    ],
  },
  {
    name: "Egg curry",
    keys: ["egg curry", "egg", "guddu kura"],
    lines: [
      L("farm-eggs"), L("onion", 1, { fixed: true }), L("hybrid-tomato"), L("ginger-garlic-paste", 1, { fixed: true }),
      L("red-chilli-powder", 1, { fixed: true }), L("turmeric-powder", 1, { fixed: true }), L("coriander-leaves", 1, { fixed: true }),
    ],
  },
  {
    name: "Paneer butter masala",
    keys: ["paneer butter masala", "paneer"],
    lines: [
      L("fresh-paneer", 2), L("salted-butter"), L("hybrid-tomato", 2), L("onion", 1, { fixed: true }),
      L("ginger-garlic-paste", 1, { fixed: true }), L("garam-masala", 1, { fixed: true }), L("red-chilli-powder", 1, { fixed: true }),
    ],
  },
  {
    name: "Upma",
    keys: ["upma"],
    lines: [
      L("bombay-rava-sooji"), L("onion", 1, { fixed: true }), L("green-chilli", 1, { fixed: true }), L("ginger", 1, { fixed: true }),
      L("curry-leaves", 1, { fixed: true }), L("mustard-seeds", 1, { fixed: true }), L("sunflower-oil", 1, { fixed: true, optional: true }),
    ],
  },
  {
    name: "Onion pakodi",
    keys: ["pakodi", "pakoda", "pakora", "bajji", "snacks for rain"],
    lines: [
      L("besan"), L("onion", 1, { fixed: true }), L("green-chilli", 1, { fixed: true }), L("curry-leaves", 1, { fixed: true }),
      L("sunflower-oil", 1, { fixed: true }), L("tea-powder", 1, { fixed: true, optional: true }),
    ],
  },
  {
    name: "Masala chai",
    keys: ["chai", "tea", "tea time"],
    lines: [L("toned-fresh-milk"), L("tea-powder", 1, { fixed: true }), L("sugar", 1, { fixed: true }), L("ginger", 1, { fixed: true }), L("milk-rusk", 1, { optional: true })],
  },
  {
    name: "Breakfast",
    keys: ["breakfast", "bread omelette", "omelette"],
    lines: [L("whole-wheat-bread"), L("farm-eggs"), L("salted-butter", 1, { fixed: true }), L("toned-fresh-milk"), L("banana-robusta")],
  },
  {
    name: "Party snacks",
    keys: ["party", "movie night", "snacks", "match night", "cricket"],
    lines: [
      L("classic-salted-chips", 2), L("masala-chips", 2), L("butter-popcorn"), L("aloo-bhujia"),
      L("dark-chocolate-bar"), L("mixed-fruit-juice"), L("cold-coffee", 2),
    ],
  },
  {
    name: "Fruit salad",
    keys: ["fruit salad", "fruits", "healthy"],
    lines: [L("banana-robusta"), L("shimla-apple"), L("pomegranate"), L("cucumber"), L("lemon", 1, { fixed: true })],
  },
  {
    name: "Weekly groceries",
    keys: ["weekly", "week", "this week", "weekly groceries", "groceries"],
    lines: [
      L("toned-fresh-milk", 4), L("farm-eggs"), L("whole-wheat-bread"), L("onion"), L("hybrid-tomato", 2), L("potato"),
      L("banana-robusta"), L("thick-curd", 2), L("coriander-leaves", 2), L("green-chilli", 1), L("carrot-ooty"),
      L("toor-dal", 1, { fixed: true, optional: true }), L("tea-powder", 1, { fixed: true, optional: true }),
      L("classic-salted-chips", 1, { optional: true }),
    ],
  },
  {
    name: "Monthly kitchen restock",
    keys: ["monthly", "month", "restock", "kirana"],
    lines: [
      L("sona-masoori-rice", 2), L("whole-wheat-atta"), L("toor-dal", 2), L("moong-dal"), L("sunflower-oil", 3), L("iodised-salt", 1, { fixed: true }),
      L("sugar", 2), L("tea-powder"), L("turmeric-powder", 1, { fixed: true }), L("red-chilli-powder", 1, { fixed: true }),
      L("mustard-seeds", 1, { fixed: true }), L("cumin-seeds-jeera", 1, { fixed: true }), L("tamarind", 1, { fixed: true }),
      L("detergent-powder", 1, { fixed: true }), L("dishwash-liquid", 1, { fixed: true }), L("toothpaste", 1),
      L("neem-soap", 1, { fixed: true }), L("desi-ghee", 1, { fixed: true, optional: true }),
    ],
  },
  {
    name: "Cleaning kit",
    keys: ["cleaning", "clean the house", "laundry"],
    lines: [L("detergent-powder", 1, { fixed: true }), L("dishwash-liquid", 1, { fixed: true }), L("floor-cleaner", 1, { fixed: true })],
  },
  {
    name: "Baby essentials",
    keys: ["baby", "diaper", "diapers"],
    lines: [L("baby-diapers-m", 1, { fixed: true }), L("baby-wipes", 1, { fixed: true }), L("banana-robusta", 1, { fixed: true })],
  },
];

// Everyday words people use, mapped to catalogue items (English, Telugu, Hindi).
const SYNONYMS: Record<string, string> = {
  milk: "toned-fresh-milk", pala: "toned-fresh-milk", paalu: "toned-fresh-milk", doodh: "toned-fresh-milk",
  egg: "farm-eggs", eggs: "farm-eggs", guddu: "farm-eggs", gudlu: "farm-eggs", anda: "farm-eggs", ande: "farm-eggs",
  bread: "whole-wheat-bread", tomato: "hybrid-tomato", tomatoes: "hybrid-tomato", tamata: "hybrid-tomato", tamatar: "hybrid-tomato",
  onion: "onion", onions: "onion", ullipaya: "onion", ullipayalu: "onion", pyaz: "onion", pyaaz: "onion",
  potato: "potato", potatoes: "potato", aloo: "potato", bangaladumpa: "potato",
  curd: "thick-curd", perugu: "thick-curd", dahi: "thick-curd", yogurt: "thick-curd",
  rice: "sona-masoori-rice", biyyam: "sona-masoori-rice", chawal: "sona-masoori-rice", basmati: "basmati-rice",
  atta: "whole-wheat-atta", wheat: "whole-wheat-atta", godhuma: "whole-wheat-atta",
  dal: "toor-dal", pappu: "toor-dal", kandi: "toor-dal", moong: "moong-dal", pesara: "moong-dal",
  oil: "sunflower-oil", nune: "sunflower-oil", tel: "sunflower-oil", ghee: "desi-ghee", neyyi: "desi-ghee",
  salt: "iodised-salt", uppu: "iodised-salt", namak: "iodised-salt", sugar: "sugar", chakkera: "sugar", cheeni: "sugar",
  jaggery: "jaggery", bellam: "jaggery", gud: "jaggery",
  tea: "tea-powder", chai: "tea-powder", coffee: "filter-coffee-powder",
  chicken: "chicken-curry-cut", kodi: "chicken-curry-cut", mutton: "mutton-curry-cut", fish: "fresh-rohu-fish", chepa: "fresh-rohu-fish",
  banana: "banana-robusta", bananas: "banana-robusta", arati: "banana-robusta", apple: "shimla-apple", apples: "shimla-apple",
  chilli: "green-chilli", chillies: "green-chilli", mirchi: "green-chilli", mirapakaya: "green-chilli",
  coriander: "coriander-leaves", kothimeera: "coriander-leaves", dhaniya: "coriander-leaves",
  ginger: "ginger", allam: "ginger", adrak: "ginger", garlic: "garlic", vellulli: "garlic", lehsun: "garlic",
  lemon: "lemon", nimmakaya: "lemon", nimbu: "lemon", mint: "mint-leaves", pudina: "mint-leaves",
  turmeric: "turmeric-powder", pasupu: "turmeric-powder", haldi: "turmeric-powder",
  chips: "classic-salted-chips", butter: "salted-butter", paneer: "fresh-paneer", cheese: "cheese-slices",
  soap: "neem-soap", toothpaste: "toothpaste", shampoo: "herbal-shampoo", detergent: "detergent-powder",
  diapers: "baby-diapers-m", rava: "bombay-rava-sooji", sooji: "bombay-rava-sooji", besan: "besan", noodles: "instant-noodles",
};

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, dozen: 12,
};

// Telugu words people type or say, mapped to what the rules below understand.
const TELUGU: [RegExp | string, string][] = [
  [/(\d+)\s*(?:మందికి|మంది|మనుషులకు)/g, "for $1 people"],
  [/₹?\s*(\d+)\s*(?:లోపు|లోపల|కంటే తక్కువ)/g, "under $1"],
  ["చెక్అవుట్", "checkout"], ["ఆర్డర్ చేయండి", "place order"], ["ఇప్పుడే ఆర్డర్", "order now"],
  ["కార్ట్ ఖాళీ", "clear cart"], ["కార్ట్ చూపించు", "show cart"], ["నా కార్ట్", "show cart"],
  ["చివరి ఆర్డర్", "last order"], ["మళ్లీ ఆర్డర్", "reorder"], ["ఎప్పుడూ కొనేవి", "my usuals"],
  ["డీల్స్", "deals"], ["ఆఫర్లు", "offers"], ["తగ్గింపు", "discount"], ["కూపన్", "coupon"],
  ["నమస్కారం", "namaskaram"], ["నమస్తే", "namaste"], ["హలో", "hello"], ["సహాయం", "help"],
  ["చికెన్ బిర్యానీ", "chicken biryani"], ["మటన్ బిర్యానీ", "mutton biryani"], ["వెజ్ బిర్యానీ", "veg biryani"],
  ["బిర్యానీ", "biryani"], ["సాంబార్", "sambar"], ["పప్పు అన్నం", "dal rice"], ["కోడి కూర", "chicken curry"],
  ["చికెన్ కర్రీ", "chicken curry"], ["గుడ్డు కూర", "egg curry"], ["ఎగ్ కర్రీ", "egg curry"],
  ["పనీర్ బటర్ మసాలా", "paneer butter masala"], ["ఉప్మా", "upma"], ["పకోడీ", "pakodi"], ["బజ్జీ", "bajji"],
  ["చాయ్", "chai"], ["టీ టైమ్", "tea time"], ["అల్పాహారం", "breakfast"], ["పార్టీ", "party"],
  ["ఫ్రూట్ సలాడ్", "fruit salad"], ["వారపు సరుకులు", "weekly groceries"], ["వారానికి", "weekly"],
  ["నెల సరుకులు", "monthly"], ["నెలకు", "monthly"], ["శుభ్రపరిచే", "cleaning"], ["పిల్లల", "baby"],
  ["టమాటాలు", "tomato"], ["టమాటా", "tomato"], ["టమాట", "tomato"], ["ఉల్లిపాయలు", "onion"], ["ఉల్లిపాయ", "onion"], ["ఉల్లి", "onion"],
  ["ఆలుగడ్డ", "potato"], ["బంగాళదుంప", "potato"], ["అరటిపండ్లు", "banana"], ["అరటి", "banana"], ["నూనె", "oil"],
  ["ఉప్పు", "salt"], ["చక్కెర", "sugar"], ["పెరుగు", "curd"], ["నెయ్యి", "ghee"], ["చేపలు", "fish"], ["చేప", "fish"],
  ["మిర్చి", "chilli"], ["పప్పు", "dal"], ["బియ్యం", "rice"], ["గుడ్లు", "eggs"], ["పాలు", "milk"],
  ["సరుకులు", "groceries"], ["డజను", "dozen"], ["కిలో", "kg"], ["లీటర్", "l"], ["ప్యాకెట్", "pack"],
  [" మరియు ", " and "], [" ఇంకా ", " and "], ["కావాలి", ""], ["కి ", " "],
];
let teNames: [string, string][] | null = null;

export function fromTelugu(input: string): string {
  if (!/[\u0C00-\u0C7F]/.test(input)) return input;
  let s = input.replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0c66));
  // Patterns first, then words, longest first so "ఉల్లిపాయ" wins over "ఉల్లి".
  for (const [from, to] of TELUGU) if (typeof from !== "string") s = s.replace(from, to);
  const words = TELUGU.filter((e): e is [string, string] => typeof e[0] === "string").sort((a, b) => b[0].length - a[0].length);
  for (const [from, to] of words) s = s.split(from).join(` ${to} `);
  // Product and section names from the Telugu dictionary, longest first.
  const known = new Set(products.flatMap((p) => [p.name, p.subcategory]));
  teNames ??= Object.entries(te)
    .filter(([en]) => known.has(en))
    .map(([en, tel]): [string, string] => [tel.replace(/\s*\(.*?\)\s*/g, " ").trim(), en.toLowerCase()])
    .filter(([tel]) => tel.length > 1)
    .sort((a, b) => b[0].length - a[0].length);
  for (const [tel, en] of teNames) if (s.includes(tel)) s = s.split(tel).join(` ${en} `);
  // "onion 2 kg" (Telugu word order) → "2 kg onion"
  s = s.replace(/([a-z][a-z ()]*?)\s+(\d+(?:\.\d+)?)\s*(kg|l|g|ml)\b/g, "$2 $3 $1");
  return s.replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------

const byGroup = (g: string) => variantsOf(products.find((p) => p.group === g) as Product)?.[0];
const allGroups = () => onePerGroup(products);
const price = (picks: Pick[]) => picks.reduce((s, p) => s + (products.find((x) => x.id === p.id)?.price ?? 0) * p.qty, 0);
export const picksTotal = price;

function parsePeople(t: string): number | null {
  const m = t.match(/(?:for|serves?|feed)\s+(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/) ?? t.match(/(\d+)\s*(?:people|persons|members|guests|pax)/);
  if (!m) return null;
  const n = Number(m[1]) || NUMBER_WORDS[m[1]];
  return n > 0 && n <= 50 ? n : null;
}

function parseBudget(t: string): number | null {
  const m = t.match(/(?:under|below|within|less than|budget(?: of)?|max(?:imum)?|upto|up to)\s*(?:rs\.?|₹|inr)?\s*(\d{2,6})/) ?? t.match(/(?:₹|rs\.?)\s*(\d{2,6})\s*(?:budget|only|max)/);
  return m ? Number(m[1]) : null;
}

function findRecipe(t: string): Recipe | null {
  let best: { r: Recipe; len: number } | null = null;
  for (const r of RECIPES)
    for (const k of r.keys)
      if (new RegExp(`\\b${k}\\b`).test(t) && (!best || k.length > best.len)) best = { r, len: k.length };
  return best?.r ?? null;
}

function recipePicks(r: Recipe, people: number): Pick[] {
  const scale = people / (r.serves ?? 4);
  const picks: Pick[] = [];
  for (const line of r.lines) {
    const p = byGroup(line.group);
    if (!p) continue;
    const qty = line.fixed ? line.qty : Math.max(1, Math.round(line.qty * scale));
    picks.push({ id: p.id, qty, note: line.optional ? "optional" : undefined });
  }
  return picks;
}

// Keep the most important items within budget: optional ones go first, then quantities shrink.
function fitBudget(picks: Pick[], budget: number): { picks: Pick[]; dropped: string[] } {
  const out = picks.map((p) => ({ ...p }));
  const dropped: string[] = [];
  const name = (id: number) => products.find((x) => x.id === id)?.name ?? "";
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

// "2 kg onion", "a dozen eggs", "bread", "3 milk"
function parseListItem(raw: string): { pick?: Pick; miss?: string } {
  let t = raw.trim().replace(/^(and|also|plus|some|get|add|buy|i need|need|want|please)\s+/g, "").trim();
  if (!t) return {};
  let qty = 1;
  let unit: string | null = null;
  const m = t.match(/^(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|dozen|a dozen)\s*(kg|g|gm|grams?|l|ltr|litres?|liters?|ml|pcs|pieces?|packs?|packets?|dozen)?\s+(?:of\s+)?(.+)$/);
  if (m) {
    const n = m[1] === "a dozen" ? 12 : Number(m[1]) || NUMBER_WORDS[m[1]] || 1;
    qty = m[2] === "dozen" ? n * 12 : n;
    unit = m[2] ?? null;
    t = m[3];
  }
  const words = t.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  // 1) synonyms, 2) best word overlap with product names
  let group: string | undefined;
  for (const w of words) if (SYNONYMS[w]) group = SYNONYMS[w];
  if (!group) {
    let best = 0;
    for (const p of allGroups()) {
      const hay = `${p.name} ${p.brand} ${p.subcategory}`.toLowerCase();
      const score = words.filter((w) => w.length > 2 && hay.includes(w.replace(/s$/, ""))).length;
      if (score > best) {
        best = score;
        group = p.group;
      }
    }
  }
  if (!group) return { miss: raw.trim() };
  const variants = variantsOf(products.find((p) => p.group === group) as Product);

  // Eggs counted in pieces: 12 → one 12-pack, 30 → the 30 pack.
  if (/egg/.test(group) && (!unit || /^(dozen|pcs|pieces?)$/.test(unit)) && qty >= 6) {
    const exact = variants.find((v) => parseInt(v.unit) === qty);
    if (exact) return { pick: { id: exact.id, qty: 1 } };
    return { pick: { id: variants[0].id, qty: Math.max(1, Math.round(qty / 12)) } };
  }
  // Weight/volume given: pick the pack that matches, else repeat the smallest pack.
  if (unit && /^(kg|l|ltr|litre|litres|liter|liters)$/.test(unit)) {
    const want = `${qty} ${unit.startsWith("k") ? "kg" : "L"}`;
    const exact = variants.find((v) => v.unit.toLowerCase() === want.toLowerCase());
    if (exact) return { pick: { id: exact.id, qty: 1 } };
    const base = variants[0];
    const size = parseFloat(base.unit) * (/(g|ml)\b/.test(base.unit) && !/kg/.test(base.unit) ? 0.001 : 1);
    return { pick: { id: base.id, qty: Math.max(1, Math.round(qty / (size || 1))) } };
  }
  return { pick: { id: variants[0].id, qty: Math.min(qty, 20) } };
}

function mergePicks(picks: Pick[]): Pick[] {
  const map = new Map<number, Pick>();
  for (const p of picks) {
    const e = map.get(p.id);
    if (e) e.qty += p.qty;
    else map.set(p.id, { ...p });
  }
  return [...map.values()];
}

const CHIPS_START = ["Chicken biryani for 4", "Weekly groceries under ₹800", "2 milk, bread and a dozen eggs", "Reorder my last order", "Today's best deals"];

export function welcome(lang: Lang = "en"): Reply {
  return {
    text: translate(lang, "Hi! I'm Kart AI 👋 Tell me what you're cooking or what you need, and I'll fill your cart. You can type, or tap the mic and speak."),
    chips: CHIPS_START,
  };
}

export function ask(input: string, ctx: Context, lang: Lang = "en"): Reply {
  // Replies come back in the shopper's language; Telugu input is mapped to English words first.
  const tr = (en: string, vars?: Vars) => translate(lang, en, vars);
  const items = (n: number) => tr(n > 1 ? "{n} items" : "{n} item", { n });
  const t = fromTelugu(input).toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim();
  if (!t) return welcome(lang);

  // Checkout / order now
  if (/\b(checkout|check out|place (the |my )?order|order now|confirm( order)?|pay now|buy now|proceed)\b/.test(t)) {
    const count = Object.values(ctx.cart).reduce((a, b) => a + b, 0);
    if (!count) return { text: tr("Your cart is empty right now. Tell me what you need first, for example “weekly groceries”."), chips: CHIPS_START };
    return { text: tr("Great, taking you to checkout with {items}. Pick your address and payment there and you're done.", { items: items(count) }), run: "checkout" };
  }
  if (/\b(clear|empty|remove all|reset)\b.*\bcart\b/.test(t)) {
    return { text: tr("Done, I've emptied your cart."), run: "clear-cart", chips: CHIPS_START };
  }
  if (/\b(what('?s| is) in|show|view|see)\b.*\bcart\b|^cart$/.test(t)) {
    const picks = Object.entries(ctx.cart).map(([id, qty]) => ({ id: Number(id), qty }));
    if (!picks.length) return { text: tr("Your cart is empty."), chips: CHIPS_START };
    return { text: tr("Here's your cart: {items}, ₹{total}.", { items: items(picks.length), total: price(picks) }), picks, actions: ["checkout"], chips: ["Place my order", "Clear my cart"] };
  }

  // Reorder / usuals
  if (/\b(reorder|re-order|order again|last order|previous order|same as last|my usual|usuals|repeat)\b/.test(t)) {
    const last = ctx.pastOrders[0];
    if (/\busual/.test(t) && ctx.pastOrders.length > 1) {
      const freq = new Map<number, number>();
      for (const o of ctx.pastOrders) for (const l of o) freq.set(l.productId, (freq.get(l.productId) ?? 0) + 1);
      const picks = [...freq.entries()].filter(([, n]) => n >= 2).map(([id]) => ({ id, qty: 1 }));
      if (picks.length) return { text: tr("These are the things you buy most often (₹{total}).", { total: price(picks) }), picks, actions: ["add-all", "checkout"] };
    }
    if (!last?.length) return { text: tr("I couldn't find a past order yet. Once you order, I can repeat it in one tap."), chips: CHIPS_START };
    const picks = last.map((l) => ({ id: l.productId, qty: l.qty }));
    return { text: tr("Here's your last order again, ₹{total} at today's prices.", { total: price(picks) }), picks, actions: ["add-all", "checkout"], chips: ["Show my usuals", "Place my order"] };
  }

  // Deals
  if (/\b(deal|deals|offer|offers|discount|cheap|sale)\b/.test(t)) {
    const deals = getDeals(20).sort((a, b) => discountOf(b) - discountOf(a)).slice(0, 8);
    return {
      text: tr("Today's best deals, up to {n}% off:", { n: discountOf(deals[0]) }),
      picks: deals.map((p) => ({ id: p.id, qty: 1, note: `${discountOf(p)}% ${tr("off")}` })),
      actions: ["add-all"],
      chips: ["Use coupon codes", "Weekly groceries under ₹800"],
    };
  }
  if (/\b(coupon|code|promo)\b/.test(t)) {
    return { text: tr("Coupon codes you can use at checkout: WELCOME100 (₹100 off on ₹499+), VUYYURU50 (₹50 off on ₹249+), FRESH10 (10% off up to ₹75) and FREEDEL (free delivery)."), chips: CHIPS_START };
  }

  // Help / greeting
  if (/^(hi|hello|hey|namaste|namaskaram|help|what can you do)\b/.test(t)) return welcome(lang);
  if (/\b(dinner|lunch|cook|idea|ideas|what should i)\b/.test(t) && !findRecipe(t)) {
    return { text: tr("Here are a few ideas. Tap one and I'll add everything you need:"), chips: ["Chicken biryani for 4", "Sambar and rice", "Paneer butter masala", "Egg curry", "Veg biryani for 3"] };
  }

  const people = parsePeople(t) ?? 4;
  const budget = parseBudget(t);

  // Recipe or basket (a comma or line separated list is always treated as a list)
  const looksLikeList = /,|\n/.test(t);
  const recipe = looksLikeList ? null : findRecipe(t);
  if (recipe) {
    let picks = recipePicks(recipe, people);
    let dropped: string[] = [];
    if (budget) ({ picks, dropped } = fitBudget(picks, budget));
    const name = tr(recipe.name);
    const serving = /weekly|monthly|kit|essentials|snacks/i.test(recipe.name)
      ? name
      : tr("{name} for {n}", { name, n: people });
    let text = tr("{what}: here's everything you need, ₹{total}.", { what: serving, total: price(picks) });
    if (budget)
      text +=
        " " +
        (price(picks) <= budget
          ? tr("That fits your ₹{budget} budget.", { budget })
          : tr("That's the closest I can get to ₹{budget}.", { budget }));
    if (recipe.tip) text += ` ${tr("Tip:")} ${tr(recipe.tip)}`;
    return {
      text,
      picks,
      skipped: dropped.length ? dropped.map((d) => tr("{name} (left out to fit budget)", { name: tr(d) })) : undefined,
      actions: ["add-all", "checkout"],
      chips: ["Place my order", "Make it for 6", "Under ₹500"],
    };
  }

  // A free-form list: split on commas, "and", new lines
  const parts = t
    .replace(/\b(i need|i want|please|get me|add|buy|order|send)\b/g, ",")
    .split(/,|\band\b|\n|;|\+|&/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
  const picks: Pick[] = [];
  const misses: string[] = [];
  for (const part of parts) {
    const r = parseListItem(part);
    if (r.pick) picks.push(r.pick);
    else if (r.miss) misses.push(r.miss);
  }
  if (picks.length) {
    let merged = mergePicks(picks);
    let dropped: string[] = [];
    if (budget) ({ picks: merged, dropped } = fitBudget(merged, budget));
    return {
      text: tr("Got it, I found {items} for ₹{total}. Adjust the quantities if you like, then add them to your cart.", {
        items: items(merged.length),
        total: price(merged),
      }),
      picks: merged,
      skipped: [
        ...misses.map((m) => tr("“{name}” (not found)", { name: m })),
        ...dropped.map((d) => tr("{name} (left out to fit budget)", { name: tr(d) })),
      ],
      actions: ["add-all", "checkout"],
      chips: ["Place my order", "Today's best deals"],
    };
  }

  return {
    text: tr("Sorry, I didn't catch that. Try a dish (“chicken biryani for 4”), a list (“2 milk, bread, eggs”) or a plan (“weekly groceries under ₹800”)."),
    chips: CHIPS_START,
  };
}

// "Frequently bought together": items that share recipes with this one, most shared first.
export function boughtTogether(p: Product, limit = 6): Product[] {
  const score = new Map<string, number>();
  for (const r of RECIPES) {
    if (!r.lines.some((l) => l.group === p.group)) continue;
    for (const l of r.lines) if (l.group !== p.group) score.set(l.group, (score.get(l.group) ?? 0) + 1);
  }
  return [...score.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => byGroup(g))
    .filter((x): x is Product => Boolean(x))
    .slice(0, limit);
}
