// The monthly ration: a month's groceries for a number of people, within a budget, filled only
// with what the shop has in stock. Also used by the app (npm run sync in customer-app) and by the
// "Running low?" reminders, which count every brand of rice as rice.
import type { Product } from "@/lib/types";

/** Weight in grams or volume in ml (counted alike), or a number of pieces. */
export type Amount = { of: "w" | "pc"; n: number };

/** "5 kg", "4 x 100 g", "1 L", "12 pcs", "2 pcs (approx. 500 g)" (its weight); null when the pack doesn't say. */
export function packAmount(unit: string): Amount | null {
  const w = unit.match(/(?:(\d+)\s*[x×*]\s*)?(\d+(?:\.\d+)?)\s*(kgs?|g|gms?|grams?|l|ltrs?|litres?|liters?|ml)\b/i);
  if (w) return { of: "w", n: Number(w[1] ?? 1) * Number(w[2]) * (/^(k|l)/i.test(w[3]) ? 1000 : 1) };
  const c = unit.match(/^\s*(\d+)\s*([a-z]+)/i);
  return c ? { of: "pc", n: Number(c[1]) * (/^dozen/i.test(c[2]) ? 12 : 1) } : null;
}

export type Staple = {
  key: string;
  name: string; // English; Telugu in te-ration.ts
  icon: string;
  month: number; // grams or ml one person uses in a month: a usual amount, not a rule
  level: 1 | 2 | 3; // 1: must have. The budget is spent on these first.
  is: RegExp;
  not?: RegExp;
  piece?: number; // grams of one piece, for packs that only say "3 pcs"
};

// In the order the budget is spent. The amounts are our own estimate for an Andhra home; people change them on the page.
export const STAPLES: Staple[] = [
  { key: "rice", name: "Rice", icon: "🍚", month: 5000, level: 1, is: /\brice\b|biyyam|బియ్యం/i, not: /basmati|biryani|flour|bran|\boil\b|puffed|flattened|idli|dosa|brown|బాస్మతి|పిండి|noodle|papad/i },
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
  { key: "floor-cleaner", name: "Floor Cleaner", icon: "🧹", month: 250, level: 3, is: /floor cleaner|phenyl|phenol/i },
];

/** Which everyday need this product covers, whatever the brand. Only the name counts, so it works for past orders too. */
export const stapleOf = (name: string): Staple | undefined => STAPLES.find((s) => s.is.test(name) && !s.not?.test(name));

export const RATION_PEOPLE = [2, 4, 6];
const MAX_QTY = 20; // of one product in one order
const ENOUGH = 0.9; // a pack a little smaller than the month's need still counts as the full amount

type Item = Pick<Product, "id" | "name" | "unit" | "price">;
export type RationChoice<P> = { product: P; stock: number; amount: number };
export type RationLine<P> = { staple: Staple; product: P; qty: number; stock: number; less: boolean; choices: P[] };
export type Ration<P> = {
  lines: RationLine<P>[];
  athome: RationLine<P>[]; // unticked: already at home
  left: RationLine<P>[]; // in stock, but the budget is used up
  missing: Staple[]; // not in the shop now
  total: number;
};
export type RationWish = {
  people: number;
  budget: number | null;
  home?: string[]; // staples they still have at home
  must?: string[]; // taken even when it goes over the budget
  choose?: Record<string, number>; // staple -> the product they want for it
  qty?: Record<string, number>; // staple -> packs they typed
};

/** The cheapest pack and number of packs for this need, spending at most `max`; the most it can cover when that is not all. */
function best<P extends Item>(need: number, list: RationChoice<P>[], max: number) {
  let pick: { c: RationChoice<P>; qty: number; cost: number; covers: number } | null = null;
  for (const c of list) {
    const full = Math.max(1, Math.ceil((need * ENOUGH) / c.amount));
    const qty = Math.min(full, c.stock, MAX_QTY, Math.floor(max / c.product.price));
    if (qty < 1) continue;
    const covers = Math.min(1, (qty * c.amount) / need / ENOUGH);
    const x = { c, qty, cost: qty * c.product.price, covers };
    if (!pick || covers > pick.covers || (covers === pick.covers && (x.cost < pick.cost || (x.cost === pick.cost && c.amount > pick.c.amount)))) pick = x;
  }
  return pick;
}

export function makeRation<P extends Item>(products: P[], stockOf: (p: P) => number, wish: RationWish): Ration<P> {
  const { people, budget, home = [], must = [], choose = {}, qty: typed = {} } = wish;
  const found = new Map<string, RationChoice<P>[]>();
  for (const product of products) {
    const s = stapleOf(product.name);
    const a = s && packAmount(product.unit);
    const amount = !a ? 0 : a.of === "w" ? a.n : a.n * (s!.piece ?? 0);
    const stock = stockOf(product);
    if (s && amount > 0 && stock > 0 && product.price > 0) found.set(s.key, [...(found.get(s.key) ?? []), { product, stock, amount }]);
  }
  const need = (s: Staple) => s.month * people;
  const listOf = (s: Staple) => {
    const all = found.get(s.key) ?? [];
    const own = all.filter((c) => c.product.id === choose[s.key]);
    return own.length ? own : all;
  };
  const line = (s: Staple, x: NonNullable<ReturnType<typeof best<P>>>): RationLine<P> => {
    const qty = Math.min(typed[s.key] ?? x.qty, x.c.stock, MAX_QTY);
    return {
      staple: s, product: x.c.product, qty, stock: Math.min(x.c.stock, MAX_QTY),
      less: qty * x.c.amount < need(s) * ENOUGH,
      choices: (found.get(s.key) ?? []).map((c) => c.product).sort((a, b) => a.price - b.price),
    };
  };

  const have = STAPLES.filter((s) => found.has(s.key));
  const wanted = have.filter((s) => !home.includes(s.key));
  const taken = new Map<string, NonNullable<ReturnType<typeof best<P>>>>();
  let left = budget ?? Infinity;
  /** Takes `part` of the month's need, or swaps what was taken for more, when the money is there and it covers at least `atLeast` of the part. */
  const take = (s: Staple, part: number, atLeast: number, noLimit = false) => {
    const old = taken.get(s.key);
    const x = best(need(s) * part, listOf(s), noLimit ? Infinity : left + (old?.cost ?? 0));
    if (!x || x.covers < atLeast) return;
    if (old && x.qty * x.c.amount <= old.qty * old.c.amount) return;
    left += (old?.cost ?? 0) - x.cost;
    taken.set(s.key, x);
  };
  // What they typed or asked for comes first. Then half a month of the must-haves and of the usual things,
  // so that a small budget isn't all spent on rice; then the full amounts, and the extras with what is left.
  for (const s of wanted) if (must.includes(s.key) || typed[s.key]) take(s, 1, 0, true);
  const fixed = new Set(taken.keys());
  const rest = wanted.filter((s) => !fixed.has(s.key));
  for (const [key, x] of taken) if (typed[key]) left += x.cost - Math.min(typed[key], x.c.stock, MAX_QTY) * x.c.product.price;
  left = Math.max(0, left);
  const round = (level: Staple["level"], part: number, atLeast: number) => rest.forEach((s) => s.level === level && take(s, part, atLeast));
  round(1, 0.5, 0);
  round(2, 0.5, 0.5);
  round(1, 1, 0);
  round(2, 1, 0);
  round(3, 1, 0.5);

  const full = (list: Staple[]) => list.map((s) => line(s, best(need(s), listOf(s), Infinity)!));
  const lines = wanted.flatMap((s) => (taken.has(s.key) ? [line(s, taken.get(s.key)!)] : []));
  return {
    lines,
    athome: full(have.filter((s) => home.includes(s.key))),
    left: full(wanted.filter((s) => !taken.has(s.key))),
    missing: STAPLES.filter((s) => !found.has(s.key)),
    total: lines.reduce((n, l) => n + l.product.price * l.qty, 0),
  };
}
