// Pakkinti AI: a shopping assistant that runs fully in the browser (no server, no AI API).
// It understands recipes ("chicken biryani for 6"), baskets ("weekly groceries under ₹800"),
// plain lists ("2 milk, bread and a dozen eggs"), reorders and checkout requests,
// using simple rules over the catalogue. Swap `ask()` for a real model later
// without changing the chat screen.
import { COUPONS } from "@/lib/checkout/coupons";
import { allProducts, discountOf, getDeals, onePerGroup, readyList, variantsOf } from "@/lib/api";
import type { Product } from "@/lib/types";
import { te } from "@/lib/i18n/te";
import { fuzzyGroupForWord, groupForWord, LOCAL_NAMES, teluguToLatin } from "@/lib/search/local-names";
import { translate, type Vars } from "@/lib/i18n/translate";
import type { Lang } from "@/lib/i18n/store";
import { KITS } from "@/lib/data/recipes";

export type Pick = { id: number; qty: number; note?: string };
export type Action = "add-all" | "checkout" | "view-cart" | "clear-cart";
export type Reply = {
  text: string;
  picks?: Pick[];
  skipped?: string[]; // things we couldn't find or dropped for budget
  actions?: Action[];
  chips?: string[]; // follow-up suggestions
  run?: Action; // an action to perform right away (e.g. go to checkout)
  about?: About; // the dish or basket this reply is for
};

export type About = { name: string; people: number; budget: number | null };

export type Context = {
  about?: About; // from the last reply that had one, so "Make it for 6" and "Under ₹500" work

  cart: Record<number, number>;
  pastOrders: { productId: number; qty: number }[][]; // newest first
};

// ---------------------------------------------------------------------------
// Recipes and baskets. Quantities are for 4 people; `fixed` items don't scale.

type Line = { group: string; qty: number; fixed?: boolean; optional?: boolean };
type Recipe = { name: string; keys: string[]; serves?: number; lines: Line[]; tip?: string };

const L = (group: string, qty = 1, opts: Partial<Line> = {}): Line => ({ group, qty, ...opts });

// Food recipes and drink / party packs come from the recipe kits (src/lib/data/recipes.ts),
// so the Recipes screen and Pakkinti AI always agree. Shopping baskets stay here.
const KIT_RECIPES: Recipe[] = KITS.map((k) => ({
  name: k.name,
  keys: [...new Set([k.name.toLowerCase().replace(/\s*\(.*?\)/g, ""), ...k.keys])],
  serves: k.serves,
  lines: k.lines,
  tip: k.tip,
}));

const BASKETS: Recipe[] = [
  {
    name: "Breakfast",
    keys: ["breakfast", "bread omelette", "omelette"],
    lines: [L("whole-wheat-bread"), L("farm-eggs"), L("salted-butter", 1, { fixed: true }), L("toned-fresh-milk"), L("banana-robusta")],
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

const RECIPES: Recipe[] = [...KIT_RECIPES, ...BASKETS];

// Everyday words people use, mapped to catalogue items (English, Telugu, Hindi).
// Spoken names now live in src/lib/search/local-names.ts (shared with shop search).
const SYNONYMS = LOCAL_NAMES;

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, dozen: 12,
};

// Telugu words people type or say, mapped to what the rules below understand.
const TELUGU: [RegExp | string, string][] = [
  [/(\d+)\s*(?:మందికి|మంది|మనుషులకు)/g, "for $1 people"],
  // Spoken quantities: "అర కిలో", "పావు కిలో", "ఒక కిలో", "రెండు లీటర్లు"
  [/అర\s*(?=కిలో|కేజీ|కేజి|లీటర్)/g, " 0.5 "], [/పావు\s*(?=కిలో|కేజీ|కేజి|లీటర్)/g, " 0.25 "],
  [/(^|\s)(?:ఒక|ఒకటి|ఓ)(?=\s|$)/g, "$1 1 "], [/(^|\s)రెండు(?=\s|$)/g, "$1 2 "], [/(^|\s)మూడు(?=\s|$)/g, "$1 3 "],
  [/(^|\s)నాలుగు(?=\s|$)/g, "$1 4 "], [/(^|\s)ఐదు(?=\s|$)/g, "$1 5 "], [/(^|\s)ఆరు(?=\s|$)/g, "$1 6 "],
  [/(^|\s)ఏడు(?=\s|$)/g, "$1 7 "], [/(^|\s)ఎనిమిది(?=\s|$)/g, "$1 8 "], [/(^|\s)తొమ్మిది(?=\s|$)/g, "$1 9 "],
  [/(^|\s)పది(?=\s|$)/g, "$1 10 "], [/(^|\s)పన్నెండు(?=\s|$)/g, "$1 12 "],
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
  ["సరుకులు", "groceries"], ["డజను", "dozen"], ["కిలోలు", "kg"], ["కిలో", "kg"], ["కేజీలు", "kg"], ["కేజీ", "kg"], ["కేజి", "kg"],
  ["కిలోల", "kg"], ["లీటర్ల", "l"], ["ప్యాకెట్ల", "pack"], ["ఇవ్వండి", ""], ["పంపండి", ""], ["తీసుకురండి", ""], ["గ్రాములు", "g"], ["గ్రాం", "g"], ["లీటర్లు", "l"], ["ప్యాకెట్లు", "pack"], ["లీటర్", "l"], ["ప్యాకెట్", "pack"],
  [" మరియు ", " and "], [" ఇంకా ", " and "], ["కావాలి", ""], ["కి ", " "],
];
let teNames: [string, string][] | null = null;

export function fromTelugu(input: string, reorder = true): string {
  if (!/[\u0C00-\u0C7F]/.test(input)) return input;
  let s = input.replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0c66));
  // Patterns first, then words, longest first so "ఉల్లిపాయ" wins over "ఉల్లి".
  for (const [from, to] of TELUGU) if (typeof from !== "string") s = s.replace(from, to);
  const words = TELUGU.filter((e): e is [string, string] => typeof e[0] === "string").sort((a, b) => b[0].length - a[0].length);
  for (const [from, to] of words) s = s.split(from).join(` ${to} `);
  // Product and section names from the Telugu dictionary, longest first.
  const known = new Set([...[...readyList(), ...allProducts()].flatMap((p) => [p.name, p.subcategory]), ...KITS.map((k) => k.name)]);
  teNames ??= Object.entries(te)
    .filter(([en]) => known.has(en))
    .map(([en, tel]): [string, string] => [tel.replace(/\s*\(.*?\)\s*/g, " ").trim(), en.toLowerCase()])
    .filter(([tel]) => tel.length > 1)
    .sort((a, b) => b[0].length - a[0].length);
  for (const [tel, en] of teNames) if (s.includes(tel)) s = s.split(tel).join(` ${en} `);
  // "onion 2 kg" (Telugu word order) → "2 kg onion"
  if (reorder) s = s.replace(/([a-z][a-z ()]*?)\s+(\d+(?:\.\d+)?)\s*(kg|l|g|ml)\b/g, "$2 $3 $1");
  return s.replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------------

const sizesOf = (g: string): Product[] => {
  const p = allProducts().find((x) => x.group === g);
  return p ? variantsOf(p) : [];
};
const byGroup = (g: string): Product | undefined => sizesOf(g)[0];
/** What an item is called, also when the store doesn't sell it. */
const itemName = (g: string) => readyList().find((p) => p.group === g)?.name ?? g.replace(/-/g, " ");
const allGroups = () => onePerGroup(allProducts());
const price = (picks: Pick[]) => picks.reduce((s, p) => s + (allProducts().find((x) => x.id === p.id)?.price ?? 0) * p.qty, 0);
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
  const name = (id: number) => allProducts().find((x) => x.id === id)?.name ?? "";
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

// Pack size in kg or litres ("500 g" -> 0.5, "1 kg" -> 1), or NaN for pieces and packs.
const packSize = (unit: string) => {
  const m = unit.toLowerCase().match(/([\d.]+)\s*(kg|g|l|ml)\b/);
  if (!m) return NaN;
  return Number(m[1]) * (m[2] === "g" || m[2] === "ml" ? 0.001 : 1);
};

// "2 kg onion", "a dozen eggs", "bread", "3 milk".
// fuzzy: also accept a near spelling ("tomoto", "suger"), as handwriting is often misread; such picks come back as guesses.
function parseListItem(raw: string, fuzzy = false): { pick?: Pick; miss?: string; guess?: boolean } {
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
    // Grams and millilitres become kg and litres so the pack-size logic below handles them.
    if (unit && /^(g|gm|grams?|ml)$/.test(unit)) {
      qty = qty / 1000;
      unit = unit === "ml" ? "l" : "kg";
    }
  }
  // Telugu words the dictionary didn't know ("తమాటా") are spelt out in English letters ("tamaataa").
  if (/[\u0C00-\u0C7F]/.test(t)) t = teluguToLatin(t);
  const words = t.toLowerCase().replace(/ice ?creams?/g, "icecream").replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  // 1) synonyms, 2) best word overlap with product names
  let group: string | undefined;
  // Several known words: the item whose name holds the others ("basmati rice" is Basmati Rice),
  // else the last one, as English puts the main word last ("coconut oil" is oil).
  const hits = words.filter((w) => SYNONYMS[w]);
  if (hits.length) {
    const nameOf = (g: string) => allProducts().find((p) => p.group === g)?.name.toLowerCase() ?? "";
    const fits = hits.find((h) => hits.every((o) => o === h || nameOf(SYNONYMS[h]).includes(o)));
    group = SYNONYMS[fits ?? hits[hits.length - 1]];
  }
  if (group && !sizesOf(group).length) group = undefined; // the store may sell it under its own name
  if (!group) for (const w of words) group ??= groupForWord(w, allProducts());
  if (!group) {
    let best = 0;
    for (const p of allGroups()) {
      const hay = `${p.name} ${p.brand} ${p.subcategory}`.toLowerCase();
      // From a photo, only whole words of 4+ letters count, so misread scraps ("nel") don't match "Boneless".
      const score = fuzzy
        ? words.filter((w) => w.length >= 4 && hay.split(/[^a-z]+/).some((h) => h === w || h === w.replace(/s$/, ""))).length
        : words.filter((w) => w.length > 2 && hay.includes(w.replace(/s$/, ""))).length;
      if (score > best) {
        best = score;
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
  const g = (r: { pick: Pick }) => (guess ? { ...r, guess } : r);
  const variants = sizesOf(group);
  if (!variants.length) return { miss: raw.trim() }; // a known item the store doesn't sell

  // Eggs counted in pieces: 12 → one 12-pack, 30 → the 30 pack.
  if (/egg/.test(group) && (!unit || /^(dozen|pcs|pieces?)$/.test(unit)) && qty >= 6) {
    const exact = variants.find((v) => parseInt(v.unit) === qty);
    if (exact) return g({ pick: { id: exact.id, qty: 1 } });
    return g({ pick: { id: variants[0].id, qty: Math.max(1, Math.round(qty / 12)) } });
  }
  // Weight/volume given: pick the pack that matches, else the biggest pack that fits, repeated.
  if (unit && /^(kg|l|ltr|litre|litres|liter|liters)$/.test(unit)) {
    const sized = variants.filter((v) => packSize(v.unit) > 0);
    const exact = sized.find((v) => Math.abs(packSize(v.unit) - qty) < 1e-6);
    if (exact) return g({ pick: { id: exact.id, qty: 1 } });
    if (sized.length) {
      const fits = [...sized].sort((a, b) => packSize(b.unit) - packSize(a.unit)).find((v) => packSize(v.unit) <= qty) ?? sized[0];
      return g({ pick: { id: fits.id, qty: Math.max(1, Math.round(qty / packSize(fits.unit))) } });
    }
    return g({ pick: { id: variants[0].id, qty: Math.max(1, Math.round(qty)) } });
  }
  // A count over 10 with no unit ("Atta 56") is usually a misread "5 kg": take one and flag it.
  if (fuzzy && !unit && qty > 10) return { pick: { id: variants[0].id, qty: 1 }, guess: true };
  return g({ pick: { id: variants[0].id, qty: Math.max(1, Math.min(Math.round(qty), 20)) } });
}

// One line of a written shopping list (typed, or read from a photo), in English or Telugu.
// Copes with the ways people write lists: "1. Rice 5kg", "onions - 2 kg", "milk x2", "తమాటా 1 కేజీ", "½ kg dal".
export type ListLine = { read: string; pick?: Pick; guess?: boolean };
export function readListLine(raw: string): ListLine {
  const read = raw.replace(/\s+/g, " ").trim();
  let t = teluguToLatin(fromTelugu(read))
    .toLowerCase()
    .replace(/(^|\s)[|!il](?=\s*(?:kg|kgs|g|gm|l|ltr|ml|pcs|pack|packet|dozen)\b)/g, "$11") // "Tomato | kg": a 1 read as | or l
    .replace(/½/g, "0.5").replace(/¼/g, "0.25").replace(/¾/g, "0.75")
    .replace(/\b1\s*\/\s*2\b/g, "0.5").replace(/\b1\s*\/\s*4\b/g, "0.25").replace(/\b3\s*\/\s*4\b/g, "0.75")
    .replace(/^\s*(?:\d{1,2}\s*[.)](?!\d)|[-*•·>~]+|[☐□✓✔]+)\s*/, "") // "1." "2)" "-" bullets
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/(\d)\s*(?:kgs|kilos?|kilograms?)\b/g, "$1 kg")
    .replace(/(\d)\s*(?:pkts?|packets?)\b/g, "$1 pack")
    .replace(/(\d)\s*(?:nos?|pcs?)\b\.?/g, "$1 pcs")
    // OCR reads o as 0, l as 1, s as 5 inside words ("0nion", "mi1k")
    .replace(/\b[a-z0-9]*[a-z][a-z0-9]*\b/g, (w) => (/^\d+(\.\d+)?(kg|g|gm|l|ml|pcs|pack)$/.test(w) ? w : w.replace(/0/g, "o").replace(/1/g, "l").replace(/5/g, "s")))
    .replace(/[|_=:;"“”'’()[\]{}]/g, " ")
    .replace(/\s+[-–—]+\s*|\s*[-–—]+\s+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // Quantity written after the item: "onion 2 kg", "milk x2", "eggs 12" -> "2 kg onion"
  const after = t.match(/^(.*?[a-z].*?)\s*(?:x|×|\*)?\s*(\d+(?:\.\d+)?)\s*(kg|g|gm|grams?|l|ltr|ml|pcs|pack|packs|dozen)?$/);
  if (after && !/^\d/.test(t)) t = `${after[2]}${after[3] ? ` ${after[3]}` : ""} ${after[1]}`;
  t = t.replace(/^(\d+(?:\.\d+)?)\s*(?:x|×|\*)\s*/, "$1 ").replace(/^(\d+(?:\.\d+)?)(kg|g|gm|l|ml|pcs|pack)\b/, "$1 $2");
  if (!/[a-z]{2}/.test(t)) return { read };
  const r = parseListItem(t, true);
  return r.pick ? { read, pick: r.pick, guess: r.guess } : { read };
}

// Every line of a list: one item per line, or several on a line split by commas.
export function readList(text: string): ListLine[] {
  return text
    .split(/\n|,|;/)
    .map((l) => l.trim())
    .filter((l) => /[a-zA-Z\u0C00-\u0C7F]{2}/.test(l))
    .map(readListLine);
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

// Voice orders: "ఒక కిలో టమాటా, రెండు లీటర్ల పాలు" or "1 kg tomato and 2 litre milk".
// One spoken sentence holds many items, so it is split before each quantity.
const SPOKEN_NUMBERS: Record<string, number> = { ...NUMBER_WORDS, twelve: 12, twenty: 20 };
export function readSpoken(text: string): ListLine[] {
  const s = fromTelugu(text, false)
    .toLowerCase()
    .replace(/\bhalf\s+(?:a\s+)?(?=kg|kilo|litre|liter|l\b)/g, "0.5 ")
    .replace(/\b(?:a\s+)?quarter\s+(?:kg|kilo)\b/g, "0.25 kg")
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty)\b/g, (w) => String(SPOKEN_NUMBERS[w]))
    .replace(/(\d)\s*(?:kilos?|kgs?|kilograms?)\b/g, "$1 kg")
    .replace(/(\d)\s*(?:litres?|liters?|ltrs?)\b/g, "$1 l")
    .replace(/(\d)\s*(?:packets?|pkts?)\b/g, "$1 pack");
  const parts: string[] = [];
  // Split at pauses and "and"; then between items: before each quantity when the
  // quantity comes first ("1 kg tomato 2 l milk"), after it when the item comes
  // first, as in Telugu ("tomato 1 kg onion 2 kg").
  const chunks = s.split(/\s*(?:[,;]|(?<!\d)\.|\.(?!\d)|\band\b|\balso\b|\bthen\b|\n)\s*/);
  const items = chunks.flatMap((c) =>
    /^\s*\d/.test(c)
      ? c.split(/\s+(?=\d)/)
      : c.split(/(?<=\d\s*(?:kg|g|l|ml|pack|pcs|dozen))\s+(?=[a-z\u0C00-\u0C7F])|(?<=\d)\s+(?!(?:kg|g|l|ml|pack|pcs|dozen)\b)(?=[a-z\u0C00-\u0C7F])/),
  );
  for (const raw of items) {
    const part = raw.trim();
    if (!part) continue;
    // "tomato 1 kg": a bare quantity belongs to the item said just before it.
    if (/^\d+(?:\.\d+)?\s*(?:kg|g|l|ml|pack|pcs|dozen)?$/.test(part) && parts.length && !/\d/.test(parts[parts.length - 1])) {
      parts[parts.length - 1] += ` ${part}`;
      continue;
    }
    parts.push(part);
  }
  return parts.filter((p) => /[a-z\u0C00-\u0C7F]{2}/.test(p)).map(readListLine);
}

export function welcome(lang: Lang = "en"): Reply {
  return {
    text: translate(lang, "Hi! I'm Pakkinti AI 👋 Tell me what you're cooking or what you need, and I'll fill your cart. You can type, or tap the mic and speak."),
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

  const greeting = /^(hi|hello|hey|namaste|namaskaram|help|what can you do)\b/.test(t);
  if (!greeting && !allProducts().length) return { text: tr("We're filling our shelves. Products are coming soon.") };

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
    if (!deals.length) return { text: tr("There are no deals today."), chips: CHIPS_START };
    return {
      text: tr("Today's best deals, up to {n}% off:", { n: discountOf(deals[0]) }),
      picks: deals.map((p) => ({ id: p.id, qty: 1, note: `${discountOf(p)}% ${tr("off")}` })),
      actions: ["add-all"],
      chips: ["Use coupon codes", "Weekly groceries under ₹800"],
    };
  }
  if (/\b(coupon|code|promo)\b/.test(t)) {
    if (!COUPONS.length) return { text: tr("There are no offers right now."), chips: CHIPS_START };
    return { text: tr("Coupon codes you can use at checkout: WELCOME100 (₹100 off on ₹499+), VUYYURU50 (₹50 off on ₹249+), FRESH10 (10% off up to ₹75) and FREEDEL (free delivery)."), chips: CHIPS_START };
  }

  // Help / greeting
  if (greeting) return welcome(lang);
  if (/\b(dinner|lunch|cook|idea|ideas|what should i)\b/.test(t) && !findRecipe(t)) {
    return { text: tr("Here are a few ideas. Tap one and I'll add everything you need:"), chips: ["Chicken biryani for 4", "Sambar and rice", "Paneer butter masala", "Egg curry", "Veg biryani for 3"] };
  }

  // "Make it for 6", "Under ₹500": a change to the dish asked for just before.
  const change = ctx.about && /^(make it |now |and |ok )*(for \S+( people)?|(under|below|within) \S+)$/.test(t) && !findRecipe(t) ? ctx.about : null;
  const budget = parseBudget(t) ?? change?.budget ?? null;

  // Recipe or basket (a comma or line separated list is always treated as a list)
  const looksLikeList = /,|\n/.test(t);
  const recipe = change ? (RECIPES.find((r) => r.name === change.name) ?? null) : looksLikeList ? null : findRecipe(t);
  if (recipe) {
    const people = parsePeople(t) ?? change?.people ?? recipe.serves ?? 4;
    let picks = recipePicks(recipe, people);
    const lacking = recipe.lines.filter((l) => !l.optional && !byGroup(l.group)).map((l) => tr(itemName(l.group)));
    if (!picks.length) return { text: tr("We don't have the items for {name} yet. They are coming soon.", { name: tr(recipe.name) }), chips: CHIPS_START };
    let dropped: string[] = [];
    if (budget) ({ picks, dropped } = fitBudget(picks, budget));
    const name = tr(recipe.name);
    const serving = /weekly|monthly|kit|essentials|snacks|pack|coolers/i.test(recipe.name)
      ? name
      : tr("{name} for {n}", { name, n: people });
    let text = lacking.length
      ? tr("{what}: here's what our shop has, ₹{total}.", { what: serving, total: price(picks) })
      : tr("{what}: here's everything you need, ₹{total}.", { what: serving, total: price(picks) });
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
      skipped:
        dropped.length || lacking.length
          ? [...lacking.map((name) => tr("{name} (not in our shop yet)", { name })), ...dropped.map((d) => tr("{name} (left out to fit budget)", { name: tr(d) }))]
          : undefined,
      actions: ["add-all", "checkout"],
      chips: ["Place my order", "Make it for 6", "Under ₹500"],
      about: { name: recipe.name, people, budget },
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
