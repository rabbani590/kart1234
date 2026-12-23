// Riders and store owners who ask to have their account deleted (Google Play requires that they can).
// They ask in the Partner app; the admin settles the money and then deletes, so nobody loses pay
// and no store cash goes missing. Requests are kept in the "partner_closings" document.
import { getStore, newId } from "./db";
import { ApiError } from "./http";
import { logChange } from "./changes";
import { closeRider, riderProfile } from "./riders";
import { riderPay } from "./rider-pay";
import { removePayout, shopMoney } from "./shop-money";
import { closeStoreAccount, isLocalShop, storeById } from "./stores";
import { MAIN_STORE } from "./store/types";
import type { RiderRecord } from "./store/rider-types";

export type Closing = { id: string; role: "rider" | "store"; ref: string; name: string; phone: string; at: number };

const DOC = "partner_closings";
const change = <R>(fn: (list: Closing[]) => { list: Closing[]; result: R }) =>
  getStore().updateDoc<Closing[], R>(DOC, (cur) => {
    const { list, result } = fn(cur ?? []);
    return { value: list, result };
  });
const all = async () => (await getStore().getDoc<Closing[]>(DOC)) ?? [];

type Who = Pick<Closing, "role" | "ref" | "name" | "phone">;
const same = (w: Pick<Closing, "role" | "ref">) => (x: Closing) => x.role === w.role && x.ref === w.ref;

export const riderWho = (r: RiderRecord): Who => ({ role: "rider", ref: r.id, name: r.name, phone: r.phone });
export const ownerWho = (s: { storeId: string; storeName: string; phone: string }): Who => ({ role: "store", ref: s.storeId, name: s.storeName, phone: s.phone });

/** When they asked, or null. */
export async function closingOf(w: Who) {
  return { requestedAt: (await all()).find(same(w))?.at ?? null };
}

/** Asking twice keeps the first date. */
export async function askClosing(w: Who) {
  if (w.role === "rider" && (await getStore().rider(w.ref))?.demo) throw new ApiError(409, "demo_login", "This is a demo login. It can't be deleted.");
  if (w.role === "store" && !(await storeById(w.ref))) throw new ApiError(409, "demo_login", "This is a demo login. It can't be deleted.");
  return change((list) => {
    const had = list.find(same(w));
    const at = had?.at ?? Date.now();
    return { list: had ? list : [...list, { id: newId("close"), ...w, at }], result: { requestedAt: at } };
  });
}

/** They want to stay after all. */
export async function keepAccount(w: Who) {
  return change((list) => ({ list: list.filter((x) => !same(w)(x)), result: { requestedAt: null } }));
}

// ---------- Admin ----------

/** Oldest first. `blocker`: what stands in the way of deleting now. `due`: rupees still to be paid to them (below 0: they owe us). */
export async function listClosings() {
  return Promise.all((await all()).map(async (c) => ({ ...c, blocker: (await blockerOf(c)) ?? "", due: await dueOf(c) })));
}

async function dueOf(c: Closing) {
  if (c.role === "rider") return (await getStore().rider(c.ref)) ? (await riderPay(c.ref)).due : 0;
  return isLocalShop(await storeById(c.ref)) ? (await shopMoney(c.ref)).due : 0;
}

async function blockerOf(c: Closing): Promise<string | null> {
  const store = getStore();
  if (c.role === "rider") {
    const r = await store.rider(c.ref);
    if (!r) return null;
    if ((await store.riderOrders(r.id, { state: "open", limit: 1 })).length) return "This rider still has an order to deliver.";
    const { cashInHand } = await riderProfile(r);
    return cashInHand > 0 ? `This rider still holds ₹${cashInHand} of store cash. Record it on the Riders page first.` : null;
  }
  if (c.ref === MAIN_STORE) return "This is the main store. Give it a new owner on the Stores page instead.";
  return (await store.allOrders({ limit: 1, offset: 0, status: "open", storeId: c.ref })).total ? "This shop still has open orders." : null;
}

/** Deletes the login, personal details, papers and bank details. Order records stay for the accounts. */
export async function completeClosing(id: string) {
  const c = (await all()).find((x) => x.id === id);
  if (!c) throw new ApiError(404, "not_found", "This request is already answered.");
  const blocker = await blockerOf(c);
  if (blocker) throw new ApiError(409, "not_settled", blocker);
  let applicationId: string | undefined;
  if (c.role === "rider") applicationId = await closeRider(c.ref);
  else {
    const old = await closeStoreAccount(c.ref);
    applicationId = old.applicationId;
    await removePayout(c.ref);
    await getStore().deleteFiles(old.pictures);
  }
  if (applicationId) await getStore().deleteApplications([applicationId]);
  await change((list) => ({ list: list.filter((x) => x.id !== id), result: undefined }));
  await logChange({ kind: "store", storeId: c.role === "store" ? c.ref : undefined, what: c.role === "rider" ? `Rider ${c.ref}: account deleted on request` : `${c.name}: account deleted on request`, ref: c.ref, fields: [{ field: "account", from: "open", to: "deleted" }] });
}
