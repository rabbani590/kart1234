// Many products at once: from an Excel or CSV file, cells pasted from a sheet, a typed list
// ("Chicken biryani half 120 full 220"), or a list of changes from the app's price screen.
// A row that matches a product changes it, any other row adds one. The same code answers the
// preview (dryRun) and the real save, and a row with a mistake never stops the others.
import { discountOf, readyList } from "@/lib/api";
import { findItems } from "@/lib/owner-voice";
import { suggestEmojis } from "@/lib/search/emoji-library";
import { isCounted, kindInfo, usualSize, type ShopItem } from "@/lib/shops";
import type { Product } from "@/lib/types";
import { checkPrice, newProduct, parseFields, withEdit, type FullFields } from "./admin-catalog";
import { addOwn, changeBranch, editIn } from "./branch-catalog";
import { branchesDoc, catalog, changeCatalog, EMPTY_BRANCH, storeCatalog, type BranchCatalog, type CatalogDoc, type ProductEdit } from "./catalog";
import { logChange, productChange } from "./changes";
import { getStore } from "./db";
import { ApiError, int } from "./http";
import { changeItems, itemChange, newItem, shopItems, type By, type ItemsDoc } from "./shop-items";
import { MAIN_STORE } from "./store/types";
import { isLocalShop, storeById, type LocalShop } from "./stores";
import { cells, fileRows, toCsv } from "./table";

const MAX_ROWS = 500;

type Body = Record<string, unknown>;
type Row = { row: number; body: Body; error?: string; note?: string };
export type BulkRow = { row: number; action: "add" | "update" | "same" | "error"; id?: number; name: string; unit: string; section?: string; price?: number; was?: number; veg?: boolean; sizes?: string; addons?: string; error?: string };

// ---------- Columns ----------

const COLUMNS: Record<string, string[]> = {
  id: ["id", "number", "product id", "item id"],
  name: ["name", "item", "item name", "product", "product name", "dish", "పేరు"],
  section: ["section", "group", "menu section", "type"],
  category: ["category"],
  subcategory: ["subcategory", "sub category", "kind"],
  brand: ["brand", "company"],
  unit: ["unit", "size", "pack", "pack size", "weight", "quantity"],
  price: ["price", "selling price", "sale price", "rate", "amount", "cost", "ధర"],
  mrp: ["mrp", "max price"],
  stock: ["stock", "qty", "in stock", "count"],
  available: ["available", "on sale"],
  veg: ["veg", "veg or non veg", "veg non veg", "food type"],
  rx: ["prescription", "rx", "prescription needed", "needs prescription"],
  sizes: ["sizes", "size prices", "portions"],
  addons: ["add ons", "addons", "extras", "toppings"],
  description: ["description", "about", "details"],
  icon: ["icon", "emoji", "picture"],
};
const headerField = (cell: string) => {
  const s = cell.toLowerCase().replace(/\(.*?\)|₹|rs\.?/g, " ").replace(/[^\p{L}\p{M}]+/gu, " ").trim();
  return Object.keys(COLUMNS).find((k) => COLUMNS[k].includes(s));
};

// ---------- Reading values ----------

const money = (v: string) => {
  const s = v.replace(/₹|rs\.?|inr|\/-|,|\s/gi, "");
  return /^\d+(\.\d+)?$/.test(s) ? Math.round(Number(s)) : NaN;
};
const whole = (v: string) => (/^\d+(\.0+)?$/.test(v.replace(/,/g, "")) ? Number(v.replace(/,/g, "")) : NaN);

function yesNo(v: string): boolean | undefined {
  const s = v.toLowerCase().trim();
  if (/^(yes|y|true|1|on|అవును)$/.test(s)) return true;
  if (/^(no|n|false|0|off|కాదు)$/.test(s)) return false;
  return undefined;
}
function vegOf(v: string): boolean | undefined {
  const s = v.toLowerCase().replace(/[^a-z]/g, "");
  if (/^(nonveg|nv|nonvegetarian|non|egg)$/.test(s) || v.includes("🔴")) return false;
  if (/^(veg|v|vegetarian|pureveg)$/.test(s) || v.includes("🟢")) return true;
  return yesNo(v);
}

const MEAT = /\b(chicken|mutton|eggs?|fish|prawns?|shrimp|crab|keema|kheema|lamb|beef|pork|kodi|koramenu|royyalu?|chepala?|mamsam|natukodi|omel?ette?|tikka chicken)\b|చికెన్|మటన్|చేప|రొయ్య|కోడి|గుడ్డు|ఎగ్/i;
const VEG = /\b(veg|vegetable|paneer|panneer|idli|idly|dosa|dosai|vada|wada|puri|poori|upma|pongal|chapathi?|chapati|roti|naan|parotta|curd|perugu|sambar|rasam|dal|pappu|gobi|aloo|mushroom|tea|coffee|milk|lassi|juice|soda|water|ice cream|gulab jamun|jalebi|laddu|mysore pak|kaja|raita|papad|jeera rice|lemon rice|pulihora|tomato rice)\b|పనీర్|ఇడ్లీ|దోశ|వడ|పెరుగు|పప్పు|టీ|కాఫీ/i;
/** From the name, only when it is plain. A dish marked wrongly matters to people, so any doubt asks the owner. */
export const vegFromName = (name: string): boolean | undefined => (MEAT.test(name) ? false : VEG.test(name) ? true : undefined);

/** "Half 120, Full 220" or "Half:120; Full:220" */
function options(v: string): { name: string; price: number }[] | null {
  const parts = v.split(/[;,|\n]+/).map((x) => x.trim()).filter(Boolean);
  const list = parts.map((p) => /^(.*?)[\s:=\-–+₹]*?(?:rs\.?\s*)?(\d+)(?:\.0+)?\s*(?:\/-)?$/i.exec(p)).map((m) => (m ? { name: m[1].replace(/[\s:=\-–+₹]+$/, "").trim(), price: Number(m[2]) } : null));
  return list.every((o) => o?.name) ? (list as { name: string; price: number }[]) : null;
}

// ---------- A typed list ----------

const SIZE_WORDS = "quarter|half|full|single|double|mini|small|medium|regular|large|big|family|jumbo|plate|హాఫ్|ఫుల్";
const SIZE_PAIR = new RegExp(`(^|[\\s,/(-])(${SIZE_WORDS})\\s*[-:=–]*\\s*(?:₹|rs\\.?)?\\s*(\\d+)(?:\\s*/-)?(?=[\\s,/)]|$)`, "gi");
const UNIT = /(?:^|\s)\(?(\d+(?:\.\d+)?\s*(?:kgs?|grams?|gms?|g|ltrs?|litres?|l|ml|pcs?|pieces?|plates?|packs?|packets?|dozen|bunch(?:es)?|tablets|strips?))\)?(?=\s|$|[-–:=])/i;

/** One line of a typed list; null for a blank line, a string for one without any number. */
function typedLine(line: string): Body | string | null {
  let s = line.replace(/^\s*(?:\d{1,3}\s*[.)](?=\s)|[-*•·>]+)\s*/, "").trim();
  if (!s) return null;
  if (!/\d/.test(s)) return s;
  const body: Body = {};
  const veg = /\b(non[\s-]?veg|nv)\b|🔴/i.test(s) ? false : /\((?:veg|v)\)|🟢|\bveg$/i.test(s) ? true : undefined;
  if (veg !== undefined) {
    body.veg = veg;
    s = s.replace(/\(?\b(non[\s-]?veg|nv)\b\)?|\((?:veg|v)\)|🔴|🟢|\bveg$/gi, " ").trim();
  }
  const pairs = [...s.matchAll(SIZE_PAIR)];
  if (pairs.length > 1) {
    const cap = (w: string) => w[0].toUpperCase() + w.slice(1).toLowerCase();
    body.sizes = pairs.map((m) => ({ name: cap(m[2]), price: Number(m[3]) }));
    s = s.replace(SIZE_PAIR, " ");
  } else {
    const m = /(?:^|[\s\-–:=,.₹(])(?:rs\.?\s*|₹\s*)?(\d[\d,]*(?:\.\d+)?)\s*(?:\/-|rs\.?|rupees|only|\))*\s*$/i.exec(s);
    if (!m) return { name: s, noPrice: true };
    body.price = money(m[1]);
    s = s.slice(0, m.index);
  }
  const u = UNIT.exec(s);
  if (u) {
    body.unit = u[1].trim();
    s = s.replace(u[0], " ");
  }
  body.name = s.replace(/[\s\-–:=,.₹(/]+$/, "").replace(/\b(rs|mrp|price)$/i, "").replace(/\s+/g, " ").trim();
  return body;
}

// ---------- Rows from what was sent ----------

function tableRows(table: string[][]): Row[] | null {
  const at = table.findIndex((r) => r.some(Boolean));
  if (at < 0) return [];
  const fields = table[at].map(headerField);
  if (!fields.includes("name") && !fields.includes("id")) return null;
  return table.slice(at + 1).flatMap((cellsOf, i): Row[] => {
    if (!cellsOf.some(Boolean)) return [];
    const row: Row = { row: at + i + 2, body: {} };
    const bad = (text: string) => void (row.error ??= text);
    fields.forEach((f, c) => {
      const v = (cellsOf[c] ?? "").replace(/^'(?=[=+\-@])/, "").trim();
      if (!f || row.body[f] !== undefined) return;
      if (!v) {
        // An empty cell changes nothing, except where empty is an answer.
        if (f === "sizes" || f === "addons") row.body[f] = [];
        return;
      }
      if (f === "price" || f === "mrp") {
        row.body[f] = money(v);
        if (Number.isNaN(row.body[f])) bad(`${f === "mrp" ? "MRP" : "Price"} "${v.slice(0, 20)}" is not a number.`);
      } else if (f === "stock" || f === "id") {
        row.body[f] = whole(v);
        if (Number.isNaN(row.body[f])) bad(`${f === "id" ? "Id" : "Stock"} "${v.slice(0, 20)}" is not a whole number.`);
      } else if (f === "veg" || f === "rx" || f === "available") {
        const b = f === "veg" ? vegOf(v) : yesNo(v);
        if (b === undefined) bad(f === "veg" ? 'Write "veg" or "non-veg".' : `Write yes or no for ${f === "rx" ? "prescription" : "available"}.`);
        else row.body[f] = b;
      } else if (f === "sizes" || f === "addons") {
        const list = options(v);
        if (list) row.body[f] = list;
        else bad(`Write ${f === "sizes" ? "sizes like Half:120; Full:220" : "add-ons like Raita:20; Egg:15"}.`);
      } else row.body[f] = v;
    });
    return [row];
  });
}

function typedRows(text: string): Row[] {
  let section: string | undefined;
  const lines = text.split(/\r?\n/);
  return lines.flatMap((line, i): Row[] => {
    const read = typedLine(line.replace(/\t+/g, " "));
    if (read === null) return [];
    if (typeof read === "string") {
      // A title stands apart: first, after an empty line, or with a colon. Anything else is a dish without its price.
      if (!i || !lines[i - 1].trim() || /[:：]$/.test(read)) {
        section = read.replace(/[:：\-–\s]+$/, "").slice(0, 40);
        return [];
      }
      return [{ row: i + 1, body: { name: read }, error: "No price found on this line." }];
    }
    const { noPrice, ...body } = read;
    return [{ row: i + 1, body: { ...body, ...(section ? { title: section } : {}) }, ...(noPrice ? { error: "No price found on this line." } : !body.name ? { error: "No name found on this line." } : {}) }];
  });
}

function rowsOf(body: Body): Row[] {
  let rows: Row[] | null;
  if (Array.isArray(body.items)) rows = body.items.map((x, i) => ({ row: i + 1, body: x && typeof x === "object" ? { ...(x as Body) } : {} }));
  else if (typeof body.file === "string" && body.file) {
    const table = fileRows(body.file);
    rows = tableRows(table);
    if (!rows && table.every((r) => r.filter(Boolean).length < 2)) rows = typedRows(table.map((r) => r.join("")).join("\n"));
    if (!rows) throw new ApiError(400, "no_header", 'The first row must name the columns, for example "Name", "Price", "Size", "Section".');
  } else if (typeof body.text === "string" && body.text.trim()) {
    if (body.text.length > 300_000) throw new ApiError(413, "too_big", "The list is too long. Send it in parts.");
    rows = tableRows(cells(body.text)) ?? typedRows(body.text);
  } else throw new ApiError(400, "missing_field", "Send a file, a pasted list, or items.");
  if (!rows.length) throw new ApiError(400, "empty_list", "No products found in it.");
  if (rows.length > MAX_ROWS) throw new ApiError(400, "too_many", `Send up to ${MAX_ROWS} products at a time.`);
  return rows;
}

// ---------- Applying them ----------

const norm = (s: unknown) => (typeof s === "string" ? s.trim().toLowerCase().replace(/\s+/g, " ") : "");

/** The product a row is about: by its id, else by name and size, else by name when only one has it. */
function match<P extends Product>(list: P[], b: Body): P | undefined {
  if (b.id !== undefined) {
    const p = list.find((x) => x.id === b.id);
    if (!p) throw new ApiError(404, "not_found", `No product has the id ${b.id}. Leave the id empty to add a new one.`);
    return p;
  }
  const named = list.filter((p) => norm(p.name) === norm(b.name));
  if (b.unit) return named.find((p) => norm(p.unit) === norm(b.unit));
  if (named.length > 1) throw new ApiError(409, "which_one", `${named.length} products have this name. Add the size.`);
  return named[0];
}

const optionText = (list: { name: string; price: number }[] | undefined) => list?.map((o) => `${o.name}:${o.price}`).join("; ") ?? "";
const SHOWN = ["name", "brand", "category", "subcategory", "unit", "price", "mrp", "icon", "description", "veg", "rx"] as const;
const looks = (p: ShopItem) => JSON.stringify([...SHOWN.map((k) => p[k] ?? ""), optionText(p.sizes), optionText(p.addons), (p.addons ?? []).map((a) => a.veg ?? null), (p.sizes ?? []).map((a) => !!a.off)]);

type Done = { rows: BulkRow[]; stock: [id: number, qty: number][]; changed: [before: ShopItem | null, after: ShopItem][] };

/** Runs every row on one copy of the list. `apply` changes the list and answers the product. */
function each(rows: Row[], stockNow: Record<number, number>, find: (b: Body) => ShopItem | undefined, apply: (b: Body, old: ShopItem | undefined) => { item: ShopItem; qty?: number }): Done {
  const stock: Done["stock"] = [];
  const changed: Done["changed"] = [];
  const seen = new Map<number, number>();
  const out = rows.map((r): BulkRow => {
    const said = { row: r.row, name: String(r.body.name ?? "").slice(0, 80), unit: String(r.body.unit ?? "").slice(0, 30) };
    try {
      if (r.error) throw new ApiError(400, "bad_row", r.error);
      const old = find(r.body);
      if (old && seen.has(old.id)) throw new ApiError(409, "twice", `The same product is in row ${seen.get(old.id)} too.`);
      const was = old && structuredClone(old);
      const before = old && looks(old);
      const { item, qty } = apply(r.body, old);
      seen.set(item.id, r.row);
      if (before !== looks(item)) changed.push([was ?? null, item]);
      const restocked = qty !== undefined && qty !== (stockNow[item.id] ?? 0);
      if (qty !== undefined && (!old || restocked)) stock.push([item.id, qty]);
      return {
        row: r.row,
        action: !old ? "add" : before === looks(item) && !restocked ? "same" : "update",
        ...(old ? { id: item.id } : {}),
        name: item.name,
        unit: item.unit,
        section: item.subcategory,
        price: item.price,
        ...(old && old.price !== item.price ? { was: old.price } : {}),
        ...(item.veg !== undefined ? { veg: item.veg } : {}),
        ...(item.sizes?.length ? { sizes: optionText(item.sizes) } : {}),
        ...(item.addons?.length ? { addons: optionText(item.addons) } : {}),
      };
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      return { ...said, action: "error", error: e.message };
    }
  });
  return { rows: out, stock, changed };
}

/** Without what only the shared kind of list has. */
const tidy = (b: Body) => Object.fromEntries(Object.entries(b).filter(([k, v]) => v !== undefined && k !== "id" && k !== "title" && k !== "brand" && k !== "category" && k !== "subcategory"));

async function shopRows(shop: LocalShop, rows: Row[], defaults: Body, by: By, dry: boolean): Promise<Done> {
  const kind = kindInfo(shop.kind)!;
  const now = await getStore().stock(undefined, shop.id);
  const work = (doc: ItemsDoc) =>
    each(rows, now, (b) => match(doc.items, b), (b, old) => {
      const body = tidy({ section: b.section ?? b.category, ...b, category: undefined });
      if (body.section === undefined) delete body.section;
      if (old) {
        // A price typed for a dish with sizes is only a mistake when it really is another price.
        if (old.sizes?.length && !(body.sizes as unknown[] | undefined)?.length && body.price === old.price) delete body.price;
        if (Array.isArray(body.sizes) && !body.sizes.length && !old.sizes?.length) delete body.sizes;
        if (Array.isArray(body.addons) && !body.addons.length && !old.addons?.length) delete body.addons;
        // The sheet has no veg mark or "sold out" for each choice: keep what they had.
        for (const k of ["sizes", "addons"] as const) {
          if (Array.isArray(body[k])) body[k] = (body[k] as { name: string }[]).map((o) => {
            const had = old[k]?.find((x) => norm(x.name) === norm(o.name));
            return { ...(had ? marks(had) : addonMark(k, o)), ...o };
          });
        }
        return itemChange(shop, old.id, body, by)(doc);
      }
      const name = String(body.name ?? "");
      body.unit ??= shop.kind === "restaurant" ? "1 plate" : "1 pc";
      body.section ??= titled(b.title, [...kind.sections, ...doc.items.map((p) => p.subcategory)]) ?? defaults.section ?? kind.sections[0];
      body.icon ??= suggestEmojis(name, 1)[0] ?? kind.icon;
      if (shop.kind === "restaurant") {
        body.veg ??= defaults.veg ?? vegFromName(name);
        if (body.veg === undefined) throw new ApiError(400, "missing_field", 'Is it veg or non-veg? Write "veg" or "non-veg" after the name.');
      }
      if (shop.kind === "medical") {
        body.rx ??= defaults.rx;
        if (body.rx === undefined) throw new ApiError(400, "missing_field", "Say whether it needs a doctor's prescription.");
      }
      if (Array.isArray(body.addons) && kind.licence === "food") body.addons = (body.addons as { name: string }[]).map((o) => ({ ...addonMark("addons", o), ...o }));
      if (body.stock === undefined && body.available === undefined) body.available = true;
      return newItem(shop, body, by)(doc);
    });
  if (!dry) return changeItems(shop.id, work);
  return work({ next: 900_000, items: structuredClone(await shopItems(shop.id)) });
}
/** A typed title "Biryani" means the section "Biryani & rice" when only one section fits. */
function titled(title: unknown, sections: string[]) {
  const words = (s: unknown) => norm(s).split(/[^\p{L}\p{M}\d]+/u).filter(Boolean).map((w) => w.replace(/s$/, ""));
  const want = words(title);
  const all = [...new Set(sections)];
  if (!want.length || all.some((s) => norm(s) === norm(title))) return title;
  const fit = all.filter((s) => want.every((w) => words(s).includes(w)));
  return fit.length === 1 ? fit[0] : title;
}
const marks = (o: { off?: boolean; veg?: boolean }) => ({ ...(o.off ? { off: true } : {}), ...(o.veg !== undefined ? { veg: o.veg } : {}) });
const addonMark = (k: "sizes" | "addons", o: { name: string }) => (k === "addons" && vegFromName(o.name) !== undefined ? { veg: vegFromName(o.name) } : {});

/** What a new product on the shared kind of list still needs, taken from a common product of that name. */
function filledIn(b: Body, categories: { slug: string; name: string; subcategories: string[] }[]): Body {
  // "Tomato" is close enough to "Tomato Local" to know its shelf; its name stays as typed.
  const like = readyList().find((p) => norm(p.name) === norm(b.name)) ?? findItems(String(b.name ?? ""), readyList()).find((f) => f.score >= 0.75)?.p;
  const called = (v: unknown) => categories.find((x) => norm(x.slug) === norm(v) || norm(x.name) === norm(v));
  const c = b.category === undefined ? called(b.title) : called(b.category);
  if (b.category !== undefined && !c) throw new ApiError(400, "bad_field", `There is no category "${String(b.category).slice(0, 40)}". Use one of: ${categories.map((x) => x.name).join(", ")}.`);
  if (!c && !like) throw new ApiError(400, "missing_field", "Which category is it? Add it with + Product, or use a sheet with a Category column.");
  const cat = c ?? categories.find((x) => x.slug === like!.category);
  const said = b.subcategory ?? b.section ?? cat?.subcategories.find((s) => norm(s) === norm(b.title));
  const sub = said === undefined ? (like && like.category === cat?.slug ? like.subcategory : cat?.subcategories[0]) : cat?.subcategories.find((s) => norm(s) === norm(said));
  if (!cat || !sub) throw new ApiError(400, "bad_field", said === undefined ? "Add a category for this product." : `"${String(said).slice(0, 40)}" is not in ${cat?.name}. Use one of: ${cat?.subcategories.join(", ")}.`);
  return { unit: "1 pc", brand: like?.brand ?? "Local", icon: suggestEmojis(String(b.name ?? ""), 1)[0] ?? "🛒", ...b, category: cat.slug, subcategory: sub };
}

const KEEP = ["name", "brand", "category", "subcategory", "unit", "price", "mrp", "icon", "description"];
const NEW_ONLY = ["category", "subcategory"]; // moving a shared product is the admin's

async function storeRows(storeId: string, rows: Row[], by: By, dry: boolean): Promise<Done> {
  const [{ categories, byId: shared }, now] = await Promise.all([catalog(), getStore().stock(undefined, storeId)]);
  const list = (await storeCatalog(storeId, true)).products.map((p) => ({ ...p }) as ShopItem);
  // Checked up front, because the list can't be held while waiting.
  const ready = new Map<Row, { fields: ProductEdit; body: Body; qty?: number }>();
  const own = new Set(storeId === MAIN_STORE ? [] : ((await branchesDoc()).stores[storeId]?.added ?? []).map((p) => p.id));
  for (const r of rows) {
    if (r.error) continue;
    try {
      const old = match(list, r.body);
      const src = old ? { ...r.body } : filledIn(r.body, categories);
      const body: Body = Object.fromEntries(Object.entries(src).filter(([k, v]) => KEEP.includes(k) && v !== undefined && !(old && by === "owner" && NEW_ONLY.includes(k))));
      if (old) {
        // Only what really differs, so a downloaded sheet sent back with a few new prices asks for nothing else.
        for (const k of Object.keys(body)) if (body[k] === old[k as "name"] || (k === "category" && categories.some((c) => c.slug === old.category && norm(c.name) === norm(body[k])))) delete body[k];
        if (body.price !== undefined && body.mrp === undefined && old.mrp === old.price) body.mrp = body.price;
      }
      const qty = r.body.stock === undefined ? (old ? undefined : 0) : int(r.body.stock, "stock", 0, 100_000);
      ready.set(r, { fields: await parseFields(body, !old), body, qty });
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      r.error = e.message;
    }
  }
  const byBody = new Map(rows.map((r) => [r.body, r]));
  const run = (add: (f: FullFields, b: Body) => Product, edit: (old: ShopItem, f: ProductEdit, b: Body) => void) => {
    const names = list.map((p) => ({ ...p }));
    return each(rows, now, (b) => match(names, b), (b, old) => {
      const { fields, body, qty } = ready.get(byBody.get(b)!)!;
      if (!old) {
        checkPrice(fields as FullFields);
        const p = add(fields as FullFields, body) as ShopItem;
        names.push(p);
        return { item: p, qty };
      }
      const next = { ...old, ...fields };
      checkPrice(next);
      if (Object.keys(fields).length) edit(old, fields, body);
      Object.assign(names.find((p) => p.id === old.id)!, fields);
      return { item: next, qty };
    });
  };
  if (storeId === MAIN_STORE) {
    const work = (start: CatalogDoc) => {
      let doc = start;
      const done = run(
        (f, b) => {
          const p = newProduct(doc, f, b);
          doc = { ...doc, added: [...doc.added, p] };
          return p;
        },
        (old, f) => void (doc = withEdit(doc, old.id, f)),
      );
      return { doc, done };
    };
    if (dry) return work((await catalog()).doc).done;
    let done!: Done;
    await changeCatalog((doc) => {
      const r = work(doc);
      done = r.done;
      return r.doc;
    });
    return done;
  }
  const work = (b: BranchCatalog, nextId: () => number) =>
    run(
      (f, body) => addOwn(b, nextId, f, body),
      (old, f, body) => {
        if (!own.has(old.id) && Object.keys(body).some((k) => !["price", "mrp"].includes(k))) {
          throw new ApiError(403, "admin_only", "Every store shares this product, so only its price, MRP and stock can change here.");
        }
        editIn(b, old.id, shared.get(old.id), f, body);
      },
    );
  if (!dry) return changeBranch(storeId, work);
  let fake = 900_000;
  const b = structuredClone((await branchesDoc()).stores[storeId] ?? EMPTY_BRANCH);
  return work(b, () => ++fake);
}

/**
 * { file (base64) | text | items: [...], dryRun?, section?, veg?, rx? } for one store.
 * section, veg and rx are used for new items whose row doesn't say.
 */
export async function saveBulk(storeId: string, body: Body, by: By = "owner") {
  const store = storeId === MAIN_STORE ? null : await storeById(storeId);
  const dry = body.dryRun === true;
  const rows = rowsOf(body);
  const defaults: Body = {
    ...(typeof body.section === "string" && body.section.trim() ? { section: body.section.trim() } : {}),
    ...(typeof body.veg === "boolean" ? { veg: body.veg } : {}),
    ...(typeof body.rx === "boolean" ? { rx: body.rx } : {}),
  };
  const done = isLocalShop(store) ? await shopRows(store, rows, defaults, by, dry) : await storeRows(storeId, rows, by, dry);
  if (!dry) {
    for (let i = 0; i < done.stock.length; i += 10) await Promise.all(done.stock.slice(i, i + 10).map(([id, qty]) => getStore().setStock(id, qty, storeId)));
    await logChange(done.changed.map(([before, after]) => productChange(before, after, storeId === MAIN_STORE ? undefined : storeId)));
  }
  const count = (a: BulkRow["action"]) => done.rows.filter((r) => r.action === a).length;
  return { dryRun: dry, added: count("add"), updated: count("update"), same: count("same"), errors: count("error"), rows: done.rows };
}

/** The store's whole list as a sheet to edit and send back. Empty shops get the column names and an example. */
export async function exportCsv(storeId: string) {
  const store = storeId === MAIN_STORE ? null : await storeById(storeId);
  const stock = await getStore().stock(undefined, storeId);
  const mrp = (p: Product) => (discountOf(p) ? p.mrp : "");
  if (isLocalShop(store)) {
    const items = await shopItems(store.id);
    const food = store.kind === "restaurant";
    const medical = store.kind === "medical";
    const head = ["Id", "Name", "Section", "Unit", "Price", ...(food ? [] : ["MRP"]), ...(medical ? ["Prescription"] : ["Sizes", "Add-ons"]), ...(food ? ["Veg"] : ["Stock"]), "Description"];
    const line = (p: ShopItem) => [
      p.id,
      p.name,
      p.subcategory,
      p.unit,
      usualSize(p) ? "" : p.price,
      ...(food ? [] : [mrp(p)]),
      ...(medical ? [p.rx ? "yes" : "no"] : [optionText(p.sizes), optionText(p.addons)]),
      ...(food ? [p.veg ? "veg" : "non-veg"] : [isCounted(stock[p.id] ?? 0) && !p.uncounted ? (stock[p.id] ?? 0) : ""]),
      p.description,
    ];
    const example = food
      ? [["", "Chicken biryani", "Biryani & rice", "1 plate", "", "Half:120; Full:220", "Raita:20; Boiled egg:15", "non-veg", ""], ["", "Curd rice", "Meals", "1 plate", 60, "", "", "veg", ""]]
      : [];
    return toCsv([head, ...(items.length ? items.map(line) : example)]);
  }
  const [{ products }, { categories }] = await Promise.all([storeCatalog(storeId), catalog()]);
  const names = new Map(categories.map((c) => [c.slug, c.name]));
  return toCsv([
    ["Id", "Name", "Brand", "Category", "Subcategory", "Unit", "Price", "MRP", "Stock"],
    ...products.map((p) => [p.id, p.name, p.brand, names.get(p.category) ?? p.category, p.subcategory, p.unit, p.price, p.mrp, stock[p.id] ?? 0]),
  ]);
}
