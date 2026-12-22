// Understands short spoken (or typed) admin commands in English or Telugu, e.g.
//   "tomato stock 50", "add 20 onion", "milk price 30", "accept all orders",
//   "టమాటా స్టాక్ 50", "ఉల్లిపాయ 20 కలుపు", "పాలు ధర 30".
import { te } from "@/lib/i18n/te";
import type { Product } from "@/lib/types";

export type VoiceAction =
  | { kind: "stock-set" | "stock-add" | "price"; productId: number; value: number; options: number[] }
  | { kind: "accept-all" }
  | { kind: "accept"; orderId: string } // the 6 digits, without the letters in front
  | { kind: "go"; href: string; label: string }
  | { kind: "unknown"; reason: string };

const TELUGU_WORDS: [RegExp, string][] = [
  [/స్టాక్|నిల్వ|సరుకు/g, " stock "],
  [/ధర|రేటు|వెల/g, " price "],
  [/కలుపు|జోడించు|యాడ్|పెంచు|వచ్చింది|వచ్చాయి/g, " add "],
  [/అన్ని|అన్నీ/g, " all "],
  [/ఆర్డర్లు|ఆర్డర్/g, " orders "],
  [/ఒప్పుకో|అంగీకరించు|యాక్సెప్ట్/g, " accept "],
  [/రూపాయలు|రూపాయి/g, " "],
];

// Everyday Telugu item words the catalogue names don't cover.
const TELUGU_ITEMS: [string, string][] = [
  ["పచ్చిమిర్చి", "green chilli"], ["టమాటాలు", "tomato"], ["టమాటా", "tomato"], ["టొమాటో", "tomato"],
  ["ఉల్లిపాయలు", "onion"], ["ఉల్లి", "onion"], ["బంగాళదుంప", "potato"], ["ఆలుగడ్డ", "potato"],
  ["పాలు", "milk"], ["గుడ్లు", "eggs"], ["అరటిపండ్లు", "banana"], ["అరటి", "banana"], ["బియ్యం", "rice"],
  ["నూనె", "oil"], ["పెరుగు", "curd"], ["చక్కెర", "sugar"], ["పంచదార", "sugar"], ["ఉప్పు", "salt"],
  ["కొత్తిమీర", "coriander"], ["క్యారెట్", "carrot"], ["ఆపిల్", "apple"], ["బ్రెడ్", "bread"],
  ["పప్పు", "dal"], ["పిండి", "atta"], ["వెన్న", "butter"], ["పనీర్", "paneer"], ["టీ", "tea"], ["కాఫీ", "coffee"],
];

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, hundred: 100,
};

// Telugu product names back to English, longest first so "తాజా పాలు" wins over "పాలు".
const TE_TO_EN = Object.entries(te)
  .filter(([en, tel]) => tel && en.length > 2)
  .map(([en, tel]) => [tel, en] as const)
  .sort((a, b) => b[0].length - a[0].length);

export function normalise(raw: string) {
  let s = raw.toLowerCase();
  s = s.replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0x0c66));
  for (const [tel, en] of TE_TO_EN) if (s.includes(tel)) s = s.split(tel).join(` ${en.toLowerCase()} `);
  for (const [re, en] of TELUGU_WORDS) s = s.replace(re, en);
  s = s.replace(/₹|\brs\b\.?|\brupees?\b/g, " ");
  for (const [tel, en] of TELUGU_ITEMS) s = s.split(tel).join(` ${en} `);
  s = s.replace(/\b[a-z]+\b/g, (w) => (w in NUMBER_WORDS ? String(NUMBER_WORDS[w]) : w));
  // Spoken numbers come as parts: "two hundred fifty" -> "2 100 50" -> 250, "twenty five" -> 25.
  s = s.replace(/\b(\d+) 100\b/g, (_, n) => String(Number(n) * 100));
  s = s.replace(/\b([2-9]0) ([1-9])\b/g, (_, t, u) => String(Number(t) + Number(u)));
  s = s.replace(/\b(\d*00) (\d{1,2})\b/g, (m, h, t) => (Number(h) >= 100 ? String(Number(h) + Number(t)) : m));
  return s.replace(/\s+/g, " ").trim();
}

const STOP = new Set(
  "set make change update to the of for is a an by add plus increase received came stock price rate units unit pieces piece pcs packets packet kg now please put as".split(" "),
);

const words = (s: string): string[] => s.toLowerCase().match(/[a-z]+/g) ?? [];

// Products whose names best match the spoken words, best first.
export function matchProducts(text: string, products: Product[]): Product[] {
  const said = words(text).filter((w) => !STOP.has(w) && w.length > 1);
  if (!said.length) return [];
  const scored = products
    .map((p) => {
      const name = words(`${p.name} ${p.brand}`);
      const sub = words(p.subcategory);
      let score = 0;
      for (const w of said) {
        if (name.includes(w)) score += 2;
        else if (w.length >= 3 && name.some((n) => n.length >= 3 && (n.startsWith(w) || w.startsWith(n)))) score += 1;
        if (sub.includes(w)) score += 0.5; // "milk" prefers the Milk shelf over Milk Rusk
      }
      return { p, score: score - name.length * 0.01 };
    })
    .filter((x) => x.score > 0.5)
    .sort((a, b) => b.score - a.score);
  return scored.map((x) => x.p);
}

const PAGES: [RegExp, string, string][] = [
  [/low stock|out of stock|restock/, "/admin/products?stock=low", "Low stock"],
  [/new orders?/, "/admin/orders?status=new", "New orders"],
  [/orders?/, "/admin/orders", "Orders"],
  [/billing|bill|counter/, "/admin/billing", "Counter billing"],
  [/report|sales/, "/admin/report", "Sales report"],
  [/categor/, "/admin/categories", "Categories"],
  [/add (a )?(new )?product|new product/, "/admin/products?add=1", "Add a product"],
  [/products?/, "/admin/products", "Products"],
  [/dashboard|home/, "/admin", "Dashboard"],
];

export function parseCommand(raw: string, products: Product[]): VoiceAction {
  const s = normalise(raw);
  if (!s) return { kind: "unknown", reason: "I didn't catch that." };

  if (/accept/.test(s)) {
    const id = s.replace(/\s/g, "").match(/(\d{6})/);
    if (id) return { kind: "accept", orderId: id[1] };
    if (/all|every|new/.test(s)) return { kind: "accept-all" };
  }

  const nums = s.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
  const isPrice = /price|rate|cost/.test(s);
  const isStock = /stock|units|pieces|packets|received|came/.test(s) || /\badd\b|\bplus\b|\bincrease\b/.test(s);

  if ((isPrice || isStock || nums.length) && !/^(open|show|go)/.test(s)) {
    const matches = matchProducts(s.replace(/\d+(\.\d+)?/g, " "), products);
    if (nums.length && matches.length) {
      const value = Math.round(nums[nums.length - 1]);
      const options = matches.slice(0, 4).map((p) => p.id);
      if (isPrice) return { kind: "price", productId: matches[0].id, value, options };
      const add = /\badd\b|\bplus\b|\bincrease\b|received|came/.test(s);
      return { kind: add ? "stock-add" : "stock-set", productId: matches[0].id, value, options };
    }
    if (nums.length && !matches.length) return { kind: "unknown", reason: `I couldn't find that product in "${raw}".` };
    if (!nums.length && (isPrice || isStock)) return { kind: "unknown", reason: "Say the number too, for example “tomato stock 50”." };
  }

  for (const [re, href, label] of PAGES) if (re.test(s)) return { kind: "go", href, label };
  return { kind: "unknown", reason: `I didn't understand "${raw}".` };
}
