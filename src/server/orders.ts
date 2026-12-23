// Placing, listing and cancelling orders. Prices, fees, coupons and stock are always
// worked out here on the server; the app's own numbers are only compared, never trusted.
import { randomInt } from "node:crypto";
import { couponDiscount } from "@/lib/checkout/coupons";
import { COD_LIMIT } from "@/lib/checkout/payments";
import { canCancel, NO_RIDER, ORDER_STEPS, orderProgress, PAY_AT_STORE, stepsOf, shopSecondsLeft, type Order, type OrderLine } from "@/lib/orders";
import { KHATA_PAYMENT, startOfMonthIST } from "@/lib/khata";
import type { OrderLunch } from "@/lib/lunch";
import { sharesDelivery, waitsForNeighbours } from "@/lib/together";
import { computeTotals, pickupTotals, platformFeeFor } from "@/lib/pricing";
import { openWindows, type OrderSlot } from "@/lib/delivery-slot";
import { istTime, windowOf } from "@/lib/repeats";
import { feesFor, storeState } from "@/lib/store-rules";
import type { Address, GeoPoint } from "@/lib/types";
import { nearArea } from "@/lib/live-map";
import { ApiError, int, str } from "./http";
import { areaForAddress, notServedText, serviceAreas } from "@/lib/data/serviceability";
import { baseId, MAX_LINE_ID, shopIdOf, shopOfItems } from "@/lib/shops";
import { checkNotBlocked } from "./blocked";
import { areaById } from "./catalog";
import { couponFor, couponUsed } from "./coupons";
import { groupPriceFor } from "./gyms";
import { reviewStates } from "./reviews";
import { parseSpot } from "./users";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { DEMO_RIDERS } from "./demo-riders";
import { notifyOrder } from "./notify";
import { notifyRiders } from "./rider-notify";
import { alertOwner } from "./owner-alerts";
import { refundOf } from "@/lib/packer";
import { summaryOf } from "./khata";
import { giveBack, sendRefundsSoon } from "./bank-refunds";
import { pickupPlace } from "./pickup";
import { payMode, requireDemoPayments } from "./payments-mode";
import { checkJoin, closeDue, joinTogether, release, settleTrip } from "./together";
import { getSettings, isBusy } from "./settings";
import { pretendMoney } from "./wallet-real";
import { isOpen, MAIN_STORE, STORE_STATUSES, statusOf, storeIdOf, type StoreStatus } from "./store/types";
import { productLookup } from "./shop-items";
import { shopForOrder, shopHours, shopOnOrder } from "./shops";
import { storeForArea, type LocalShop } from "./stores";
import { getStore, OutOfStock, type OrderRecord, type UserRecord } from "./db";

// "wallet" is another company's wallet (Paytm, PhonePe); "kart_wallet" is the balance kept with Pakkinti Basket.
const PAYMENT_KINDS = ["upi", "card", "netbanking", "wallet", "kart_wallet", "cod", "khata"] as const;
type PaymentKind = (typeof PAYMENT_KINDS)[number];
const PAYMENT_LABELS: Record<PaymentKind | "online", string> = {
  online: "Paid online",
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
  kart_wallet: "Pakkinti Wallet",
  cod: "Cash on delivery",
  khata: KHATA_PAYMENT,
};
const MAX_QTY = 20; // of one product in one order
const COD_LABELS = ["Cash on delivery", "UPI on delivery", "Pay by UPI on delivery", PAY_AT_STORE];
const unpaid = (kind: string) => kind === "cod" || kind === "khata";
/** False for orders of the test days that were marked paid although no money moved: nothing to give back. */
const moneyCame = (o: OrderRecord) => !!o.paid && (payMode() === "demo" || !!o.paymentId || ["cod", "khata", "kart_wallet"].includes(o.paymentKind ?? ""));

// ---------- Input parsing ----------

/** Accepts the app's cart shape {"12": 2} or a list [{productId: 12, qty: 2}]. */
/** `planned`: for a repeating delivery, so what is sold out right now doesn't matter. */
export async function parseItems(raw: unknown, planned = false): Promise<Record<number, number>> {
  const pairs: [unknown, unknown][] = Array.isArray(raw)
    ? raw.map((x) => [x?.productId ?? x?.id, x?.qty ?? x?.quantity])
    : raw && typeof raw === "object"
      ? Object.entries(raw)
      : [];
  if (!pairs.length) throw new ApiError(400, "empty_cart", "Your cart is empty.");
  if (pairs.length > 60) throw new ApiError(400, "too_many_items", "Too many different items in one order (max 60).");
  const find = await productLookup(pairs.map(([id]) => Number(id)).filter((id) => Number.isInteger(id) && id > 0 && id <= MAX_LINE_ID));
  const items: Record<number, number> = {};
  const unknown: unknown[] = [];
  for (const [id, qty] of pairs) {
    const pid = Number(id);
    if (!Number.isInteger(pid) || !find(pid)) {
      unknown.push(id);
      continue;
    }
    items[pid] = (items[pid] ?? 0) + int(qty, `Quantity of item ${pid}`, 1, MAX_QTY);
  }
  const over = Object.entries(items).find(([, n]) => n > MAX_QTY); // the same product listed twice
  if (over) throw new ApiError(400, "bad_field", `Quantity of item ${over[0]} must be a whole number from 1 to ${MAX_QTY}.`);
  if (unknown.length) throw new ApiError(400, "unknown_product", "Some items are no longer sold. Remove them and try again.", { productIds: unknown });
  const ids = Object.keys(items).map(Number);
  if (shopOfItems(ids) === undefined) throw new ApiError(409, "one_shop", "One order can have items from one shop only. Please order from each shop separately.");
  const rx = ids.flatMap((id) => (find(id)!.rx ? [find(id)!] : []));
  const waiting = ids.map((id) => find(id)!).filter((p) => p.pending);
  if (waiting.length) throw new ApiError(400, "unknown_product", "Some items are no longer sold. Remove them and try again.", { productIds: waiting.map((p) => p.id) });
  if (rx.length) throw new ApiError(409, "needs_prescription", `${rx[0].name} needs a doctor's prescription, so it can't be ordered here. Please buy it at the shop.`, { productIds: rx.map((p) => p.id) });
  const off = ids.map((id) => find(id)!).filter((p) => p.optionOff);
  if (off.length && !planned) throw soldOut(off.map((p) => ({ productId: p.id, wanted: items[p.id], available: 0, name: p.name })));
  return items;
}

const soldOut = (items: { productId: number; wanted: number; available: number; name: string }[]) => new ApiError(409, "out_of_stock", "Some items sold out. Update your cart to continue.", { items });

/** The delivery time picked at checkout; nothing means as soon as possible. */
function parseSlot(v: unknown, now: number): OrderSlot | undefined {
  if (v === undefined || v === null) return undefined;
  const { date, window } = v as Partial<Record<keyof OrderSlot, unknown>>;
  if (typeof date !== "string" || typeof window !== "string" || !openWindows(date, now).includes(window)) {
    throw new ApiError(400, "bad_slot", "That delivery time is no longer free. Please pick another one.");
  }
  return { date, window };
}

function parseTip(v: unknown) {
  return int(v, "tip", 0, 500, 0);
}

// ---------- Bill ----------

/** Who sells and packs an order: the local shop its items come from, or the Pakkinti Basket store for the area. */
type Seller = { id: string; name: string; closed: boolean; local?: LocalShop; fleet: string };
async function sellerOf(items: Record<number, number>, areaId: string): Promise<Seller> {
  const shopId = shopIdOf(Number(Object.keys(items)[0]));
  const near = await storeForArea(areaId); // also the store whose riders bring a local shop's orders
  if (!shopId) return { ...near, fleet: near.id };
  const local = await shopForOrder(shopId);
  return { id: local.id, name: local.name, closed: local.closed, local, fleet: near.id };
}

export type Quote = Awaited<ReturnType<typeof quote>>;

export async function quote(input: { items: Record<number, number>; coupon?: string; tip?: number; areaId?: string; userId?: string; pickup?: boolean; planned?: boolean }, now = Date.now()) {
  const areaId = input.areaId && areaById(input.areaId) ? input.areaId : serviceAreas[0].id;
  const ids = Object.keys(input.items).map(Number);
  const [busyNow, shop, saved] = await Promise.all([input.planned ? false : isBusy(now), sellerOf(input.items, areaId), getSettings()]);
  // A repeating delivery comes on another day (`now` is its time): rain and "closed" of this moment say nothing about it.
  const settings = input.planned ? { ...saved, forceClosed: false, surgeOn: false } : saved;
  const find = await productLookup(ids, shop.id); // a branch has its own prices and products
  const elsewhere = ids.filter((id) => !find(id));
  if (elsewhere.length) throw new ApiError(400, "unknown_product", "Some items are not sold in your area. Remove them and try again.", { productIds: elsewhere });
  const fees = feesFor(settings, areaId, now, busyNow);
  // Always in the answer, so the app knows whether to offer it; `input.pickup` is the customer's choice.
  const place = await pickupPlace(shop.id, shop.local);
  if (input.pickup && !place) throw new ApiError(409, "pickup_off", "This order can't be collected from the store right now. Please choose delivery.");
  const full = computeTotals(input.items, fees, find);
  const t = input.pickup ? pickupTotals(full) : full;
  let couponCode: string | undefined;
  let discount = 0;
  let groupPrice = false;
  let freeDelivery = false;
  if (input.coupon) {
    if (shop.local) throw new ApiError(400, "coupon_not_valid", "Coupons work on Pakkinti Basket's own products, not on orders from local shops.");
    const c = await couponFor(input.coupon, t, input.userId);
    couponCode = c.code;
    discount = couponDiscount(c, t);
    freeDelivery = c.kind === "free-delivery" && discount > 0;
  } else if (!shop.local && !input.planned) {
    // A gym member's group price comes by itself; a coupon takes its place. Repeating deliveries have neither.
    const g = await groupPriceFor(input.userId);
    const off = couponDiscount(g, t);
    if (g && off) [couponCode, discount, groupPrice] = [g.code, off, true];
  }
  const tip = input.pickup ? 0 : (input.tip ?? 0);
  const store = shop.local ? shopHours(input.planned ? { ...shop.local, closed: false } : shop.local, now) : storeState(settings, now);
  return {
    items: Object.entries(input.items).map(([id, qty]) => {
      const p = find(Number(id))!;
      return { productId: p.id, name: p.name, unit: p.unit, price: p.price, mrp: p.mrp, qty, lineTotal: p.price * qty };
    }),
    count: t.count,
    subtotal: t.subtotal,
    mrpTotal: t.mrpTotal,
    saved: t.saved + discount,
    delivery: t.delivery,
    handling: t.handling,
    fees: t.fees,
    coupon: couponCode ?? null,
    groupPrice, // the discount is a gym's group price, which works on every order
    discount,
    ...(freeDelivery ? { freeDelivery } : {}), // the discount is the delivery charge
    tip,
    total: Math.max(0, t.grand - discount + tip),
    toFreeDelivery: t.toFreeDelivery,
    areaId,
    pickup: place,
    accepts: { coupons: !shop.local, khata: !shop.local },
    store: {
      id: shop.id,
      name: shop.name,
      open: store.open && (!shop.closed || !!input.planned),
      opensAt: store.opensAt,
      closesAt: store.closesAt,
      zonePaused: !!settings.zones[areaId]?.paused,
      ...(shop.local ? { local: true, delivers: shop.local.areaIds.includes(areaId) } : {}),
    },
  };
}

// ---------- Orders ----------

// Customer-facing step for each store status (ORDER_STEPS: placed, packed, out, delivered).
const STEP_OF: Record<StoreStatus, number> = { new: 0, accepted: 0, picking: 1, packed: 1, out: 2, delivered: 3, cancelled: 0 };
const ETA_MIN = [10, 7, 4, 0]; // rough minutes left at each step

/** Customers may cancel until the store starts picking. */
export const customerCanCancel = (o: OrderRecord) => {
  if (sharesDelivery(o)) return false; // the neighbours' share was worked out with this home in it
  if (!o.storeStatus) return canCancel(orderProgress(o, Date.now()));
  const s = statusOf(o);
  return s === "new" || s === "accepted";
};

export function toApiOrder(o: OrderRecord, now = Date.now(), forStore = false) {
  const rest: Omit<OrderRecord, "userId"> & { userId?: string; riderAssigned: boolean } = { ...o, riderAssigned: !!o.dispatch };
  delete rest.walletUserId;
  delete rest.paymentId;
  delete rest.refundDue;
  if (forStore) delete rest.deliveryCode; // only the customer may read it out
  else {
    delete rest.userId;
    delete rest.dispatch;
    delete rest.passedBy;
    delete rest.fleet;
  }
  if (!o.storeStatus) {
    // Sample orders from before the store set statuses: the old demo timer.
    const p = orderProgress(o, now);
    return { ...rest, status: p.cancelled ? "cancelled" : ORDER_STEPS[p.step].key, storeStatus: statusOf(o), progress: p, canCancel: canCancel(p) };
  }
  // Tracking follows what the store sets; nothing moves on a timer.
  const st = statusOf(o);
  const step = o.pickup && st === "packed" ? 2 : STEP_OF[st];
  return {
    ...rest,
    status: st === "cancelled" ? "cancelled" : stepsOf(o)[step].key,
    storeStatus: st,
    progress: {
      step,
      delivered: st === "delivered",
      cancelled: st === "cancelled",
      secondsLeft: st === "cancelled" || st === "delivered" || o.pickup ? 0 : o.shop ? shopSecondsLeft(o.shop, o.placedAt, now, st === "out" ? o.statusHistory?.findLast((h) => h.status === "out")?.at : undefined) : ETA_MIN[step] * 60,
      fraction: step / (ORDER_STEPS.length - 1),
    },
    canCancel: customerCanCancel(o),
  };
}

function resolveAddress(user: UserRecord, body: Record<string, unknown>): { text: string; pincode: string; contact?: { name: string; phone: string }; spot?: GeoPoint } {
  if (body.addressId) {
    const a = user.addresses.find((x) => x.id === body.addressId);
    if (!a) throw new ApiError(400, "bad_address", "That address was not found. Pick another one.");
    return { text: `${a.label} · ${formatAddress(a)}`, pincode: a.pincode, contact: { name: a.name, phone: a.phone }, spot: a.spot };
  }
  const text = str(body.address, "address", { max: 300 });
  const pincode = str(body.pincode, "pincode", { max: 6, required: false }) || (text.match(/\b(\d{6})\b/)?.[1] ?? "");
  return { text, pincode, spot: parseSpot(body.spot) ?? undefined };
}

export const formatAddress = (a: Address) =>
  [a.line1, a.area, a.landmark && `Near ${a.landmark}`, a.city, `${a.state} ${a.pincode}`].filter(Boolean).join(", ");

/** An order the customer has paid online (payments.ts): it is placed with the bill they paid. */
export type Prepaid = { paymentId: string; bill: Quote; at: number };

/** One day of a repeating delivery (repeats.ts): paid at the door, at the time of its slot. `unstocked`: dishes cooked for it, not taken off the shelf. */
export type Planned = { id: string; slot: OrderSlot; unstocked: number[]; contact: { name: string; phone: string } };

export async function placePlanned(user: UserRecord, body: Record<string, unknown>, plan: Planned) {
  return (await makeOrder(user, { ...body, payment: { kind: "cod" } }, { plan })) as ReturnType<typeof toApiOrder>;
}

export async function placeOrder(user: UserRecord, body: Record<string, unknown>, via?: OrderRecord["via"], prepaid?: Prepaid, lunch?: (bill: Quote) => OrderLunch) {
  return (await makeOrder(user, body, { via, prepaid, lunch })) as ReturnType<typeof toApiOrder>;
}

/** Every check placeOrder makes, without placing it: what will the customer have to pay online? */
export async function billToPay(user: UserRecord, body: Record<string, unknown>) {
  return (await makeOrder(user, body, { online: true })) as Quote;
}

async function makeOrder(user: UserRecord, body: Record<string, unknown>, { via, prepaid, online, plan, lunch }: { via?: OrderRecord["via"]; prepaid?: Prepaid; online?: true; plan?: Planned; lunch?: (bill: Quote) => OrderLunch }) {
  const now = Date.now();
  await checkNotBlocked(user.id);
  const items = await parseItems(body.items, !!plan);
  const pickup = body.pickup === true;
  const address: ReturnType<typeof resolveAddress> = pickup ? { text: "", pincode: "" } : resolveAddress(user, body);

  // Delivery area, from the pincode and village; the area the app picked settles the rest.
  const picked = typeof body.areaId === "string" ? body.areaId : "";
  const area = pickup ? (areaById(picked) ?? serviceAreas[0]) : address.pincode ? areaForAddress(address.pincode, address.text, picked) : areaById(picked);
  if (!area) throw new ApiError(400, "not_serviceable", notServedText(address.pincode));

  // Marked somewhere else (the shopper's own place, for an order to their parents): better no mark than a wrong one.
  const spot = address.spot && nearArea(address.spot, area) ? address.spot : undefined;

  const pay = (body.payment ?? {}) as Record<string, unknown>;
  const kind = prepaid || online ? "online" : ((typeof pay === "string" ? pay : pay.kind) as PaymentKind);
  // "online" is only for orders that come through payments.ts, never for one that just says so.
  if (!(prepaid || online) && !PAYMENT_KINDS.includes(kind as PaymentKind)) throw new ApiError(400, "bad_payment", `payment.kind must be one of: ${PAYMENT_KINDS.join(", ")}.`);
  if (["upi", "card", "netbanking", "wallet"].includes(kind)) requireDemoPayments("Online payment isn't connected yet. Please choose cash on delivery.");
  // The shop, rider and sales report read this label, so it can't say something the kind doesn't:
  // no "Paid by UPI" on a cash order.
  const label = str(pay.label, "payment.label", { max: 80, required: false });
  const labelOk = kind === "cod" ? COD_LABELS.includes(label) : !["khata", "kart_wallet", "online"].includes(kind) && !/on delivery|at the store|cash|khata/i.test(label);
  const payLabel = pickup && kind === "cod" ? PAY_AT_STORE : (labelOk && label !== PAY_AT_STORE && label) || PAYMENT_LABELS[kind];

  const bill = prepaid?.bill ?? await quote({ items, coupon: str(body.coupon, "coupon", { max: 30, required: false }) || undefined, tip: parseTip(body.tip), areaId: area.id, userId: user.id, pickup, planned: !!plan }, plan ? istTime(plan.slot.date, windowOf(plan.slot.window)!.from) : now);
  const shop = await sellerOf(items, area.id);
  const platformFee = platformFeeFor(!!shop.local);
  if (!pickup && shop.local && !shop.local.areaIds.includes(area.id)) throw new ApiError(409, "shop_not_here", `${shop.name} doesn't deliver to ${area.name}. Pick another address or another shop.`);
  if (shop.local && kind === "khata") throw new ApiError(400, "khata_not_here", "Khata works on Pakkinti Basket's own products, not on orders from local shops.");
  // How local shops get their share of online payments is not decided yet.
  if (shop.local && kind === "online") throw new ApiError(400, "online_not_here", "Orders from local shops are paid in cash on delivery for now.");
  if (shop.closed && !prepaid && !plan) throw new ApiError(409, "store_closed", `${shop.name} is closed right now. Please try again later.`);
  if (!pickup && bill.store.zonePaused) throw new ApiError(409, "zone_paused", `Deliveries to ${area.name} are paused right now. Please try again later.`);
  if (!bill.store.open) throw new ApiError(409, "store_closed", shop.local ? `${shop.name} is closed now. It opens at ${bill.store.opensAt}.` : `The store is closed now. We open at ${bill.store.opensAt}.`);
  if (kind === "cod" && bill.total > COD_LIMIT) throw new ApiError(400, "cod_limit", `Cash on delivery is available up to ₹${COD_LIMIT}. Choose another payment method.`);
  if (!prepaid && typeof body.expectedTotal === "number" && body.expectedTotal !== bill.total) {
    throw new ApiError(409, "price_changed", `Prices changed: your total is now ₹${bill.total}. Please check and try again.`, { quote: bill });
  }

  const slot = plan?.slot ?? parseSlot(body.slot, prepaid?.at ?? now);
  if (slot && shop.local && !plan) throw new ApiError(400, "bad_slot", "Local shops deliver right away. A later time can't be picked.");
  const note = str(body.note, "note", { max: 120, required: false });

  let together: Order["together"];
  if (body.together !== undefined && body.together !== null) {
    try {
      const g = await checkJoin(body.together, user, { areaId: area.id, pickup, local: !!shop.local, slot: !!slot, subtotal: bill.subtotal });
      together = { code: g.code, closesAt: g.closesAt, ...(bill.freeDelivery ? { free: true as const } : {}) };
    } catch (e) {
      if (!prepaid || !(e instanceof ApiError)) throw e;
      // Paid for, but the shared order closed meanwhile: it goes on its own, at the charge they paid.
      together = { code: String(body.together).slice(0, 20), closesAt: now, homes: 1 };
    }
  }
  const forOther = pickup ? undefined : (body.forOther as Order["forOther"] | undefined);

  // Family account: the owner can order for anyone in it, everyone else only as themselves.
  const family = await getStore().familyOf(user.id);
  const me = family?.members.find((m) => m.userId === user.id);
  const wanted = (body.orderedBy as { id?: unknown } | undefined)?.id;
  const buyer = (me?.owner && family!.members.find((m) => m.id === wanted)) || me;

  // Half and full, with or without raita, come off the same shelf.
  const units: Record<number, number> = {};
  for (const [id, qty] of Object.entries(items)) if (!plan?.unstocked.includes(baseId(Number(id)))) units[baseId(Number(id))] = (units[baseId(Number(id))] ?? 0) + qty;

  if (online) {
    // Looked at again when the order is placed; this is so that nobody pays for something they can't get.
    const [stock, spent] = await Promise.all([getStore().stock(Object.keys(units).map(Number), shop.id), buyer?.limit ? getStore().memberSpend([buyer.id], startOfMonthIST(now)) : null]);
    const short = Object.entries(units).flatMap(([id, wanted]) => ((stock[Number(id)] ?? 0) < wanted ? [{ productId: Number(id), wanted, available: stock[Number(id)] ?? 0 }] : []));
    if (short.length) throw await soldOutLines(short, items, shop.id);
    if (buyer?.limit) checkLimit(buyer.name, buyer.limit, spent?.[buyer.id] ?? 0, bill.total);
    return bill;
  }
  const pretend = kind === "kart_wallet" ? await pretendMoney(family?.ownerId ?? user.id) : 0;

  try {
    // Stock is checked and taken in the same step, so two orders can't both get the last unit.
    const find = await productLookup(Object.keys(items).map(Number), shop.id);
    const order = await getStore().createOrder(units, (id) => ({
      id,
      userId: user.id,
      placedAt: now,
      storeStatus: "new",
      statusHistory: [{ status: "new", at: now, by: "customer" }],
      lines: Object.entries(items).map(([pid, qty]): OrderLine => {
        const p = find(Number(pid))!;
        const { price, mrp } = bill.items.find((x) => x.productId === p.id) ?? p; // as on the bill
        return { productId: p.id, slug: p.slug, name: p.name, icon: p.icon, unit: p.unit, ...(p.size ? { size: p.size } : {}), ...(p.extras ? { extras: p.extras } : {}), price, mrp, qty, ...(plan?.unstocked.includes(baseId(p.id)) ? { unstocked: true as const } : {}) };
      }),
      subtotal: bill.subtotal,
      saved: bill.saved,
      delivery: bill.delivery,
      handling: bill.handling,
      total: bill.total,
      address: pickup ? `Store pickup · ${bill.pickup!.name}, ${bill.pickup!.address}` : address.text,
      ...(pickup ? { pickup: bill.pickup! } : {}),
      ...(spot ? { spot } : {}),
      payment: payLabel,
      paymentKind: kind,
      paid: !unpaid(kind),
      ...(prepaid ? { paymentId: prepaid.paymentId } : {}),
      rider: SAMPLE_DATA && !pickup ? DEMO_RIDERS[Math.floor(Math.random() * DEMO_RIDERS.length)].card : NO_RIDER,
      areaId: area.id,
      ...(shop.id !== MAIN_STORE ? { storeId: shop.id } : {}),
      ...(shop.local ? { shop: shopOnOrder(shop.local, area), fleet: shop.fleet } : {}),
      contact: plan?.contact ?? address.contact ?? { name: user.name ?? "", phone: user.phone },
      deliveryCode: String(randomInt(1000, 10000)),
      ...(via ? { via } : {}),
      ...(slot ? { slot } : {}),
      ...(plan ? { repeat: { id: plan.id, date: plan.slot.date } } : {}),
      ...(note ? { note } : {}),
      ...(together ? { together } : {}),
      ...(lunch ? { lunch: lunch(bill) } : {}),
      ...(bill.tip ? { tip: bill.tip } : {}),
      ...(platformFee ? { platformFee } : {}),
      ...(bill.fees.length ? { fees: bill.fees } : {}),
      ...(bill.coupon ? { coupon: bill.coupon, discount: bill.discount } : {}),
      ...(forOther && typeof forOther.name === "string" && typeof forOther.phone === "string"
        ? { forOther: { name: forOther.name.slice(0, 60), phone: forOther.phone.slice(0, 15), hidePrices: !!forOther.hidePrices } }
        : {}),
      ...(buyer ? { orderedBy: { id: buyer.id, name: buyer.name } } : {}),
      ...(family && family.ownerId !== user.id ? { walletUserId: family.ownerId } : {}),
    }), {
      userId: user.id,
      walletUserId: family?.ownerId ?? user.id,
      walletAmount: kind === "kart_wallet" ? bill.total : 0,
      khata: kind === "khata",
      coupon: (!bill.groupPrice && bill.coupon) || undefined,
      member: buyer?.limit ? { id: buyer.id, since: startOfMonthIST(now) } : undefined,
      check: ({ balance: all, khata, memberSpent = 0, couponUsed: used }) => {
        if (used) throw couponUsed(bill.coupon!); // two orders at once can't both use it
        if (buyer?.limit) checkLimit(buyer.name, buyer.limit, memberSpent, bill.total);
        const balance = Math.max(0, all - pretend);
        if (kind === "kart_wallet" && balance < bill.total) {
          throw new ApiError(409, "wallet_low", `Your Pakkinti wallet has ₹${balance}. Add money or choose another payment method.`, { balance });
        }
        if (khata) {
          if (khata.account?.status !== "approved") throw new ApiError(409, "khata_not_active", "Your khata is not active yet. Choose another payment method.");
          const { available } = summaryOf(khata, now);
          if (bill.total > available) throw new ApiError(409, "khata_limit", `Only ₹${available} left on your khata this month`, { available });
        }
      },
    }, shop.id);
    // Joined before anyone is told, because it may close the shared order (the last home) or come too late for it.
    const joins = !!order.together && order.together.homes === undefined;
    const placed = joins ? await joinTogether(order) : order;
    if (!joins || placed.together?.homes === undefined) {
      await notifyOrder(placed, "new");
      if (!plan) alertOwner(placed, "new"); // the store hears once about all of a day's repeating deliveries
    }
    return toApiOrder(placed, now);
  } catch (e) {
    throw e instanceof OutOfStock ? await soldOutLines(e.items, items, shop.id) : e;
  }
}

/** Named by cart line, so the app can mark the right ones. */
async function soldOutLines(short: OutOfStock["items"], items: Record<number, number>, storeId: string) {
  const ids = Object.keys(items).map(Number);
  const find = await productLookup(ids, storeId);
  return soldOut(short.flatMap((x) => ids.filter((id) => baseId(id) === x.productId).map((id) => ({ ...x, productId: id, name: find(id)?.name ?? "" }))));
}

/** What a family member may still spend this month. */
function checkLimit(name: string, limit: number, spent: number, total: number) {
  const left = Math.max(0, limit - spent);
  if (total > left) throw new ApiError(409, "family_limit", `${name} can spend ₹${limit} a month on the family account. ₹${left} is left.`, { limit, spent, left });
}

export async function listOrders(user: UserRecord, limit = 50) {
  await closeDue();
  const now = Date.now();
  const [orders, reviewState] = await Promise.all([getStore().listOrders(user.id, limit), reviewStates(user.id)]);
  return orders.map((o) => ({ ...toApiOrder(o, now), ...reviewState(o) }));
}

export async function getOrder(user: UserRecord, id: string) {
  let o = await getStore().getOrder(user.id, id);
  if (o?.together && o.together.homes === undefined && !waitsForNeighbours(o, Date.now())) {
    await release(id, { mayWait: true });
    o = await getStore().getOrder(user.id, id);
  }
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  return { ...toApiOrder(o), ...(await reviewStates(user.id))(o) };
}

export async function cancelOrder(user: UserRecord, id: string, reason: string) {
  await release(id, { mayWait: true });
  const now = Date.now();
  const o = await getStore().changeOrder(id, user.id, (o) => {
    if (o.cancelledAt) throw new ApiError(409, "already_cancelled", "This order is already cancelled.");
    if (sharesDelivery(o) && isOpen(statusOf(o))) throw new ApiError(409, "cannot_cancel", "Your neighbours are sharing this delivery, so it can't be cancelled now. Please call the store if there is a problem.");
    if (!customerCanCancel(o)) throw new ApiError(409, "cannot_cancel", "This order is already being packed, so it can't be cancelled.");
    return cancelled(o, reason, "customer", now);
  });
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  sendRefundsSoon(o);
  await notifyOrder(o, "cancelled");
  await notifyRiders(o, "cancelled");
  alertOwner(o, "cancelled");
  return toApiOrder(o, now);
}

function cancelled(o: OrderRecord, reason: string, by: "customer" | "store", now: number) {
  const back = o.packRefund ?? 0; // already refunded at packing for items that weren't there
  const refund = moneyCame(o) ? o.total - back : 0;
  // A cancelled khata order drops off the dues by itself, so its packing refund is taken back.
  const undo = o.paymentKind === "khata" ? back : 0;
  const order: OrderRecord = {
    ...o,
    cancelledAt: now,
    cancel: { reason, by, refund, refundTo: !refund ? "none" : o.paymentId ? "source" : "wallet" },
    ...(o.storeStatus ? { storeStatus: "cancelled" as const, statusHistory: [...(o.statusHistory ?? []), { status: "cancelled" as const, at: now, by }] } : {}),
  };
  if (undo) return { order, refund: -undo, refundTo: "khata" as const, refundNote: `Refund taken back: order #${o.id} was cancelled`, restock: true };
  return { ...(refund ? giveBack(order, refund) : { order }), restock: true };
}

// ---------- Store team (admin and packers) ----------

export type StaffRole = "admin" | "owner" | "packer";
const PACKER_CAN: StoreStatus[] = ["accepted", "picking", "packed", "out"];

export const isCod = (o: OrderRecord) => o.paymentKind === "cod";

/** The order moved on to `next`, with its times filled in. */
export function advanced(o: OrderRecord, next: StoreStatus, by: string, now: number): OrderRecord {
  const f = { lines: {}, ...o.fulfilment };
  if (["picking", "packed", "out", "delivered"].includes(next)) f.startedAt ??= now;
  if (["packed", "out", "delivered"].includes(next)) f.packedAt ??= now;
  if (["out", "delivered"].includes(next)) f.handedAt ??= now;
  if (next === "delivered") f.deliveredAt = now;
  const order: OrderRecord = { ...o, storeStatus: next, statusHistory: [...(o.statusHistory ?? []), { status: next, at: now, by }], fulfilment: f };
  if (next === "delivered" && isCod(o) && o.dispatch?.pickedAt && !o.dispatch.failed) {
    // Marked delivered by the store: the rider still took the cash.
    order.dispatch = { ...o.dispatch, collected: o.dispatch.collected ?? { method: "cash", amount: o.total - (o.packRefund ?? 0), at: now } };
    order.paid = true;
  }
  if (next === "delivered" && isCod(o) && o.pickup) order.paid = true; // paid at the counter
  return order;
}

/** Whether an owner of `storeId` may see this order (no storeId: the admin, every order). */
export const inShop = (o: OrderRecord, storeId?: string) => !storeId || storeIdOf(o) === storeId;

/**
 * Moves an order forward (never back). Packers can't mark delivered, except an order the customer
 * collects. For that one "out" means handed to the customer, so it is delivered. `code`: what the
 * customer showed; when the store types one it must be right.
 */
export async function setOrderStatus(id: string, to: unknown, staff: { id: string; role: StaffRole }, storeId?: string, code?: unknown) {
  if (typeof to !== "string" || !STORE_STATUSES.includes(to as StoreStatus) || to === "cancelled" || to === "new") {
    throw new ApiError(400, "bad_status", "status must be one of: accepted, picking, packed, out, delivered. To cancel use /cancel.");
  }
  let next = to as StoreStatus;
  const given = str(code, "code", { max: 10, required: false });
  await release(id, { storeId });
  const now = Date.now();
  const o = await getStore().changeOrder(id, null, (o) => {
    if (!inShop(o, storeId)) throw new ApiError(404, "not_found", "Order not found.");
    next = o.pickup && to === "out" ? "delivered" : (to as StoreStatus);
    if (staff.role === "packer" && !o.pickup && !PACKER_CAN.includes(next)) throw new ApiError(403, "forbidden", "Only the store admin can mark an order delivered.");
    const from = statusOf(o);
    if (!isOpen(from)) throw new ApiError(409, "order_closed", `This order is already ${from}.`);
    if (o.storeStatus && STORE_STATUSES.indexOf(next) <= STORE_STATUSES.indexOf(from)) {
      throw new ApiError(409, "status_backwards", `This order is already ${from}; it can only move forward.`);
    }
    if (o.pickup && next === "delivered" && given && given !== o.deliveryCode) throw new ApiError(409, "wrong_code", "That is not the code of this order. Ask the customer to open the order and read it again.");
    const order = advanced(o, next, staff.id, now);
    const withPacker: OrderRecord = { ...order, fulfilment: { ...order.fulfilment!, packer: order.fulfilment!.packer ?? staff.id } };
    return withPacker.fulfilment?.packedAt ? settlePacking(withPacker) : { order: withPacker };
  });
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  sendRefundsSoon(o);
  await notifyOrder(o, next);
  await notifyRiders(o, next);
  if (next === "delivered") await settleTrip(o);
  return toApiOrder(o, now, true);
}

/**
 * Once packed: replacements the customer didn't answer are left out, and items the store
 * didn't have (or the customer declined, or cheaper replacements) are refunded once.
 * Orders paid online get it back in the bank, wallet orders in the Pakkinti wallet, khata orders off the khata; cash orders just pay less.
 */
export function settlePacking(o: OrderRecord) {
  if (o.packRefund !== undefined || !o.fulfilment) return { order: o };
  const lines = { ...o.fulfilment.lines };
  for (const [id, pl] of Object.entries(lines)) if (pl.sub?.status === "pending") lines[Number(id)] = { ...pl, sub: { ...pl.sub, status: "rejected" as const } };
  const order: OrderRecord = { ...o, fulfilment: { ...o.fulfilment, lines } };
  const amount = Math.min(refundOf(order), order.total);
  order.packRefund = amount;
  const khata = order.paymentKind === "khata";
  if (!amount || (!moneyCame(order) && !khata)) return { order };
  return giveBack(order, amount, `Refund for items not in order #${order.id}`);
}

/** Store cancels: allowed until the rider has the bag, or when the rider brings it back. Paid orders are refunded the way they were paid. */
export async function storeCancelOrder(id: string, reason: string, storeId?: string) {
  await release(id, { storeId, mayWait: true });
  const now = Date.now();
  const o = await getStore().changeOrder(id, null, (o) => {
    if (!inShop(o, storeId)) throw new ApiError(404, "not_found", "Order not found.");
    const from = statusOf(o);
    if (!isOpen(from) || (from === "out" && !o.dispatch?.failed)) throw new ApiError(409, "cannot_cancel", `This order is ${from}, so it can't be cancelled.`);
    return cancelled(o, reason, "store", now);
  });
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  sendRefundsSoon(o);
  await notifyOrder(o, "cancelled");
  await notifyRiders(o, "cancelled");
  await settleTrip(o);
  return toApiOrder(o, now, true);
}

export async function storeOrders(q: { limit: number; offset: number; status?: string | null; since?: number; storeId?: string }) {
  const status = q.status === "open" || STORE_STATUSES.includes(q.status as StoreStatus) ? (q.status as StoreStatus | "open") : undefined;
  if (q.status && !status) throw new ApiError(400, "bad_status", `status must be open or one of: ${STORE_STATUSES.join(", ")}.`);
  await closeDue();
  const now = Date.now();
  const { orders, total } = await getStore().allOrders({ limit: q.limit, offset: q.offset, status, since: q.since, storeId: q.storeId });
  return { orders: orders.map((o) => toApiOrder(o, now, true)), total };
}

/** storeId: an owner sees only their own shop's orders (others answer "not found"). */
export async function storeOrder(id: string, storeId?: string) {
  const o = await getStore().findOrder(id);
  if (!o || !inShop(o, storeId)) throw new ApiError(404, "not_found", "Order not found.");
  return toApiOrder(o, Date.now(), true);
}
