// Turns a WhatsApp message ("2 kg onion, palu 2", Telugu script too) into products, with the
// same list reader as Pakkinti AI and voice ordering, checked against the live catalogue.
import { onePerGroup, searchIn } from "@/lib/api";
import { ask, readSpoken } from "@/lib/ai/assistant";
import type { Product } from "@/lib/types";
import { storeCatalog } from "../catalog";

export type ReadItems = {
  picks: { product: Product; qty: number; checkQty?: boolean }[];
  unsure: { said: string; product: Product }[];
  missing: string[];
};

const FILLER =
  /(^|[\s,])(?:please|pls|plz|kindly|send me|send|i want|i need|we need|we want|need|want|get me|give me|bring|order|add|kavali|kaavali|pampandi|pampinchandi|ivvandi|chahiye|bhejo|bhej do|andi|anna|bhaiya|bro|sir|madam)(?=[\s,.!]|$)/gi;
const BULLET = /^\s*(?:\d{1,2}\s*[.)](?!\d)|[-*•·>~]+|[☐□✓✔]+)\s*/;

export function cleanText(text: string) {
  let s = text.replace(/[*_~`]/g, "");
  for (let prev = ""; prev !== s; ) [prev, s] = [s, s.replace(FILLER, "$1")];
  return s;
}

/** `storeId`: the store serving the customer, whose products and prices count. */
export async function readItems(text: string, storeId?: string): Promise<ReadItems> {
  const { byId, doc } = await storeCatalog(storeId);
  const out: ReadItems = { picks: [], unsure: [], missing: [] };
  const added = new Set(doc.added.map((p) => p.id));
  const live = (id: number) => byId.get(id);

  // "chicken biryani for 4": everything for that dish.
  if (!/[\n,]/.test(text.trim()) && /\bfor \d+\b|మందికి/i.test(text)) {
    const kit = ask(text, { cart: {}, pastOrders: [] });
    if ((kit.picks?.length ?? 0) > 2) {
      for (const p of kit.picks!) {
        const product = live(p.id);
        if (product) out.picks.push({ product, qty: p.qty });
      }
      return out;
    }
  }

  for (const line of text.slice(0, 3000).split(/\n/)) {
    for (const item of readSpoken(cleanText(line.replace(BULLET, "")))) {
      const words = item.read.replace(/\d+(?:\.\d+)?\s*(?:kg|g|gm|l|ml|pack|pcs|dozen)?\b/g, " ").replace(/\s+/g, " ").trim();
      // A product the store added itself wins over a loose match with a built-in one.
      const found = !!item.pick && added.has(item.pick.id);
      const own = !found && words.length > 2 ? onePerGroup(searchIn(doc.added, words))[0] : undefined;
      const product = own ? live(own.id) : item.pick && live(item.pick.id);
      if (!product) {
        out.missing.push(words || item.read);
        continue;
      }
      if (own) {
        const n = Number(item.read.match(/\d+/)?.[0] ?? 1);
        out.picks.push({ product, qty: Math.max(1, n) });
        continue;
      }
      // A guess is either an odd number ("banana 12") or a look-alike name ("maggi").
      const guess = !!item.guess;
      const nameSure = !guess || readSpoken(words)[0]?.guess !== true;
      if (nameSure) out.picks.push({ product, qty: item.pick!.qty, checkQty: guess });
      else out.unsure.push({ said: words, product });
    }
  }
  return out;
}
