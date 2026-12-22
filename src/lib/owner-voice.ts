// Reads what a store or restaurant owner said ("Update tomato price to ₹40 per kg") into what
// they want done. Rules only: no paid AI service, no network, and nothing is changed here.
// The server (src/server/owner-voice.ts) then finds the item or order and asks for confirmation.
//
// English, with the everyday Telugu words the admin's voice commands already know.
import { normalise } from "@/lib/admin/voice";
import { looseSpelling } from "@/lib/search/loose-spelling";

export type Period = "today" | "yesterday" | "week" | "month";
/** Which order: "any" = not said, otherwise the digits that were said. */
export type Which = "latest" | "oldest" | "all" | "any" | { digits: string };
export type OrderScope = "today" | "new" | "open" | "done" | "cancelled";
export type Measure = { n: number; unit: string }; // 5 kg, 500 ml, 6 pcs

export type Intent =
  | { do: "orders"; scope: OrderScope }
  | { do: "order"; which: Which }
  | { do: "accept" | "preparing" | "ready"; which: Which }
  | { do: "reject"; which: Which; reason: string }
  | { do: "sales" | "best"; period: Period }
  | { do: "low" }
  | { do: "store"; open: boolean }
  | { do: "section"; name: string }
  | { do: "available"; item: string; size?: Measure; on: boolean }
  | { do: "price"; item: string; size?: Measure; to?: number; by?: number; percent?: number; per?: Measure }
  | { do: "add"; item: string; size?: Measure; price?: number; count?: number; section?: string; veg?: boolean; maybe?: number }
  | { do: "stock"; item: string; size?: Measure; to?: number; by?: number }
  | { do: "number"; item: string; size?: Measure; value: number } // "dosa 50": a price or a count?
  | { do: "ask"; item: string; size?: Measure }
  | { do: "remove"; item: string; size?: Measure }
  | { do: "one-at-a-time" }
  | { do: "none" };

// ---------- Numbers and money ----------

const ONES: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/** "two hundred and fifty" -> 250, "one eighty" -> 180 (as prices are said in India), "2 thousand" -> 2000. */
export function spokenNumbers(s: string): string {
  const out: string[] = [];
  let total = 0;
  let cur: number | null = null;
  const flush = () => {
    if (cur !== null || total) out.push(String(total + (cur ?? 0)));
    total = 0;
    cur = null;
  };
  const words = s.split(/\s+/).filter(Boolean);
  words.forEach((w, i) => {
    const next = words[i + 1];
    if (w === "and" && cur !== null && cur >= 100 && cur % 100 === 0 && next && (next in ONES || next in TENS)) return;
    if ((w === "a" || w === "an") && (next === "hundred" || next === "thousand")) return;
    if (w === "hundred") {
      cur = (cur ?? 1) * 100;
    } else if (w === "thousand") {
      total += (cur ?? 1) * 1000;
      cur = null;
    } else if (w in TENS) {
      const v = TENS[w];
      if (cur === null) cur = v;
      else if (cur >= 100 && cur % 100 === 0) cur += v;
      else if (cur >= 1 && cur <= 9) cur = cur * 100 + v;
      else {
        flush();
        cur = v;
      }
    } else if (w in ONES) {
      const v = ONES[w];
      if (cur === null) cur = v;
      else if (v < 10 && cur % 100 >= 20 && cur % 10 === 0) cur += v;
      else if (cur >= 100 && cur % 100 === 0) cur += v;
      else {
        flush();
        cur = v;
      }
    } else if (/^\d+$/.test(w) && (next === "hundred" || next === "thousand")) {
      flush();
      cur = Number(w);
    } else {
      flush();
      out.push(w);
    }
  });
  flush();
  return out.join(" ");
}

const UNITS: [RegExp, string][] = [
  [/^(kgs?|kilos?|kilograms?|kilogrammes?)$/, "kg"], [/^(g|gms?|grams?|grammes?)$/, "g"], [/^(l|ltrs?|litres?|liters?)$/, "L"], [/^(ml|millilitres?|milliliters?)$/, "ml"],
  [/^(pcs?|pieces?|nos)$/, "pcs"], [/^dozens?$/, "dozen"], [/^(packs?|packets?|pkts?)$/, "pack"], [/^plates?$/, "plate"], [/^bottles?$/, "bottle"],
  [/^(box|boxes)$/, "box"], [/^(bunch|bunches)$/, "bunch"], [/^strips?$/, "strip"], [/^cups?$/, "cup"], [/^glass(es)?$/, "glass"], [/^bags?$/, "bag"], [/^slices?$/, "slice"],
];
const UNIT = "(?:kgs?|kilos?|kilogram(?:me)?s?|g|gms?|gram(?:me)?s?|l|ltrs?|lit(?:re|er)s?|ml|millilit(?:re|er)s?|pcs?|pieces?|nos|dozens?|packs?|packets?|pkts?|plates?|bottles?|box(?:es)?|bunch(?:es)?|strips?|cups?|glass(?:es)?|bags?|slices?)";
const unitName = (w: string) => UNITS.find(([re]) => re.test(w))?.[1] ?? w;

function measure(n: number, word: string): Measure {
  const unit = unitName(word);
  if (unit === "dozen") return { n: n * 12, unit: "pcs" };
  if (unit === "kg" && n < 1) return { n: Math.round(n * 1000), unit: "g" };
  if (unit === "L" && n < 1) return { n: Math.round(n * 1000), unit: "ml" };
  return { n, unit };
}

/** How a pack size is written on an item: "1 kg", "2 plates". */
export function sizeText(m: Measure): string {
  const many = m.n !== 1 && !["kg", "g", "L", "ml", "pcs"].includes(m.unit);
  return `${m.n} ${m.unit === "pcs" && m.n === 1 ? "pc" : m.unit}${many ? (/(x|ch|ss)$/.test(m.unit) ? "es" : "s") : ""}`;
}
/** Reads a written pack size back; grams and millilitres so that sizes can be compared. */
export function readSize(unit: string): { n: number; base: string } | null {
  const m = unit.toLowerCase().match(new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(${UNIT})\\b`));
  return m ? inBase(measure(Number(m[1]), m[2])) : null;
}
export const inBase = (m: Measure) => (m.unit === "kg" ? { n: m.n * 1000, base: "g" } : m.unit === "L" ? { n: m.n * 1000, base: "ml" } : { n: m.n, base: m.unit });

// Telugu command words; item names come from the dictionary in normalise().
const TELUGU: [RegExp, string][] = [
  [/అందుబాటులో లేదు|అందుబాటులో లేవు|స్టాక్ లేదు|స్టాక్ లేవు|అయిపోయింది|అయిపోయాయి/g, " out of stock "],
  [/రూపాయలకు|రూపాయలు|రూపాయల|రూపాయి/g, " rupees "], [/ఈ ?రోజు|నేటి/g, " today "], [/నిన్నటి|నిన్న/g, " yesterday "], [/అమ్మకాలు|అమ్మకం|సేల్స్/g, " sales "],
  [/ఎన్ని/g, " how many "], [/చూపించండి|చూపించు|చూపండి/g, " show "], [/చివరి|లేటెస్ట్/g, " latest "], [/కొత్త/g, " new "], [/మార్చండి|మార్చు/g, " change "],
  [/కిలోలు|కిలో|కేజీ|కేజి/g, " kg "], [/లీటర్లు|లీటర్|లీటరు/g, " litre "],
];

/** Lower case, numbers as digits, every price as "₹60". */
export function clean(raw: string): string {
  let s = raw.toLowerCase().replace(/[’']s\b/g, "s").replace(/[’'"“”!?।]/g, " ");
  if (/[\u0C00-\u0C7F]/.test(s)) {
    for (const [re, en] of TELUGU) s = s.replace(re, en);
    s = normalise(s.replace(/\brupees\b/g, " rupiya ")).replace(/\brupiya\b/g, "rupees").replace(/\bstock stock\b/g, "stock");
  }
  s = s.replace(/(\d),(?=\d{2,3}\b)/g, "$1").replace(/[,;:]/g, " ").replace(/\brs\./g, "rs ").replace(/\.(?!\d)/g, " ").replace(/(\d)\s*\/-/g, "$1 rupees ").replace(/\//g, " per ").replace(/-/g, " ");
  s = s.replace(/%/g, " percent ").replace(/₹/g, " ₹ ").replace(/(\d)(?=[a-z])/g, "$1 ").replace(/\s+/g, " ").trim();
  s = s.replace(/\b(\w+) and (?:a )?half (?=kg|kilo|lit)/g, (_, w) => `${(ONES[w] ?? Number(w)) || w}.5 `);
  s = s.replace(/\bhalf (?:a )?(?=kg|kilo|lit)/g, "0.5 ").replace(/\bquarter (?:of a )?(?=kg|kilo|lit)/g, "0.25 ");
  s = spokenNumbers(s);
  s = s.replace(/₹ ?(\d+(?:\.\d+)?)/g, "₹$1").replace(/\b(?:rs|inr|rupees?) ?(\d+(?:\.\d+)?)/g, "₹$1").replace(/(?<![₹\d.])(\d+(?:\.\d+)?) ?(?:rs|rupees?|rupaye|bucks|inr)\b/g, "₹$1");
  s = s.replace(/(₹\d+(?:\.\d+)?) (?:rs|rupees?|only)\b/g, "$1").replace(new RegExp(`(₹\\d+(?:\\.\\d+)?) (?=${UNIT}\\b)`, "g"), "$1 per "); // "forty rupees kilo"
  s = s.replace(/^(?:(?:hey|hi|hello|ok|okay|please|kindly|can you|could you|will you|i want to|i want you to|i need to|just|now|and|so)\s+)+/, "");
  return s.replace(/\b(?:please|kindly|for me|right now)\b/g, " ").replace(/\s+/g, " ").trim();
}

// ---------- Names ----------

const EDGE_START = /^(?:the|a|an|my|our|all|of|to|new|item|items|product|products|dish|dishes|menu|food|called|named|name|for|in|on|as|is|are|it|its|and|with|today|todays|stock|price|rate|cost|by|at|from|both)\s+/;
const EDGE_END = /\s+(?:the|a|an|my|our|of|to|item|items|product|products|dish|for|in|on|as|is|are|it|and|with|today|now|by|at|from|menu|list|stock|price|rate|cost|only|each|also|too|back|again|which|that|has|have|been|got)$/;
function itemName(s: string): string {
  let t = ` ${s} `.replace(/\s+/g, " ").trim();
  for (let i = 0; i < 12; i++) {
    const n = ` ${t}`.slice(1).replace(EDGE_START, "").replace(EDGE_END, "").trim();
    if (n === t) break;
    t = n;
  }
  return /^(?:the|a|an|all|it|item|items|product|products|stock|price|menu|this|that|new|of|to|for|in|on)$/.test(t) ? "" : t;
}

/** Takes the pack size out of a phrase: "1 litre milk" -> milk, 1 L. */
function takeSize(s: string): { rest: string; size?: Measure } {
  const re = new RegExp(`(?<![₹\\d.])\\b(\\d+(?:\\.\\d+)?) ?(${UNIT})\\b(?: of\\b)?`);
  const m = s.match(re);
  if (m) return { rest: s.replace(m[0], " "), size: measure(Number(m[1]), m[2]) };
  const half = s.match(/\b(half|full) plate\b/);
  return half ? { rest: s.replace(half[0], " "), size: { n: 1, unit: `${half[1]} plate` } } : { rest: s };
}
const named = (s: string) => {
  const { rest, size } = takeSize(s);
  return { item: itemName(rest), ...(size ? { size } : {}) };
};

// ---------- Reading a command ----------

const num = (s: string | undefined) => (s === undefined ? undefined : Math.round(Number(s)));
const PRICE_WORD = /\b(?:price|prices|rate|rates|cost|costs|mrp)\b/;
const NOT_UNIT = `(?:\\.\\d+)?(?![\\d.])(?! ?${UNIT}\\b)(?! percent)`;

function whichOrder(s: string): Which {
  const digits = s.match(/\d(?:[ \d]*\d)?/g)?.map((d) => d.replace(/ /g, "")).find((d) => d.length >= 3);
  if (digits) return { digits };
  if (/\b(?:all|every|each)\b/.test(s)) return "all";
  if (/\b(?:latest|last|newest|recent|new one|just came)\b/.test(s)) return "latest";
  if (/\b(?:first|oldest|next)\b/.test(s)) return "oldest";
  return "any";
}
function period(s: string): Period {
  if (/yesterday/.test(s)) return "yesterday";
  if (/month|30 days/.test(s)) return "month";
  if (/week|7 days/.test(s)) return "week";
  return "today";
}

export function readCommand(raw: string): Intent {
  const s = clean(raw);
  if (!s) return { do: "none" };
  const isOrder = /\border(?:s|ed)?\b/.test(s);
  const asks = /^(?:show|what|whats|which|how|tell|list|check|see|view|give me|any|is|are|do|does|did|have|display|open|get)\b/.test(s);

  // ----- Orders -----
  if (/\b(?:cancelled|canceled|rejected)\b/.test(s) && isOrder) return { do: "orders", scope: "cancelled" };
  if (/^(?:reject|cancel|decline|refuse)\b/.test(s) && (isOrder || /\d{3}|latest|last|it\b/.test(s))) {
    const [head, reason = ""] = s.split(/\b(?:because|reason|since)\b/);
    return { do: "reject", which: whichOrder(head), reason: reason.replace(/^\s*(?:is|of|that)\s+/, "").trim() };
  }
  if (/\baccept\b/.test(s) && !asks) return { do: "accept", which: whichOrder(s) };
  if (isOrder && !asks && /\b(?:ready|packed|prepared|done|completed?)\b/.test(s)) return { do: "ready", which: whichOrder(s) };
  if (isOrder && !asks && /\b(?:preparing|prepare|cooking|packing|picking|start)\b/.test(s) && !/taking/.test(s)) return { do: "preparing", which: whichOrder(s) };
  if (/\b(?:stop|pause) (?:taking |accepting |receiving )?(?:new )?orders?\b/.test(s)) return { do: "store", open: false };
  if (/\b(?:start|resume) (?:taking |accepting |receiving )?(?:new )?orders?\b/.test(s)) return { do: "store", open: true };
  if (isOrder && !PRICE_WORD.test(s)) {
    const which = whichOrder(s);
    if (typeof which === "object" || (which === "latest" && !/orders\b/.test(s))) return { do: "order", which };
    if (/\b(?:new|waiting)\b/.test(s)) return { do: "orders", scope: "new" };
    if (/\b(?:open|pending|active|running|current)\b/.test(s.replace(/^open\b/, ""))) return { do: "orders", scope: "open" };
    if (/\b(?:completed?|delivered|finished)\b/.test(s)) return { do: "orders", scope: "done" };
    return { do: "orders", scope: "today" };
  }

  // ----- Store open or closed, sales, lists -----
  const store = s.match(/^(?:(open|start|close|shut)(?: down| up)?) (?:the |my |our )?(?:store|shop|restaurant|hotel)\b/) ?? s.match(/^(?:the |my |our )?(?:store|shop|restaurant|hotel) (?:is )?(?:now )?(open|closed?)\b/);
  if (store) return { do: "store", open: /open|start/.test(store[1]) };
  if (/\b(?:best|top|most|highest) ?(?:sell|sold|popular|item|product|dish|order)|\bsell(?:s|ing)? (?:the )?most\b|\bpopular\b/.test(s)) return { do: "best", period: /today|yesterday|week|month/.test(s) ? period(s) : "week" };
  if (!PRICE_WORD.test(s) && /\b(?:sales?|revenue|turnover|income|earnings?|collection|business)\b|\bhow much (?:did|have|has) (?:i|we|the)\b|\bsold\b.*\bhow much\b/.test(s)) return { do: "sales", period: period(s) };
  const OFF = /\b(?:out of (?:the )?stock|not available|unavailable|not in stock|sold out|no stock|finished|stock over|(?:is|are) over|no more)\b/;
  if (asks && (/\b(?:low|less) (?:in |on )?stock\b|\brunning (?:low|out)\b/.test(s) || (OFF.test(s) && !itemName(s.replace(OFF, " ").replace(/^(?:show|what|whats|which|list|give me|tell me|tell|see|view|check|any)\b/, "").replace(/\b(?:is|are|me)\b/g, ""))))) return { do: "low" };
  if (/^low stock\b/.test(s)) return { do: "low" };

  // ----- A new section of the menu -----
  const V = "(?:create|add|make|start|new)";
  const sec =
    s.match(new RegExp(`^${V} (?:(?:a|an|the|new|food|menu|item) )*(?:category|section)(?: (?:called|named|name|as|for|is))* (.+)$`)) ??
    s.match(new RegExp(`^${V} (?:(?:a|an|the|new) )*((?:(?!\\b(?:in|under|to|for|category|section)\\b).)+) (?:category|section)$`));
  if (sec && !/₹|\d/.test(sec[1])) return { do: "section", name: sec[1].trim() };

  // ----- Items -----
  if ((s.match(/₹\d|\bfor \d/g) ?? []).length > 1) return { do: "one-at-a-time" };
  const adding = s.match(/^(?:add|create|insert|include|list|put|new|make)\b(.*)$/);
  const PRICE_AT = new RegExp(`₹(\\d+(?:\\.\\d+)?)|\\b(?:for|at|price|cost|costs|rate|costing)(?: is| of| to)? (\\d+)${NOT_UNIT}`);
  const cost = s.match(PRICE_AT);
  const priced = cost ? num(cost[1] ?? cost[2]) : undefined;
  const per = s.match(new RegExp(`\\b(?:per|each|a|an|one) (?:1 )?(${UNIT})\\b`));
  const perSize = per ? measure(1, per[1]) : undefined;
  const noPer = (t: string) => (per ? t.replace(per[0], " ") : t);

  if (adding && priced !== undefined && !/^(?:the )?(?:price|rate)\b/.test(adding[1].trim())) {
    let t = noPer(adding[1].replace(cost![0], " "));
    const extra: { count?: number; section?: string; veg?: boolean } = {};
    const count = t.match(/\b(?:with )?(?:stock|quantity)(?: of| is)? (\d+)\b|\b(?:with )?(\d+) (?:in|of) stock\b/);
    if (count) {
      extra.count = Number(count[1] ?? count[2]);
      t = t.replace(count[0], " ");
    }
    const under = t.match(/\b(?:in|under|to|into) (?:the |my )?((?:(?!\b(?:in|under|to|into)\b).)+?)(?: (?:category|section|menu|list))?\s*$/);
    if (under) {
      if (itemName(under[1]) && !/^(?:menu|list|stock|store|shop)$/.test(under[1].trim())) extra.section = under[1].trim();
      t = t.slice(0, under.index);
    }
    const veg = t.match(/\b(non ?veg(?:etarian)?|(?:pure )?veg(?:etarian)?)(?= item| dish|\s*$)|\bnon ?veg(?:etarian)?\b/);
    if (veg) {
      extra.veg = !/^non/.test(veg[0]);
      t = t.replace(veg[0], " ");
    }
    const { rest, size } = takeSize(t);
    // "add 6 eggs for 40": six pieces. "chicken 65" keeps its number.
    const lead = size ? null : rest.match(/^\s*(\d+) (?=[^\d\s])/);
    const s2 = size ?? (lead ? { n: Number(lead[1]), unit: "pcs" } : perSize);
    return { do: "add", item: itemName(lead ? rest.replace(lead[0], " ") : rest), price: priced, ...(s2 ? { size: s2 } : {}), ...extra };
  }

  const UP = /\b(?:increase|raise|hike)\b/;
  const DOWN = /\b(?:reduce|decrease|drop|cut|lower|minus)\b/;
  const change = /^(?:update|change|set|make|edit|modify|put|keep|increase|raise|hike|reduce|decrease|drop|cut|lower)\b/.test(s);
  const stockWord = /\b(?:stock|quantity|inventory)\b/.test(s);
  const to = s.match(new RegExp(`\\b(?:to|as|is|at|equals?|=) ₹?(\\d+)${NOT_UNIT}`));
  const by = s.match(/\bby ₹?(\d+(?:\.\d+)?)( percent)?/);

  if ((PRICE_WORD.test(s) || (change && !stockWord && (/₹\d/.test(s) || by || to))) && /\d/.test(s) && !/^(?:what|whats|how|tell|show|check)\b/.test(s)) {
    const strip = (t: string) => named(noPer(t).replace(/^(?:update|change|set|make|edit|modify|put|keep|increase|raise|hike|reduce|decrease|drop|cut|lower|add)\b/, " ").replace(new RegExp(PRICE_WORD, "g"), " ").replace(/\bnew\b/g, " "));
    if (by && (UP.test(s) || DOWN.test(s) || /\badd\b/.test(s)) && !to) {
      const sign = DOWN.test(s) ? -1 : 1;
      return { do: "price", ...strip(s.replace(by[0], " ")), ...(by[2] ? { percent: sign * Number(by[1]) } : { by: sign * Math.round(Number(by[1])) }) };
    }
    const all = [...s.matchAll(new RegExp(`(?<![\\d.])(\\d+)${NOT_UNIT}`, "g"))];
    const hit = s.match(/₹(\d+(?:\.\d+)?)/) ?? to ?? all[all.length - 1];
    if (hit) return { do: "price", ...strip(s.slice(0, hit.index) + " " + s.slice(hit.index! + hit[0].length)), to: num(hit[1]), ...(perSize ? { per: perSize } : {}) };
  }

  const CMD = /^(?:mark|set|make|update|change|put|show|turn|switch|keep|now)\b/;
  if (OFF.test(s) && !asks) return { do: "available", ...named(s.replace(OFF, " ").replace(CMD, " ")), on: false };
  const ON = /\b(?:back in stock|in stock|available(?: again)?|back on (?:the )?menu)\b/;
  if (ON.test(s) && !/\d/.test(s.replace(new RegExp(`\\d+(?:\\.\\d+)? ?${UNIT}\\b`), "")) && !asks) return { do: "available", ...named(s.replace(ON, " ").replace(CMD, " ")), on: true };

  if (asks) {
    const q = s
      .replace(/^(?:show|what|whats|which|how (?:many|much)|how|tell|list|check|see|view|give|is|are|do|does|did|have|display|open|get)\b/, " ")
      .replace(/\b(?:me|is|are|do|does|we|i|have|there|left|remaining|in stock|available|stock|price|rate|cost|costs|much|many|the|of|for|packets?|pieces?|packs?)\b/g, " ");
    const q2 = named(q);
    return q2.item ? { do: "ask", ...q2 } : { do: "none" };
  }

  const IN = /\b(?:add|added|plus|increase|raise|more|received|recieved|came|arrived|got|bought|new)\b/;
  const OUT = /\b(?:remove|reduce|decrease|minus|damaged|spoiled|spoilt|wasted|rotten|expired|less|lower|take out)\b/;
  if (/\d/.test(s) && (stockWord || IN.test(s) || OUT.test(s))) {
    const taken = takeSize(s);
    // "10 packets of milk" counts packets; "10 kg tomato" has to be turned into packets by the server.
    const loose = !!taken.size && ["g", "ml"].includes(inBase(taken.size).base);
    const rest = taken.size && !loose && !/\d/.test(taken.rest) ? s.replace(new RegExp(`(\\d+(?:\\.\\d+)?) ?${UNIT}\\b(?: of\\b)?`), taken.size.n + " ") : taken.rest;
    const size = rest === taken.rest ? taken.size : undefined;
    const n = rest.match(/\b(?:to|by|is|as) (\d+)\b/) ?? rest.match(/^(?:add|received|recieved|got|bought|remove|reduce|damaged|minus|plus|set)?\s*(\d+)\b/) ?? [...rest.matchAll(/\b(\d+)\b/g)].at(-1);
    const item = itemName(
      (n ? rest.slice(0, n.index) + " " + rest.slice(n.index! + n[0].length) : rest).replace(new RegExp(`${IN.source}|${OUT.source}|\\b(?:set|update|change|make|stock|quantity|inventory|units?|have|we|i)\\b`, "g"), " "),
    );
    const value = n ? Number(n[1]) : undefined;
    const absolute = /\bto \d/.test(rest) || !(IN.test(s) || OUT.test(s));
    // "add chicken biryani 180": a price for a new dish, or plates of one we have? The server knows the list.
    if (adding && !stockWord && value !== undefined && !size && /\d$/.test(s)) return { do: "add", item, maybe: value };
    if (value === undefined && !size) return { do: "none" };
    const sign = OUT.test(s) ? -1 : 1;
    return { do: "stock", item, ...(size ? { size } : {}), ...(value === undefined ? { by: sign } : absolute ? { to: value } : { by: sign * value }) };
  }
  if (/^(?:remove|delete|take off)\b/.test(s)) return { do: "remove", ...named(s.replace(/^(?:remove|delete|take off)\b/, " ").replace(/\bfrom (?:the |my )?(?:menu|list|shop|store)\b/, " ")) };
  if (adding) {
    const a = named(adding[1]);
    return a.item ? { do: "add", ...a } : { do: "none" };
  }

  const { rest, size } = takeSize(s);
  const last = rest.match(/₹?(\d+)\s*$/);
  if (last) {
    const item = itemName(rest.slice(0, last.index));
    if (item) return /₹/.test(last[0]) ? { do: "price", item, ...(size ? { size } : {}), to: Number(last[1]) } : { do: "number", item, ...(size ? { size } : {}), value: Number(last[1]) };
  }
  const item = itemName(rest);
  return item && item.split(" ").length <= 5 ? { do: "ask", item, ...(size ? { size } : {}) } : { do: "none" };
}

// ---------- Finding the item ----------

const stem = (w: string) => (w.length > 4 && w.endsWith("oes") ? w.slice(0, -2) : w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const tokens = (s: string) => (s.toLowerCase().match(/[\p{L}\p{M}]+|\d+/gu) ?? []).map(stem);

function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 2 || Math.min(a.length, b.length) < 4) return false;
  const max = Math.min(a.length, b.length) >= 8 ? 2 : 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] <= max;
}
function wordScore(said: string, w: string): number {
  if (said === w) return 1;
  if (/\d/.test(said) || /\d/.test(w)) return 0;
  const a = looseSpelling(said);
  const b = looseSpelling(w);
  if (a && a === b) return 0.95;
  if (said.length >= 3 && w.length >= 3 && (w.startsWith(said) || said.startsWith(w))) return 0.8;
  return near(a || said, b || w) ? 0.75 : 0;
}

export type Found<P> = { p: P; score: number; exact: boolean };
/** Items whose names fit the words said, best first. exact: the same name, give or take spelling. */
export function findItems<P extends { name: string; brand: string; subcategory: string }>(said: string, list: P[]): Found<P>[] {
  const want = tokens(said);
  if (!want.length) return [];
  const joined = looseSpelling(want.join("")) || want.join("");
  return list
    .map((p) => {
      const name = tokens(p.name);
      const more = tokens(p.brand);
      const nameJoined = looseSpelling(name.join("")) || name.join("");
      const best = want.map((w) => Math.max(0, ...name.map((n) => wordScore(w, n)), ...more.map((n) => wordScore(w, n) * 0.95)));
      let score = best.reduce((a, b) => a + b, 0) / want.length;
      if (joined.length >= 4 && (nameJoined === joined || (joined.length >= 5 && nameJoined.includes(joined)))) score = Math.max(score, 0.95);
      const exact = score >= 0.75 && name.length === want.length ? best.every((b) => b >= 0.75) : nameJoined === joined;
      const shelves = tokens(p.subcategory);
      const shelf = (0.03 * shelves.filter((t) => want.includes(t)).length) / (shelves.length || 1); // "milk" means the Milk shelf before milk biscuits
      return { p, score, exact, rank: score + (exact ? 0.1 : 0) + shelf - name.length * 0.005 };
    })
    .filter((x) => x.score >= 0.5)
    .sort((a, b) => b.rank - a.rank);
}
