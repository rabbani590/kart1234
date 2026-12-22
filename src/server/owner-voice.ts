// Voice commands in the Partner app. Two steps, so nothing changes by mistake:
//   planVoice   what was said -> an answer, or a change to confirm (nothing is saved)
//   runVoice    the change the owner confirmed (maybe corrected) -> done, and written down
// Both work only on the logged-in owner's own store, through the same functions and the same
// rules (owner-powers.ts) as the buttons in the app. The words are read by src/lib/owner-voice.ts.
import { products as commonProducts } from "@/lib/data/products";
import { findItems, inBase, readCommand, readSize, sizeText, type Found, type Intent, type Measure, type Period, type Which } from "@/lib/owner-voice";
import { kindInfo } from "@/lib/shops";
import type { Product } from "@/lib/types";
import { addProduct, editProduct } from "./admin-catalog";
import { catalog } from "./catalog";
import { getStore, newId } from "./db";
import { ApiError, int, str } from "./http";
import { setOrderStatus, storeCancelOrder, storeOrders } from "./orders";
import type { OwnerSession } from "./owner";
import { isMainShop, mainShopOnly, onlyAllowed, OWNER_PRODUCT_FIELDS, SHOP_PRODUCT_FIELDS } from "./owner-powers";
import { istDay, sales, storeStatus, updateStock } from "./owner-shop";
import { updateSettings } from "./settings";
import { addShopItem, addShopSection, editShopItem, listShopItems, localShop } from "./shop-items";
import { setStoreClosed } from "./stores";

export type VoiceAction =
  | { type: "add-item"; name: string; unit: string; price: number | null; stock?: number | null; available?: boolean; section?: string; veg?: boolean | null; rx?: boolean | null; brand?: string; category?: string; subcategory?: string; icon?: string }
  | { type: "price"; productId: number; price: number; mrp?: number }
  | { type: "stock-set"; productId: number; qty: number | null }
  | { type: "stock-add"; productId: number; add: number }
  | { type: "available"; productId: number; on: boolean }
  | { type: "accept" | "preparing" | "ready"; orderIds: string[] }
  | { type: "reject"; orderId: string; reason: string }
  | { type: "add-section"; name: string }
  | { type: "store-open"; open: boolean };

type Item = Product & { stock: number; counted: boolean; available: boolean };
type Now = { name: string; unit: string; icon: string; price: number; mrp: number; stock: number; counted: boolean };
/** One thing the owner can confirm. Several choices: the words fit more than one item. */
export type VoiceChoice = { title: string; detail?: string; warning?: string; now?: Now; action: VoiceAction };
type ApiOrder = Awaited<ReturnType<typeof storeOrders>>["orders"][number];
export type VoicePlan = {
  kind: "answer" | "confirm" | "unknown";
  heard: string;
  say: string;
  choices?: VoiceChoice[];
  mustPick?: boolean; // no choice is clearly the right one
  orders?: ApiOrder[];
  items?: Now[];
  lines?: { k: string; v: string }[];
  sections?: string[]; // to pick from when adding an item
  categories?: { slug: string; name: string; icon: string; subcategories: string[] }[];
};

const MAX_CHOICES = 6;
const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const labelOf = (p: { name: string; unit: string }) => `${p.name} (${p.unit})`;
const stockText = (p: { stock: number; counted: boolean }) => (p.counted ? (p.stock > 0 ? `${p.stock} in stock` : "out of stock") : p.stock > 0 ? "available" : "sold out");
const nowOf = (p: Item): Now => ({ name: p.name, unit: p.unit, icon: p.icon, price: p.price, mrp: p.mrp, stock: p.stock, counted: p.counted });

async function itemsOf(o: OwnerSession): Promise<{ items: Item[]; sections: string[] }> {
  if (o.storeKind) {
    const { items, sections, kind } = await listShopItems(await localShop(o.storeId), { page: 1, limit: 1000 });
    return { items, sections: [...new Set([...sections, ...kind.sections])] };
  }
  const [{ products }, stock] = await Promise.all([catalog(), getStore().stock(undefined, o.storeId)]);
  return { items: products.map((p) => ({ ...p, stock: stock[p.id] ?? 0, counted: true, available: (stock[p.id] ?? 0) > 0 })), sections: [] };
}

// ---------- Step 1: understand ----------

/** `texts`: what the phone heard, its best guess first. The first one that makes sense is used. */
export async function planVoice(o: OwnerSession, body: Record<string, unknown>): Promise<VoicePlan> {
  const raw = Array.isArray(body.texts) ? body.texts : [body.text];
  const texts = raw.slice(0, 5).map((t) => str(t, "text", { max: 300 }));
  if (!texts.length) throw new ApiError(400, "missing_field", "text is required.");
  let first: VoicePlan | null = null;
  for (const heard of texts) {
    const p = { heard, ...(await plan(o, readCommand(heard))) };
    if (p.kind !== "unknown") return p;
    first ??= p;
  }
  return first!;
}

type Plan = Omit<VoicePlan, "heard">;
const answer = (say: string, more: Partial<Plan> = {}): Plan => ({ kind: "answer", say, ...more });
const unknown = (say: string): Plan => ({ kind: "unknown", say });
const confirm = (say: string, choices: VoiceChoice[], more: Partial<Plan> = {}): Plan => ({ kind: "confirm", say, choices, ...more });

async function plan(o: OwnerSession, it: Intent): Promise<Plan> {
  switch (it.do) {
    case "none":
      return unknown("I didn't understand that. Try saying it another way, or type it.");
    case "one-at-a-time":
      return unknown("Please say one item at a time.");
    case "orders":
      return showOrders(o, it.scope);
    case "order": {
      const found = await pickOrders(o, it.which, null);
      return found.length ? answer(`Order #${found[0].id}: ${orderLine(found[0])}.`, { orders: found.slice(0, 3) }) : unknown("I couldn't find that order.");
    }
    case "accept":
    case "preparing":
    case "ready":
      return moveOrder(o, it.do, it.which);
    case "reject":
      return rejectOrder(o, it.which, it.reason);
    case "sales":
      return showSales(o, it.period);
    case "best": {
      const r = await sales(DAYS[it.period], o.storeId);
      const top = r.topProducts.slice(0, 5);
      return top.length ? answer(`${top[0].name} sold the most ${WHEN[it.period]}: ${top[0].qty}.`, { lines: top.map((t) => ({ k: labelOf(t), v: `${t.qty} sold` })) }) : answer(`Nothing was sold ${WHEN[it.period]}.`);
    }
    case "low": {
      const { items } = await itemsOf(o);
      const low = items.filter((p) => (p.counted ? p.stock <= 5 : !p.available)).sort((a, b) => a.stock - b.stock);
      const out = low.filter((p) => p.stock <= 0).length;
      return answer(low.length ? `${plural(out, "item")} out of stock and ${low.length - out} running low.` : "Nothing is out of stock or running low.", { items: low.slice(0, 20).map(nowOf) });
    }
    case "store": {
      const st = await storeStatus(o.storeId);
      if (st.open === it.open) return answer(it.open ? "The store is already open." : "The store is already closed.");
      if (it.open && st.closedBy === "hours") return answer(`The store is outside its opening hours. It opens at ${st.opensAt}. You can change the hours under More.`);
      if (it.open && st.closedBy === "admin" && !isMainShop(o.storeId)) return answer("The Pakkinti Basket admin has closed all stores for now.");
      const warning = it.open ? undefined : isMainShop(o.storeId) ? "Every Pakkinti Basket store closes, not only this one." : "Customers can't order until you open it again.";
      return confirm(it.open ? "Open the store?" : "Close the store?", [{ title: it.open ? "Open the store" : "Close the store", warning, action: { type: "store-open", open: it.open } }]);
    }
    case "section": {
      if (!o.storeKind) return answer("Only the Pakkinti Basket admin adds categories, because every store shares them.");
      const { sections } = await itemsOf(o);
      const same = sections.find((s) => s.toLowerCase() === it.name.toLowerCase());
      if (same) return answer(`You already have the category ${same}.`);
      const name = capital(it.name);
      return confirm(`Create the category ${name}?`, [{ title: `New category: ${name}`, detail: "Customers see it once it has an item.", action: { type: "add-section", name } }]);
    }
    default:
      return itemPlan(o, it);
  }
}

// ----- Orders -----

const orderLine = (x: ApiOrder) => `${plural(x.lines.reduce((n, l) => n + l.qty, 0), "item")}, ${rs(x.total)}, ${STATUS_TEXT[x.storeStatus]}`;
const STATUS_TEXT = { new: "waiting for you to accept", accepted: "accepted", picking: "being prepared", packed: "ready", out: "out for delivery", delivered: "delivered", cancelled: "cancelled" } as const;

async function showOrders(o: OwnerSession, scope: Extract<Intent, { do: "orders" }>["scope"]): Promise<Plan> {
  if (scope === "new" || scope === "open") {
    const { orders, total } = await storeOrders({ status: scope, limit: 20, offset: 0, storeId: o.storeId });
    return answer(total ? `You have ${plural(total, scope === "new" ? "new order" : "open order")}.` : `There are no ${scope} orders right now.`, { orders });
  }
  const { orders, total } = await storeOrders({ since: istDay(Date.now()), limit: 200, offset: 0, storeId: o.storeId });
  const is = (...s: string[]) => orders.filter((x) => s.includes(x.storeStatus));
  if (scope === "done") return answer(`${plural(is("delivered").length, "order")} completed today.`, { orders: is("delivered").slice(0, 20) });
  if (scope === "cancelled") return answer(`${plural(is("cancelled").length, "order")} cancelled today.`, { orders: is("cancelled").slice(0, 20) });
  if (!total) return answer("No orders yet today.");
  const parts = [`${is("new").length} new`, `${is("accepted", "picking", "packed", "out").length} in progress`, `${is("delivered").length} completed`, `${is("cancelled").length} cancelled`].filter((x) => !x.startsWith("0 "));
  return answer(`You received ${plural(total, "order")} today: ${parts.join(", ")}.`, { orders: orders.slice(0, 20) });
}

/** The orders the owner may mean, best guess first. status: only orders that far along. */
async function pickOrders(o: OwnerSession, which: Which, status: string[] | null): Promise<ApiOrder[]> {
  const { orders } = await storeOrders({ ...(status ? { status: "open" } : {}), limit: 200, offset: 0, storeId: o.storeId });
  const list = orders.filter((x) => !status || status.includes(x.storeStatus)).sort((a, b) => b.placedAt - a.placedAt);
  if (typeof which === "object") return list.filter((x) => x.id.replace(/\D/g, "").endsWith(which.digits));
  return which === "oldest" ? list.reverse() : list;
}

const MOVES = {
  accept: { from: ["new"], verb: "Accept", none: "There are no new orders to accept." },
  preparing: { from: ["accepted"], verb: "Start preparing", none: "There is no accepted order to start." },
  ready: { from: ["accepted", "picking"], verb: "Mark ready", none: "There is no order being prepared." },
} as const;

async function moveOrder(o: OwnerSession, type: keyof typeof MOVES, which: Which): Promise<Plan> {
  const { from, verb, none } = MOVES[type];
  const list = await pickOrders(o, which, [...from]);
  if (!list.length) {
    if (typeof which !== "object") return answer(none);
    const [other] = await pickOrders(o, which, null);
    return other ? answer(`Order #${other.id} is already ${STATUS_TEXT[other.storeStatus]}.`, { orders: [other] }) : unknown(`I couldn't find an order ending in ${which.digits}.`);
  }
  if (which === "all" && list.length > 1) return confirm(`${verb} ${plural(list.length, "order")}?`, [{ title: `${verb}: ${plural(list.length, "order")}`, detail: list.map((x) => `#${x.id}`).join(", "), action: { type, orderIds: list.map((x) => x.id) } }]);
  const choices = list.slice(0, MAX_CHOICES).map((x): VoiceChoice => ({ title: `${verb}: #${x.id}`, detail: orderLine(x), action: { type, orderIds: [x.id] } }));
  const unsure = which === "any" && list.length > 1;
  return confirm(unsure ? `Which order?` : `${verb} order #${list[0].id}, ${orderLine(list[0]).split(", ").slice(0, 2).join(", ")}?`, choices, { mustPick: unsure });
}

async function rejectOrder(o: OwnerSession, which: Which, reason: string): Promise<Plan> {
  if (which === "all") return answer("Orders are rejected one at a time, because each customer gets a reason. Which one?");
  const list = await pickOrders(o, which, ["new", "accepted", "picking", "packed"]);
  if (!list.length) return typeof which === "object" ? unknown(`I couldn't find an open order ending in ${which.digits}.`) : answer("There is no order to reject.");
  const unsure = which === "any" && list.length > 1;
  return confirm(
    unsure ? "Which order do you want to reject?" : `Reject order #${list[0].id}? The customer is told, and gets back what they paid.`,
    list.slice(0, MAX_CHOICES).map((x) => ({ title: `Reject: #${x.id}`, detail: orderLine(x), warning: "This can't be undone.", action: { type: "reject", orderId: x.id, reason: capital(reason) } })),
    { mustPick: unsure },
  );
}

// ----- Sales -----

const DAYS: Record<Period, number> = { today: 1, yesterday: 2, week: 7, month: 30 };
const WHEN: Record<Period, string> = { today: "today", yesterday: "since yesterday", week: "in the last 7 days", month: "in the last 30 days" };

async function showSales(o: OwnerSession, period: Period): Promise<Plan> {
  const r = await sales(DAYS[period], o.storeId);
  if (period === "yesterday") {
    const d = r.byDay[0];
    return answer(d.orders ? `Yesterday you sold ${rs(d.sales)} in ${plural(d.orders, "order")}.` : "There were no sales yesterday.");
  }
  if (!r.orders) return answer(`No sales ${WHEN[period]}.`);
  const lines = [{ k: "Sales", v: rs(r.sales) }, { k: "Orders", v: String(r.orders) }, { k: "Average order", v: rs(r.averageOrder) }, ...(r.cancelled ? [{ k: "Cancelled", v: String(r.cancelled) }] : []), ...(r.refunds ? [{ k: "Refunds", v: rs(r.refunds) }] : [])];
  return answer(`${capital(WHEN[period])} you sold ${rs(r.sales)} in ${plural(r.orders, "order")}.`, { lines });
}

// ----- Items -----

type ItemIntent = Extract<Intent, { item: string }>;

/** The same size, whatever way it is written: "1000 g" and "1 kg". */
const sameSize = (unit: string, m: Measure) => {
  const a = readSize(unit);
  const b = inBase(m);
  return a ? a.n === b.n && a.base === b.base : unit.toLowerCase() === sizeText(m).toLowerCase();
};

/** Drops weak guesses when better ones are there, and sizes that weren't asked for. */
function shortlist(found: Found<Item>[], size?: Measure) {
  const best = found[0]?.score ?? 0;
  let list = found.filter((f) => f.score >= Math.max(0.5, best - 0.2));
  if (list.some((f) => f.exact)) list = list.filter((f) => f.exact);
  const sized = size ? list.filter((f) => sameSize(f.p.unit, size)) : [];
  if (sized.length) list = sized;
  return { list, sure: list.length === 1 && best >= 0.75 };
}

async function itemPlan(o: OwnerSession, it: ItemIntent): Promise<Plan> {
  if (!it.item) return unknown("Which item? Say its name too, for example “tomato price 40”.");
  const { items, sections } = await itemsOf(o);
  const found = findItems(it.item, items);
  if (it.do === "add" && it.price !== undefined) return addPlan(o, it, found, sections);
  const { list, sure } = shortlist(found, it.size);
  if (it.do === "add") {
    // No price said. A number after an item we have is its new price, or more stock.
    if (list.length && list[0].score >= 0.75 && it.maybe !== undefined) return itemPlan(o, { do: "number", item: it.item, ...(it.size ? { size: it.size } : {}), value: it.maybe });
    if (list.some((f) => f.exact)) return answer(`${labelOf(list[0].p)} is already on your list.`, { items: list.slice(0, MAX_CHOICES).map((f) => nowOf(f.p)) });
    return addPlan(o, { ...it, price: it.maybe }, found, sections);
  }
  if (!list.length) return unknown(`I couldn't find “${it.item}” on your list.`);

  const choose = (say: (p: Item) => string, make: (p: Item) => VoiceChoice | VoiceChoice[] | null, ask = "Which one?"): Plan => {
    const choices = list.slice(0, MAX_CHOICES).flatMap((f) => make(f.p) ?? []);
    if (!choices.length) return answer(`${labelOf(list[0].p)}: ${rs(list[0].p.price)}, ${stockText(list[0].p)}.`, { items: list.slice(0, MAX_CHOICES).map((f) => nowOf(f.p)) });
    return sure && choices.length === 1 ? confirm(say(list[0].p), choices) : confirm(ask, choices, { mustPick: true });
  };

  switch (it.do) {
    case "ask":
      return answer(`${labelOf(list[0].p)} costs ${rs(list[0].p.price)}, ${stockText(list[0].p)}.`, { items: list.slice(0, MAX_CHOICES).map((f) => nowOf(f.p)) });
    case "remove":
      return choose((p) => `I can't delete items by voice. Mark ${p.name} as sold out instead?`, (p) => (p.stock > 0 ? offChoice(p) : null), "I can't delete items by voice. Mark one as sold out instead?");
    case "available":
      if (!it.on) return choose((p) => `Mark ${labelOf(p)} as out of stock?`, (p) => (p.stock > 0 ? offChoice(p) : null));
      return choose(
        (p) => (p.counted ? `How many ${labelOf(p)} do you have?` : `Mark ${labelOf(p)} as available?`),
        (p) => (p.stock > 0 ? null : p.counted ? { title: `In stock again: ${labelOf(p)}`, now: nowOf(p), action: { type: "stock-set", productId: p.id, qty: null } } : { title: `Available again: ${labelOf(p)}`, now: nowOf(p), action: { type: "available", productId: p.id, on: true } }),
      );
    case "stock":
      return choose((p) => stockSay(p, stockAction(p, it)), (p) => stockChoice(p, it));
    case "price": {
      if (!mayPrice(o)) return answer("The Pakkinti Basket admin sets the prices, because every store shares them.");
      return choose((p) => `Change ${labelOf(p)} from ${rs(p.price)} to ${rs(priceFor(p, it))}?`, (p) => priceChoice(p, it));
    }
    case "number": {
      const price = mayPrice(o) ? list.slice(0, MAX_CHOICES).flatMap((f) => priceChoice(f.p, { to: it.value })) : [];
      const stock = list.slice(0, MAX_CHOICES).flatMap((f) => (f.p.counted ? stockChoice(f.p, { to: it.value }) : []));
      const choices = o.storeKind === "restaurant" ? [...price, ...stock] : [...stock, ...price];
      return choices.length ? confirm(`${capital(it.item)} ${it.value}: is that the price or the stock?`, choices.slice(0, MAX_CHOICES + 2), { mustPick: choices.length > 1 }) : unknown("Say “price” or “stock” with the number.");
    }
  }
}

const offChoice = (p: Item): VoiceChoice => ({ title: `${p.counted ? "Out of stock" : "Sold out"}: ${labelOf(p)}`, detail: `Now ${stockText(p)}`, now: nowOf(p), action: { type: "available", productId: p.id, on: false } });

type StockWish = { to?: number; by?: number; size?: Measure };
function stockAction(p: Item, w: StockWish): Extract<VoiceAction, { type: "stock-set" | "stock-add" }> {
  // "10 kg tomato" of a 500 g pack is 20 packs; "5 kg rice" of a 5 kg bag is one.
  const pack = readSize(p.unit);
  const said = w.size ? inBase(w.size) : null;
  const packs = pack && said && pack.base === said.base && said.n % pack.n === 0 ? said.n / pack.n : 1;
  return w.to !== undefined ? { type: "stock-set", productId: p.id, qty: w.to } : { type: "stock-add", productId: p.id, add: (w.by ?? 1) * packs };
}
const afterStock = (p: Item, a: ReturnType<typeof stockAction>) => (a.type === "stock-set" ? (a.qty ?? 0) : Math.max(0, p.stock + a.add));
function stockSay(p: Item, a: ReturnType<typeof stockAction>) {
  if (!p.counted) return `Start counting ${labelOf(p)}?`;
  if (a.type === "stock-set") return `Set ${labelOf(p)} to ${a.qty} in stock?`;
  return a.add < 0 ? `Take ${-a.add} off ${labelOf(p)}?` : `Add ${a.add} to ${labelOf(p)}?`;
}
function stockChoice(p: Item, w: StockWish): VoiceChoice {
  const a = stockAction(p, w);
  if (!p.counted) {
    // Sold with a switch: adding to "available" means nothing, so the count starts here.
    const qty = a.type === "stock-set" ? a.qty : Math.max(0, a.add);
    return { title: `Stock: ${labelOf(p)}`, detail: `Now ${stockText(p)}, not counted → ${qty} in stock`, warning: "Each order will take away from this count.", now: nowOf(p), action: { type: "stock-set", productId: p.id, qty } };
  }
  return { title: `Stock: ${labelOf(p)}`, detail: `${p.stock} → ${afterStock(p, a)}`, now: nowOf(p), action: a };
}

const mayPrice = (o: OwnerSession) => !!o.storeKind || isMainShop(o.storeId) || SHOP_PRODUCT_FIELDS.includes("price");
type PriceWish = { to?: number; by?: number; percent?: number; per?: Measure };
function priceFor(p: Item, w: PriceWish): number {
  if (w.by !== undefined) return Math.max(1, p.price + w.by);
  if (w.percent !== undefined) return Math.max(1, Math.round(p.price * (1 + w.percent / 100)));
  // "₹40 per kg" for a 500 g pack is ₹20.
  const pack = readSize(p.unit);
  const per = w.per ? inBase(w.per) : null;
  return Math.max(1, Math.round(pack && per && pack.base === per.base ? (w.to! * pack.n) / per.n : w.to!));
}
function priceChoice(p: Item, w: PriceWish): VoiceChoice {
  const price = priceFor(p, w);
  const perText = w.per && price !== w.to ? ` (${rs(w.to!)} per ${sizeText(w.per).replace(/^1 /, "")})` : "";
  const warning = price > p.mrp && p.mrp !== p.price ? `This is more than the MRP of ${rs(p.mrp)}.` : price >= p.price * 3 || price * 3 <= p.price ? "This is a big change. Please check the number." : undefined;
  return { title: `Price: ${labelOf(p)}`, detail: `${rs(p.price)} → ${rs(price)}${perText}`, warning, now: nowOf(p), action: { type: "price", productId: p.id, price } };
}

// ----- A new item -----

const NON_VEG = /\b(?:chicken|mutton|fish|prawns?|eggs?|keema|kheema|crab|liver|beef|pork|lamb|meat|seafood|royyala|chepala|kodi)\b/i;
const DISH_SECTIONS: [RegExp, string][] = [
  [/\b(?:biryani|biriyani|rice|pulao|pulav)\b/i, "Biryani & rice"], [/\b(?:thali|meals?)\b/i, "Meals"],
  [/\b(?:dosa|dosai|idli|idly|vada|upma|poori|puri|pesarattu|uttapam|bonda|pongal)\b/i, "Tiffins"], [/\b(?:naan|roti|chapati|paratha|parota|kulcha|pulka)\b/i, "Breads"],
  [/\b(?:juice|lassi|tea|chai|coffee|soda|shake|buttermilk|water|coke|cola|sharbat)\b/i, "Drinks"], [/\b(?:65|tikka|manchurian|kebab|kabab|lollipop|tandoori|pakoda|pakodi|soup|starter)\b/i, "Starters"],
  [/\b(?:gulab|jamun|halwa|kheer|payasam|laddu|sweet|ice cream)\b/i, "Sweets"], [/\b(?:curry|masala|dal|korma|fry|koora)\b/i, "Curries"],
];

function guessSection(kind: string, name: string, asked: string | undefined, sections: string[], like: Found<Item>[]): string {
  if (asked) return sections.find((s) => s.toLowerCase() === asked.toLowerCase()) ?? findItems(asked, sections.map((s) => ({ name: s, brand: "", subcategory: "" })))[0]?.p.name ?? capital(asked);
  const dish = kind === "restaurant" ? DISH_SECTIONS.find(([re, s]) => re.test(name) && sections.includes(s))?.[1] : undefined;
  if (dish) return dish;
  if (like[0]) return like[0].p.subcategory;
  const byName = sections.find((s) => findItems(name, [{ name: s, brand: "", subcategory: "" }]).length || findItems(s, [{ name, brand: "", subcategory: "" }]).length);
  if (byName) return byName;
  if (kind === "vegetables") {
    const shelf = findItems(name, commonProducts).find((f) => f.p.category === "fruits-vegetables")?.p.subcategory ?? "";
    const s = /fruit/i.test(shelf) ? "Fruits" : /leafy/i.test(shelf) ? "Leafy greens" : /vegetable/i.test(shelf) ? "Vegetables" : "";
    if (sections.includes(s)) return s;
  }
  return sections.length === 1 ? sections[0] : "";
}

async function addPlan(o: OwnerSession, it: Extract<Intent, { do: "add" }>, found: Found<Item>[], sections: string[]): Promise<Plan> {
  if (!it.item) return unknown("What is the item called? For example “add 1 litre milk for ₹60”.");
  const own = !!o.storeKind;
  const restaurant = o.storeKind === "restaurant";
  const unit = it.size ? sizeText(it.size) : restaurant ? "1 plate" : "";
  // Already on the list in this size: change that one, so the same thing isn't listed twice.
  const same = found.filter((f) => f.exact && (!it.size && !restaurant ? true : it.size ? sameSize(f.p.unit, it.size) : true));
  const prices = (list: Found<Item>[]) => (mayPrice(o) && it.price !== undefined ? list.filter((f) => f.p.price !== it.price).map((f) => priceChoice(f.p, { to: it.price })) : []);
  if (same.length) {
    const p = same[0].p;
    const change = prices(same);
    if (!change.length) return answer(`${labelOf(p)} is already on your list at ${rs(p.price)}.`, { items: [nowOf(p)] });
    return confirm(`${labelOf(p)} is already on your list. Change its price from ${rs(p.price)} to ${rs(it.price!)}?`, change, { mustPick: change.length > 1 });
  }
  if (!own && !isMainShop(o.storeId)) return answer("The Pakkinti Basket admin adds products, because every store shares them.");

  const name = capital(it.item);
  const action: VoiceAction = { type: "add-item", name, unit, price: it.price ?? null };
  const more: Partial<Plan> = {};
  if (own) {
    action.section = guessSection(o.storeKind!, name, it.section, sections, found);
    // Never guess "veg": a wrong green mark matters to people. The owner taps it.
    if (restaurant) action.veg = it.veg ?? (NON_VEG.test(name) ? false : /\bveg\b/i.test(name) && !/\bnon ?veg/i.test(name) ? true : null);
    if (o.storeKind === "medical") action.rx = null;
    if (restaurant && it.count === undefined) action.available = true;
    else action.stock = it.count ?? null;
    more.sections = [...new Set([...sections, ...(action.section ? [action.section] : [])])];
  } else {
    const { categories } = await catalog();
    const like = found[0]?.p ?? findItems(name, commonProducts)[0]?.p;
    const cat = categories.find((c) => c.slug === like?.category);
    Object.assign(action, { brand: "Local", category: cat?.slug ?? "", subcategory: cat && cat.subcategories.includes(like!.subcategory) ? like!.subcategory : "", stock: it.count ?? null });
    more.categories = categories.map(({ slug, name, icon, subcategories }) => ({ slug, name, icon, subcategories }));
  }
  // Close names in the same size may be the same thing said shorter ("milk" for "Full cream milk").
  const close = prices(found.filter((f) => f.score >= 0.95 && (!it.size || sameSize(f.p.unit, it.size)))).slice(0, 3);
  const choices: VoiceChoice[] = [{ title: `New item: ${name}${unit ? ` (${unit})` : ""}`, detail: it.price === undefined ? undefined : rs(it.price), action }, ...close];
  return confirm(close.length ? `Add ${name} as a new item, or change the price of one you have?` : `Add ${name}${unit ? `, ${unit},` : ""}${it.price === undefined ? "? What does it cost?" : ` for ${rs(it.price)}?`}`, choices, { ...more, mustPick: close.length > 0 });
}

// ---------- Step 2: do it, and write it down ----------

export type VoiceLogEntry = { id: string; at: number; by: string; heard: string; action: VoiceAction; say: string; status: "started" | "done" };
type Done = { say: string; undo?: VoiceAction };
type LogDoc = { entries: (VoiceLogEntry & { undo?: VoiceAction })[] };
const KEEP = 200;
const LOG = (storeId: string) => `voice_log:${storeId}`;

/** What voice commands changed in this store, newest first. */
export async function voiceLog(storeId: string): Promise<VoiceLogEntry[]> {
  const doc = await getStore().getDoc<LogDoc>(LOG(storeId));
  return (doc?.entries ?? []).filter((e) => e.status === "done").map(({ id, at, by, heard, action, say, status }) => ({ id, at, by, heard, action, say, status }));
}

/**
 * `requestId` is made up by the app for each confirmation. The same one twice (a lost answer, a
 * second tap) is done once: adding 20 to the stock must not add 40.
 */
export async function runVoice(o: OwnerSession, body: Record<string, unknown>): Promise<Done & { id: string }> {
  const requestId = str(body.requestId, "requestId", { max: 60, required: false }) || newId("vc");
  const heard = str(body.heard, "heard", { max: 300, required: false });
  if (!body.action || typeof body.action !== "object") throw new ApiError(400, "missing_field", "action is required.");
  const action = body.action as VoiceAction;
  if (JSON.stringify(action).length > 10_000) throw new ApiError(400, "bad_field", "action is too long.");
  const store = getStore();
  const before = await store.updateDoc<LogDoc, LogDoc["entries"][number] | null>(LOG(o.storeId), (cur) => {
    const entries = cur?.entries ?? [];
    const old = entries.find((e) => e.id === requestId) ?? null;
    if (old) return { value: { entries }, result: old };
    const entry = { id: requestId, at: Date.now(), by: o.name, heard, action, say: "", status: "started" as const };
    return { value: { entries: [entry, ...entries].slice(0, KEEP) }, result: null };
  });
  if (before?.status === "done") return { id: requestId, say: before.say, ...(before.undo ? { undo: before.undo } : {}) };
  if (before) throw new ApiError(409, "in_progress", "This is already being done. Check the list in a moment.");
  const settle = (change: (e: LogDoc["entries"][number]) => LogDoc["entries"][number] | null) =>
    store.updateDoc<LogDoc, void>(LOG(o.storeId), (cur) => ({ value: { entries: (cur?.entries ?? []).flatMap((e) => (e.id === requestId ? (change(e) ?? []) : [e])) }, result: undefined }));
  let done: Done & { action?: VoiceAction };
  try {
    done = await run(o, action);
  } catch (e) {
    await settle(() => null); // nothing changed, so there is nothing to remember
    throw e;
  }
  const { action: clean = action, ...result } = done;
  await settle((e) => ({ ...e, ...result, action: clean, status: "done" }));
  return { id: requestId, ...result };
}

/** The same limits as the Items and Stock screens (api/owner/products/[id]). */
async function changeItem(o: OwnerSession, id: number, fields: Record<string, unknown>) {
  if (o.storeKind) return editShopItem(await localShop(o.storeId), id, fields);
  return editProduct(id, onlyAllowed(fields, isMainShop(o.storeId) ? OWNER_PRODUCT_FIELDS : SHOP_PRODUCT_FIELDS), o.storeId);
}
async function ownItem(o: OwnerSession, id: unknown): Promise<Item> {
  const p = (await itemsOf(o)).items.find((x) => x.id === id);
  if (!p) throw new ApiError(404, "not_found", "That item is not on your list any more.");
  return p;
}

async function run(o: OwnerSession, a: VoiceAction): Promise<Done & { action?: VoiceAction }> {
  switch (a.type) {
    case "add-item": {
      const fields: Record<string, unknown> = Object.fromEntries(Object.entries(a).filter(([k, v]) => k !== "type" && v !== null && v !== undefined && v !== ""));
      if (!o.storeKind) mainShopOnly(o.storeId, "the product list");
      if (!o.storeKind) {
        // A shop's own list refuses the same name and size twice; the shared catalogue doesn't, so check here.
        const { items } = await itemsOf(o);
        const twin = items.find((p) => p.name.toLowerCase() === String(fields.name ?? "").trim().toLowerCase() && p.unit.toLowerCase() === String(fields.unit ?? "").trim().toLowerCase());
        if (twin) throw new ApiError(409, "exists", `${labelOf(twin)} is already on the list.`);
      }
      const p = o.storeKind ? await addShopItem(await localShop(o.storeId), fields) : await addProduct(fields);
      const waits = "pending" in p && p.pending ? " Customers see it once the Pakkinti Basket admin approves it." : "";
      return { say: `Added ${labelOf(p)} for ${rs(p.price)}.${waits}` };
    }
    case "price": {
      const old = await ownItem(o, a.productId);
      const p = await changeItem(o, old.id, { price: a.price, ...(a.mrp !== undefined ? { mrp: a.mrp } : {}) });
      return { say: `${labelOf(p)} now costs ${rs(p.price)}. It was ${rs(old.price)}.`, undo: { type: "price", productId: old.id, price: old.price, ...(p.mrp !== old.mrp ? { mrp: old.mrp } : {}) } };
    }
    case "stock-set":
    case "stock-add": {
      const old = await ownItem(o, a.productId);
      const change = a.type === "stock-set" ? { qty: int(a.qty, "Stock", 0, 100_000) } : { add: int(a.add, "Stock", -100_000, 100_000) };
      let after: number;
      if (o.storeKind && a.type === "stock-set") after = (await changeItem(o, old.id, { stock: change.qty })).stock; // also remembers that it is counted now
      else after = (await updateStock({ items: [{ productId: old.id, ...change }] }, o.storeId))[0].stock;
      // Undone by the difference, so an order placed meanwhile still counts.
      const undo: VoiceAction = old.counted ? { type: "stock-add", productId: old.id, add: old.stock - after } : { type: "available", productId: old.id, on: old.available };
      return { say: `${labelOf(old)}: ${after} in stock now.`, ...(old.counted && old.stock === after ? {} : { undo }) };
    }
    case "available": {
      const old = await ownItem(o, a.productId);
      if (typeof a.on !== "boolean") throw new ApiError(400, "bad_field", "on must be true or false.");
      if (o.storeKind) await changeItem(o, old.id, { available: a.on });
      else if (a.on) throw new ApiError(400, "bad_field", "Say how many are in stock.");
      else await changeItem(o, old.id, { stock: 0 });
      const undo: VoiceAction | undefined = old.counted && old.stock > 0 ? { type: "stock-add", productId: old.id, add: old.stock } : !old.counted && old.available !== a.on ? { type: "available", productId: old.id, on: old.available } : undefined;
      return { say: `${labelOf(old)} is ${a.on ? "available again" : old.counted ? "out of stock" : "sold out"}.`, ...(undo ? { undo } : {}) };
    }
    case "accept":
    case "preparing":
    case "ready": {
      if (!Array.isArray(a.orderIds) || !a.orderIds.length || a.orderIds.length > 200 || a.orderIds.some((x) => typeof x !== "string")) throw new ApiError(400, "bad_field", "orderIds must be a list of orders.");
      const to = { accept: "accepted", preparing: "picking", ready: "packed" }[a.type];
      const moved: string[] = [];
      let problem: unknown;
      for (const id of a.orderIds) {
        try {
          await setOrderStatus(id, to, { id: "owner", role: "owner" }, o.storeId);
          moved.push(id);
        } catch (e) {
          problem = e; // cancelled meanwhile, for example: the others still go on
        }
      }
      if (!moved.length) throw problem;
      const word = { accept: "accepted", preparing: "being prepared", ready: "ready for pickup" }[a.type];
      const missed = a.orderIds.length - moved.length;
      return { say: `${moved.length === 1 ? `Order #${moved[0]} is` : `${moved.length} orders are`} ${word}.${missed ? ` ${plural(missed, "order")} had changed meanwhile, so please check.` : ""}`, action: { type: a.type, orderIds: moved } };
    }
    case "reject": {
      const order = await storeCancelOrder(str(a.orderId, "orderId", { max: 40 }), str(a.reason, "reason", { max: 120 }), o.storeId);
      return { say: `Order #${order.id} is rejected. The customer is told.` };
    }
    case "add-section": {
      const name = await addShopSection(await localShop(o.storeId), a.name);
      return { say: `The category ${name} is ready. Add an item to it, for example “add ${kindInfo(o.storeKind!)?.id === "restaurant" ? "lassi" : "soap"} for ₹40 in ${name}”.` };
    }
    case "store-open": {
      if (typeof a.open !== "boolean") throw new ApiError(400, "bad_field", "open must be true or false.");
      if (isMainShop(o.storeId)) await updateSettings({ forceClosed: !a.open });
      else await setStoreClosed(o.storeId, !a.open);
      const st = await storeStatus(o.storeId);
      return { say: st.open ? "The store is open." : a.open ? `The store opens at ${st.opensAt}.` : "The store is closed. Customers can't order until you open it.", undo: { type: "store-open", open: !a.open } };
    }
    default:
      throw new ApiError(400, "bad_action", "Unknown action.");
  }
}

// ---------- For the voice screen ----------

/** Examples to try, item names that help the phone hear them right, and what was done before. */
export async function voiceHome(o: OwnerSession) {
  const [{ items }, log] = await Promise.all([itemsOf(o), voiceLog(o.storeId)]);
  const some = items.find((p) => p.name.split(" ").length <= 2)?.name.replace(/\s*\(.*\)/, "").toLowerCase();
  const examples = [
    ...(o.storeKind === "restaurant"
      ? ["Add chicken biryani for ₹180", `Update ${some ?? "dosa"} price to ₹50`, `Mark ${some ?? "fried rice"} as unavailable`, "Create a new category called beverages"]
      : [...(o.storeKind || isMainShop(o.storeId) ? ["Add 1 litre milk for ₹60"] : []), ...(mayPrice(o) ? [`Update ${some ?? "tomato"} price to ₹40`] : []), `Mark ${some ?? "eggs"} as out of stock`, `Add 20 ${some ?? "tomatoes"} to stock`]),
    "Accept the latest order",
    "How many orders did I receive today?",
    "Show today's sales",
  ];
  return { examples, hints: [...new Set(items.map((p) => p.name.replace(/\s*\(.*\)/, "")))].slice(0, 100), log: log.slice(0, 50) };
}
