// The WhatsApp ordering chat: list -> bill -> address -> how to pay -> order.
// Prices, fees, stock and store hours come from the same code as the website's orders,
// and orders land in the same account (matched by phone number).
import { checkCoordinates } from "@/lib/api";
import { COD_LIMIT } from "@/lib/checkout/payments";
import { areaForAddress, areaNamedIn, areasForPincode, mandalNamedIn, serviceAreas, serviceMandals } from "@/lib/data/serviceability";
import { translate, translateUnit } from "@/lib/i18n/translate";
import { SITE_URL } from "@/lib/site";
import type { Product, ServiceArea } from "@/lib/types";
import { areaById, shopFor, storeCatalog } from "../catalog";
import { getStore, newId, type UserRecord, type WaChat } from "../db";
import { ApiError } from "../http";
import { cancelOrder, customerCanCancel, formatAddress, placeOrder, quote } from "../orders";
import { getSettings } from "../settings";
import { statusOf } from "../store/types";
import { addAddress } from "../users";
import type { Choice, Out } from "./client";
import { readItems } from "./items";
import { say, type TextKey } from "./text";

export type Incoming =
  | { kind: "text"; text: string }
  | { kind: "tap"; id: string }
  | { kind: "location"; lat: number; lng: number }
  | { kind: "other" };

const MAX_QTY = 20;
const MAX_ITEMS = 40;
const CART_HOURS = 24;

export const newChat = (): WaChat => ({ lang: "en", cart: {}, cartAt: 0, seen: [], hits: [] });

/** Handles one message: changes `chat` and returns the replies. */
export async function reply(chat: WaChat, phone: string, name: string, msg: Incoming): Promise<Out[]> {
  return new Bot(chat, phone, name).handle(msg);
}

class Bot {
  constructor(
    private chat: WaChat,
    private phone: string,
    private name: string,
  ) {
    if (Date.now() - chat.cartAt > CART_HOURS * 3600_000) this.empty();
  }

  private t = (key: TextKey, vars?: Record<string, string | number>) => say(this.chat.lang, key, vars);
  private pname = (p: { name: string }) => translate(this.chat.lang, p.name);
  private user = (): Promise<UserRecord | null> => getStore().findUserByPhone(this.phone);
  private storePhone = async () => (await getSettings()).storePhone;
  private hasCart = () => Object.keys(this.chat.cart).length > 0;

  private empty() {
    this.chat.cart = {};
    delete this.chat.bill;
    delete this.chat.step;
    delete this.chat.draft;
  }

  async handle(msg: Incoming): Promise<Out[]> {
    if (msg.kind === "tap") return this.tap(msg.id);
    if (msg.kind === "location") return this.location(msg.lat, msg.lng);
    if (msg.kind === "other") return [{ text: this.t("typeIt", { phone: await this.storePhone() }) }];
    return this.text(msg.text);
  }

  // ---------- Taps on buttons and list rows ----------

  private async tap(id: string): Promise<Out[]> {
    const [what, arg = ""] = id.split(":");
    switch (what) {
      case "cash":
      case "upi":
        return this.order(what, arg);
      case "change":
        return this.changeMenu();
      case "addr":
        return this.askAddress();
      case "area": {
        const area = areaById(arg);
        return area ? this.addressPart("", area) : this.askAddress();
      }
      case "mandal":
        return [{ text: this.t("askArea"), list: this.areaList(serviceAreas.filter((a) => a.city === arg)) }];
      case "rm":
        return this.setQty(Number(arg), 0);
      case "clear":
        this.empty();
        return [{ text: this.t("cleared") }];
      case "again":
        return this.sameAsLast();
      case "status":
        return this.status();
      case "cancel":
        return this.cancel(arg);
      case "lang":
        this.chat.lang = arg === "te" ? "te" : "en";
        return this.hasCart() ? this.bill() : this.welcome();
      default:
        return this.welcome();
    }
  }

  // ---------- Typed messages ----------

  private async text(raw: string): Promise<Out[]> {
    const text = raw.trim();
    if (/[\u0C00-\u0C7F]/.test(text)) this.chat.lang = "te";
    const s = text.toLowerCase().replace(/[*_~.!?,'’"“”]/g, " ").replace(/\s+/g, " ").trim();

    if (/^(telugu|తెలుగు)$/.test(s)) return this.tap("lang:te");
    if (/^(english|ఇంగ్లీష్|ఇంగ్లీషు)$/.test(s)) return this.tap("lang:en");
    if (/^(thanks?|thank you|thank u|tq|ధన్యవాదాలు|థాంక్స్)( .{0,20})?$/.test(s)) return []; // every reply costs money
    if (/^(cancel|cancel (my |the |this )?(last )?order|ఆర్డర్ రద్దు( చేయండి)?)$/.test(s)) {
      return s === "cancel" && this.hasCart() ? this.tap("clear") : this.status();
    }
    if (/^(status|track|my orders?|order status)$|where( is|s)? my order|track my order|నా ఆర్డర్ ఎక్కడ/.test(s)) return this.status();
    if (/^(clear|clear all|clear cart|empty cart|clear everything|start again|start over|అన్నీ తీసేయండి)$/.test(s)) return this.tap("clear");
    if (/^(change|edit|మార్చండి|మార్చు)$/.test(s)) return this.changeMenu();
    if (/^(change|new|different|another)( my| the)?( delivery)? address$|చిరునామా మార్చ/.test(s)) return this.askAddress();
    if (/\b(same as last (time|week|order)|repeat( my)?( last)? order|re-?order|last order|same again)\b|చివరి ఆర్డర్|గత ఆర్డర్|మళ్లీ ఆర్డర్/.test(s)) return this.sameAsLast();
    if (/^(cash|cod|cash on delivery|pay cash|నగదు|క్యాష్)$/.test(s)) return this.order("cash");
    if (/^(upi|gpay|g pay|google pay|phonepe|phone pe|paytm|యూపీఐ)$/.test(s)) return this.order("upi");
    if (/^(ok|okay|yes|done|bill|total|cart|my cart|list|order|confirm|checkout|place( my| the)? order|order now|సరే|అవును|ఆర్డర్( చేయండి)?|బిల్లు)$/.test(s)) {
      if (this.chat.step && this.hasCart()) return this.askAddress();
      return this.hasCart() ? this.bill() : this.welcome();
    }

    // "remove milk", "milk vaddu", "milk = 3"
    const drop = s.match(/^(?:remove|delete|no|dont want|don t want)\s+(.+)$/)?.[1] ?? s.match(/^(.+?)\s+(?:vaddu|వద్దు|తీసేయండి)$/)?.[1];
    if (drop) return this.editByName(drop, 0);
    const set = text.match(/^([^=\n]+?)\s*=\s*(\d{1,3})$/);
    if (set) return this.editByName(set[1], Number(set[2]));

    const greeting = /^(hi+|hello|hey|hai|namaste|namaskaram|good (morning|afternoon|evening)|start|menu|help|నమస్తే|నమస్కారం|హలో|హాయ్|సహాయం)(?=\s|$)\s*/;
    const greeted = greeting.test(s);
    if (greeted && !s.replace(greeting, "")) return this.hasCart() && !this.chat.step ? this.bill() : this.welcome();

    if (this.chat.step === "address") {
      // More shopping ("also 2 kg onion") rather than an address?
      const more = /\d{6}/.test(s) ? null : await readItems(text, await this.storeId());
      const allItems = more && more.picks.length > 0 && !more.missing.length && !more.unsure.length && /\d\s*(kg|kgs|kilo|g|gm|grams?|l|ltr|litres?|liters?|ml|packets?|packs?|dozen|కిలో|కేజీ|లీటర్|ప్యాకెట్)/i.test(text);
      if (!allItems) return this.addressPart(text);
    }

    const list = greeted ? text.replace(/^\s*[^\s,!.\n]+[\s,!.]*/, "") : text;
    return this.addList(list, greeted);
  }

  // ---------- The shopping list ----------

  private async addList(text: string, greeted: boolean): Promise<Out[]> {
    const { picks, unsure, missing } = await readItems(text, await this.storeId());
    if (!picks.length && !unsure.length) {
      return greeted ? this.welcome() : [{ text: this.t("nothing", { phone: await this.storePhone() }) }];
    }
    const notes: string[] = [];
    await this.add(await this.otherPacks(picks, notes), notes);
    for (const u of unsure) notes.push(this.t("unsure", { said: u.said, name: this.pname(u.product) }));
    if (missing.length) notes.push(this.t("notFound", { names: missing.slice(0, 15).map((m) => m.slice(0, 40)).join(", ") }));
    return this.hasCart() ? this.bill(notes) : [{ text: notes.join("\n") }];
  }

  /** When the pack asked for is sold out, the same item in another pack size (2 kg -> 1 kg x 2). */
  private async otherPacks<P extends { product: Product; qty: number }>(picks: P[], notes: string[]): Promise<P[]> {
    const { products } = await storeCatalog(await this.storeId());
    const stock = await getStore().stock(undefined, await this.storeId());
    return picks.map((pick) => {
      const p = pick.product;
      if (stock[p.id] > 0) return pick;
      const want = packSize(p.unit) * pick.qty;
      const options = products
        .filter((x) => x.group === p.group && packSize(x.unit) > 0 && stock[x.id] > 0)
        .map((x) => ({ product: x, qty: Math.max(1, Math.round(want / packSize(x.unit))) }))
        .filter((o) => o.qty <= Math.min(stock[o.product.id], MAX_QTY))
        .sort((a, b) => Math.abs(packSize(a.product.unit) * a.qty - want) - Math.abs(packSize(b.product.unit) * b.qty - want) || a.qty - b.qty);
      const o = want > 0 ? options[0] : undefined;
      if (!o) return pick;
      const unit = (u: string) => translateUnit(this.chat.lang, u);
      notes.push(this.t("otherPack", { name: this.pname(p), unit: unit(p.unit), other: unit(o.product.unit), n: o.qty }));
      return { ...pick, ...o };
    });
  }

  private async add(picks: { product: Product; qty: number; checkQty?: boolean }[], notes: string[]) {
    const { cart } = this.chat;
    let left = MAX_ITEMS - Object.keys(cart).length;
    let full = false;
    for (const { product: p, qty, checkQty } of picks) {
      if (!cart[p.id] && left-- <= 0) {
        full = true;
        continue;
      }
      cart[p.id] = (cart[p.id] ?? 0) + qty;
      if (checkQty) notes.push(this.t("checkQty", { name: this.pname(p) }));
    }
    if (full) notes.push(this.t("tooMany", { n: MAX_ITEMS }));
    this.chat.cartAt = Date.now();
  }

  /** The store that serves the customer's address: a branch can have its own prices, products and stock. */
  private async storeId() {
    this.chat.address ??= await this.savedAddress();
    return shopFor(this.chat.address?.areaId);
  }

  /** Keeps the list to what is on the shelf and still sold. */
  private async fitToStock(notes: string[]) {
    const { cart } = this.chat;
    const ids = Object.keys(cart).map(Number);
    const storeId = await this.storeId();
    const [{ byId }, stock] = await Promise.all([storeCatalog(storeId), getStore().stock(ids, storeId)]);
    for (const id of ids) {
      const p = byId.get(id);
      const have = p ? (stock[id] ?? 0) : 0;
      if (!have) {
        delete cart[id];
        if (p) notes.push(this.t("soldOut", { name: this.pname(p) }));
        continue;
      }
      const most = Math.min(have, MAX_QTY);
      if (cart[id] > most) {
        cart[id] = most;
        notes.push(this.t(have < MAX_QTY ? "onlyLeft" : "maxQty", { n: most, name: this.pname(p!) }));
      }
    }
  }

  private async editByName(words: string, qty: number): Promise<Out[]> {
    const { byId } = await storeCatalog(await this.storeId());
    const { picks, unsure } = await readItems(words, await this.storeId());
    const groups = new Set([...picks, ...unsure].map((x) => x.product.group));
    const w = words.toLowerCase().trim();
    const ids = Object.keys(this.chat.cart)
      .map(Number)
      .filter((id) => {
        const p = byId.get(id);
        return p && (groups.has(p.group) || (w.length > 2 && p.name.toLowerCase().includes(w)));
      });
    if (!ids.length) return this.hasCart() ? this.bill([this.t("notInList")]) : [{ text: this.t("notInList") }];
    if (qty === 0) ids.forEach((id) => delete this.chat.cart[id]);
    else this.chat.cart[ids[0]] = qty;
    return this.afterEdit();
  }

  private setQty(id: number, qty: number) {
    if (!this.chat.cart[id]) return this.hasCart() ? this.bill([this.t("notInList")]) : Promise.resolve([{ text: this.t("notInList") }]);
    if (qty) this.chat.cart[id] = qty;
    else delete this.chat.cart[id];
    return this.afterEdit();
  }

  private async afterEdit(): Promise<Out[]> {
    if (this.hasCart()) return this.bill();
    this.empty();
    return [{ text: this.t("cleared") }];
  }

  // ---------- The bill ----------

  private async bill(notes: string[] = []): Promise<Out[]> {
    const { chat } = this;
    await this.fitToStock(notes);
    if (!this.hasCart()) {
      this.empty();
      return [{ text: [...notes, this.t("cleared")].join("\n") }];
    }
    chat.address ??= await this.savedAddress();
    const area = chat.address ? areaById(chat.address.areaId) : null;
    const q = await quote({ items: chat.cart, areaId: area?.id });

    const lines = q.items.map((i) => `• ${this.pname(i)} ${translateUnit(chat.lang, i.unit)} × ${i.qty} = ₹${i.lineTotal}`);
    const money = [
      `${this.t("items")}: ₹${q.subtotal}`,
      `${this.t("delivery")}: ${q.delivery ? `₹${q.delivery}` : this.t("free")}`,
      ...(q.handling ? [`${this.t("handling")}: ₹${q.handling}`] : []),
      ...q.fees.map((f) => `${["platform", "zone", "late", "busy", "surge"].includes(f.key) ? this.t(`fee_${f.key}` as TextKey) : f.label}: ₹${f.amount}`),
      `*${this.t("total")}: ₹${q.total}*`,
    ];
    const parts = [this.t("bill"), lines.join("\n"), money.join("\n")];
    if (notes.length) parts.push(notes.join("\n"));

    if (!chat.address || !area) {
      delete chat.bill;
      chat.step = "address";
      return [{ text: [...parts, this.t("askAddress")].join("\n\n") }];
    }
    delete chat.step;
    delete chat.draft;
    chat.bill = { key: newId("b"), total: q.total };
    const { key } = chat.bill;
    parts.push(`📍 ${chat.address.text}`);

    const change: Choice = { id: `change:${key}`, title: this.t("change") };
    const stop = !q.store.open
      ? this.t("closed", { time: q.store.opensAt })
      : q.store.zonePaused
        ? this.t("paused", { area: area.name })
        : q.total > COD_LIMIT
          ? this.t("codLimit", { limit: COD_LIMIT, url: SITE_URL })
          : null;
    if (stop) return [{ text: [...parts, stop].join("\n\n"), buttons: [change] }];
    return [
      {
        text: [...parts, this.t("askPay")].join("\n\n"),
        buttons: [{ id: `cash:${key}`, title: this.t("cash") }, { id: `upi:${key}`, title: this.t("upi") }, change],
      },
    ];
  }

  private async changeMenu(): Promise<Out[]> {
    if (!this.hasCart()) return this.welcome();
    const { byId } = await storeCatalog(await this.storeId());
    const rows: Choice[] = [{ id: "addr", title: this.t("newAddress"), description: this.chat.address?.text }];
    for (const [id, qty] of Object.entries(this.chat.cart).slice(0, 8)) {
      const p = byId.get(Number(id));
      if (p) rows.push({ id: `rm:${id}`, title: `❌ ${this.pname(p)}`, description: `${this.t("removeRow")}: ${this.pname(p)} ${translateUnit(this.chat.lang, p.unit)} × ${qty}` });
    }
    rows.push({ id: "clear", title: this.t("clearAll") });
    return [{ text: this.t("changeAsk"), list: { button: this.t("change"), title: this.t("changeTitle"), rows } }];
  }

  // ---------- Address ----------

  /** The account's default address, or any other one we deliver to. */
  private async savedAddress(): Promise<WaChat["address"]> {
    const list = [...((await this.user())?.addresses ?? [])].sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault));
    for (const a of list) {
      const area = areaForAddress(a.pincode, `${a.line1}, ${a.area}, ${a.city}`);
      if (area) return { text: formatAddress(a), pincode: a.pincode, areaId: area.id };
    }
    return undefined;
  }

  private askAddress(): Out[] {
    this.chat.step = "address";
    delete this.chat.draft;
    delete this.chat.bill;
    return [{ text: this.t("askAddress") }];
  }

  private async location(lat: number, lng: number): Promise<Out[]> {
    const r = await checkCoordinates(lat, lng);
    this.chat.step = "address";
    if (!r.serviceable) return [{ text: this.notServed() }];
    this.chat.draft = { areaId: r.area.id, spot: { lat, lng }, map: `https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)}` };
    return [{ text: this.t("askHouse", { area: r.area.name }) }];
  }

  private notServed = () => this.t("notServed", { areas: serviceMandals.join(", ") });

  /** WhatsApp lists hold 10 rows, so the mandal is asked first and its areas next. */
  private areaList(areas: ServiceArea[] | null): Out["list"] {
    const te = (en: string) => translate(this.chat.lang, en);
    const rows: Choice[] = areas
      ? areas.slice(0, 10).map((a) => ({ id: `area:${a.id}`, title: te(a.name), description: `${a.villages.map(([v]) => te(v)).join(", ") || te(a.city)} ${a.pincode}`.slice(0, 72) }))
      : serviceMandals.slice(0, 10).map((m) => ({ id: `mandal:${m}`, title: te(m), description: serviceAreas.filter((a) => a.city === m).map((a) => te(a.name)).join(", ").slice(0, 72) }));
    return { button: this.t("chooseArea"), title: this.t("chooseArea"), rows };
  }

  /** Collects an address over one or more messages until it has a street line and an area. */
  private async addressPart(text: string, picked?: ServiceArea): Promise<Out[]> {
    const { chat } = this;
    const d = (chat.draft ??= {});
    chat.step = "address";
    const pin = text.match(/(?<!\d)([1-9]\d{2}) ?(\d{3})(?!\d)/);
    const pincode = pin ? pin[1] + pin[2] : "";
    let area = picked ?? null;
    if (pincode) {
      const areas = areasForPincode(pincode);
      if (!areas.length) return [{ text: this.notServed() }];
      // A pincode shared with another mandal: the village decides, so ask when it isn't named.
      area = areaForAddress(pincode, text, d.areaId);
      d.pincode = area ? undefined : pincode;
    }
    if (d.pincode) area ??= areaForAddress(d.pincode, text);
    else area ??= pickNamed(text) ?? (d.areaId ? areaById(d.areaId) : null);
    if (area) d.areaId = area.id;

    const line = (pin ? text.replace(pin[0], " ") : text)
      .replace(/\b(pin ?code|pin)\b\s*[:-]?/gi, " ")
      .replace(/\s*\n\s*/g, ", ")
      .replace(/\s+/g, " ")
      .replace(/^[\s,.:-]+|[\s,.:-]+$/g, "")
      .replace(/\s*,(\s*,)+/g, ",");
    if (line) d.line = [d.line, line].filter(Boolean).join(", ").slice(0, 120);

    const enough = (d.line ?? "").replace(/[\s,.-]/g, "").length >= 6;
    if (!enough) return [{ text: area ? this.t("askHouse", { area: area.name }) : this.t("askAddress") }];
    if (!area) {
      return [
        {
          text: this.t("askArea"),
          list: this.areaList(d.pincode ? areasForPincode(d.pincode) : null),
        },
      ];
    }
    const has = (s: string) => d.line!.toLowerCase().includes(s.toLowerCase());
    const full = [d.line, !has(area.name) && area.name, !has(area.city) && !area.name.includes(area.city) && area.city, `Andhra Pradesh ${area.pincode}`].filter(Boolean).join(", ");
    chat.address = { text: d.map ? `${full} · ${d.map}` : full, pincode: area.pincode, areaId: area.id, line: d.line, spot: d.spot };
    delete chat.step;
    delete chat.draft;
    return this.hasCart() ? this.bill() : this.welcome();
  }

  // ---------- Placing the order ----------

  private async order(pay: "cash" | "upi", key?: string): Promise<Out[]> {
    const { chat } = this;
    if (key && chat.placed?.key === key) return [{ text: this.t("already", { id: chat.placed.orderId }) }];
    if (!this.hasCart()) return key ? this.status() : this.welcome();
    // Only a bill the customer has seen, with its address, can be ordered.
    if (!chat.bill || !chat.address) return this.bill();
    if (key && key !== chat.bill.key) return this.bill([this.t("oldBill")]);

    const { user } = await getStore().loginPhone(this.phone);
    try {
      const o = await placeOrder(
        user,
        {
          items: chat.cart,
          address: chat.address.text,
          pincode: chat.address.pincode,
          areaId: chat.address.areaId,
          spot: chat.address.spot,
          payment: { kind: "cod", label: pay === "upi" ? "UPI on delivery" : "Cash on delivery" },
          expectedTotal: chat.bill.total,
        },
        "whatsapp",
      );
      const { address } = chat;
      chat.placed = { key: chat.bill.key, orderId: o.id };
      this.empty();
      await this.rememberCustomer(user, address);
      return [
        {
          text: this.t("placed", {
            id: o.id,
            total: o.total,
            pay: this.t(pay === "upi" ? "payUpi" : "payCash"),
            address: address.text,
            eta: areaById(address.areaId)?.etaMinutes ?? 20,
          }),
        },
      ];
    } catch (e) {
      // Stock, price, opening hours or the limit changed since the bill: show it again.
      if (e instanceof ApiError && e.status < 500) return this.bill(e.code === "price_changed" ? [this.t("priceChanged")] : []);
      throw e;
    }
  }

  /** First order: keep the name and address on the account, so the app and the next chat have them. */
  private async rememberCustomer(user: UserRecord, address: NonNullable<WaChat["address"]>) {
    try {
      const name = this.name.slice(0, 60) || "WhatsApp customer";
      if (!user.name && this.name) await getStore().updateUser(user.id, { name });
      const area = areaById(address.areaId);
      if (address.line && area) {
        await addAddress(user, {
          label: user.addresses.length ? "Other" : "Home",
          name: user.name || name,
          phone: this.phone,
          line1: address.line,
          area: area.name,
          city: area.city,
          pincode: address.pincode,
          spot: address.spot,
        });
      }
    } catch (e) {
      console.warn("[whatsapp] could not save the customer's details:", (e as Error).message); // the order itself is fine
    }
    if (this.chat.address) delete this.chat.address.line;
  }

  // ---------- Past orders ----------

  private async lastOrders() {
    const u = await this.user();
    return u ? { u, orders: await getStore().listOrders(u.id, 10) } : null;
  }

  private async sameAsLast(): Promise<Out[]> {
    const last = (await this.lastOrders())?.orders.find((o) => !o.cancelledAt);
    if (!last) return [{ text: this.t("noOrders") }];
    const { byId } = await storeCatalog(await this.storeId());
    const notes: string[] = [];
    const picks = last.lines.flatMap((l) => {
      const product = byId.get(l.productId);
      if (!product) notes.push(this.t("soldOut", { name: this.pname(l) }));
      return product ? [{ product, qty: l.qty }] : [];
    });
    await this.add(picks, notes);
    return this.bill(notes);
  }

  private async status(): Promise<Out[]> {
    const o = (await this.lastOrders())?.orders[0];
    if (!o) return [{ text: this.t("noOrders") }];
    const line = this.t("status", { id: o.id, total: o.total, status: this.t(`st_${statusOf(o)}`) });
    const text = statusOf(o) === "out" && o.deliveryCode ? `${line}\n${this.t("deliveryCode", { code: o.deliveryCode })}` : line;
    return [{ text, ...(o.storeStatus && customerCanCancel(o) ? { buttons: [{ id: `cancel:${o.id}`, title: this.t("cancelBtn") }] } : {}) }];
  }

  private async cancel(id: string): Promise<Out[]> {
    const u = await this.user();
    if (!u) return [{ text: this.t("noOrders") }];
    try {
      await cancelOrder(u, id, "Cancelled on WhatsApp");
      return [{ text: this.t("cancelled", { id }) }];
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      return [{ text: e.code === "already_cancelled" ? this.t("cancelled", { id }) : this.t("cannotCancel", { id, phone: await this.storePhone() }) }];
    }
  }

  private async welcome(): Promise<Out[]> {
    const has = (await this.lastOrders())?.orders.length;
    return [
      {
        text: this.t("welcome", { phone: await this.storePhone() }),
        buttons: [
          ...(has ? [{ id: "again", title: this.t("again") }, { id: "status", title: this.t("myOrder") }] : []),
          { id: `lang:${this.chat.lang === "te" ? "en" : "te"}`, title: this.t("otherLang") },
        ],
      },
    ];
  }
}

/** "500 g" -> 0.5, "1 L" -> 1; NaN when the pack isn't sold by weight or volume. */
function packSize(unit: string) {
  const m = unit.toLowerCase().match(/([\d.]+)\s*(kg|g|l|ml)\b/);
  return m ? Number(m[1]) * (m[2] === "g" || m[2] === "ml" ? 0.001 : 1) : NaN;
}

// ---------- Areas ----------

/** The area named in the text: a village or locality first ("KCP Colony"), then the mandal's main town. */
function pickNamed(text: string): ServiceArea | null {
  const mandal = mandalNamedIn(text);
  return areaNamedIn(text) ?? serviceAreas.find((a) => a.city === mandal) ?? null;
}
