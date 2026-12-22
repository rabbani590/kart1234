// Refer a friend: a customer shares a code, a new customer enters it before their first order,
// and both get the wallet reward once that first order is delivered. The rewards are the ones
// promised when the friend joined, also if the admin changes or stops the offer later.
import { randomInt } from "node:crypto";
import { SITE_URL } from "@/lib/site";
import { getStore, newId, type OrderRecord, type UserRecord } from "./db";
import { ApiError, str } from "./http";
import { promotions } from "./promotions";
import { isDeleted, statusOf } from "./store/types";

const MAX_FRIENDS = 25; // per customer, against made-up friends
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

const freshCode = () => Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join("");

async function codeOf(userId: string) {
  for (let i = 0; i < 5; i++) {
    const code = await getStore().referralCode(userId, freshCode());
    if (code) return code;
  }
  throw new Error("could not make a referral code");
}

/** New: nothing ordered yet, apart from orders that were cancelled. */
const isNew = async (userId: string) => (await getStore().listOrders(userId, 50)).every((o) => o.cancelledAt);

export async function myReferrals(user: UserRecord) {
  const { referral: rules } = await promotions();
  const store = getStore();
  const [friends, mine] = await Promise.all([store.referralsBy(user.id), store.referralOf(user.id)]);
  const code = rules.on ? await codeOf(user.id) : null;
  return {
    on: rules.on,
    code,
    link: code ? `${SITE_URL}/invite?code=${code}` : null,
    ...(rules.on ? { referrerReward: rules.referrerReward, friendReward: rules.friendReward, minOrder: rules.minOrder } : {}),
    // No names or numbers of friends: they never agreed to share them.
    friends: friends.map((r) => ({ joinedAt: r.at, rewardedAt: r.rewardedAt ?? null, reward: r.rewardedAt ? (r.referrerReward ?? 0) : (r.promised.referrer) })),
    earned: friends.reduce((n, r) => n + (r.referrerReward ?? 0), 0),
    joined: mine ? { rewardedAt: mine.rewardedAt ?? null, reward: mine.rewardedAt ? (mine.friendReward ?? 0) : mine.promised.friend, minOrder: mine.promised.minOrder } : null,
    canJoin: rules.on && !mine && (await isNew(user.id)),
  };
}

export async function joinWithCode(user: UserRecord, body: Record<string, unknown>) {
  const { referral: rules } = await promotions();
  if (!rules.on) throw new ApiError(409, "referrals_off", "There is no invite offer right now.");
  const code = str(body.code, "code", { max: 20 }).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const store = getStore();
  const referrerId = await store.referrerOf(code);
  if (!referrerId || !(await store.findUser(referrerId))) throw new ApiError(404, "bad_code", "That invite code doesn't exist. Check it with your friend.");
  if (referrerId === user.id) throw new ApiError(409, "own_code", "This is your own code. Share it with a friend.");
  if (await store.referralOf(user.id)) throw new ApiError(409, "already_used", "You have already used an invite code.");
  if (!(await isNew(user.id))) throw new ApiError(409, "not_new", "Invite codes are for new customers, before their first order.");
  const added = await store.addReferral(
    { friendId: user.id, referrerId, at: Date.now(), promised: { referrer: rules.referrerReward, friend: rules.friendReward, minOrder: rules.minOrder } },
    MAX_FRIENDS,
  );
  if (!added) throw new ApiError(409, "code_full", "This invite code can't be used any more.");
  return myReferrals(user);
}

/** Called when an order is delivered. Pays once, for the friend's first delivered order that is big enough. */
export async function rewardFor(o: OrderRecord) {
  const store = getStore();
  const r = await store.referralOf(o.userId);
  if (!r || r.rewardedAt || statusOf(o) !== "delivered") return;
  if (o.subtotal - (o.discount ?? 0) - (o.packRefund ?? 0) < r.promised.minOrder) return;
  const paid = await store.rewardReferral(o.userId, { orderId: o.id, at: Date.now(), referrer: r.promised.referrer, friend: r.promised.friend });
  if (!paid) return;
  const tell = (userId: string, amount: number, why: string, whyTe: string) =>
    amount
      ? store.addNotification({
          id: newId("ntf"), userId, at: Date.now(), kind: "wallet", read: false,
          title: `₹${amount} added to your wallet`, body: why,
          titleTe: `మీ వాలెట్‌లో ₹${amount} చేరింది`, bodyTe: whyTe,
        })
      : undefined;
  if (await store.findUser(r.referrerId)) await tell(r.referrerId, r.promised.referrer, "Your friend got their first order. Thank you for inviting them!", "మీ స్నేహితుడికి మొదటి ఆర్డర్ అందింది. ఆహ్వానించినందుకు ధన్యవాదాలు!");
  await tell(o.userId, r.promised.friend, "Your welcome reward for joining with a friend's invite.", "స్నేహితుడి ఆహ్వానంతో చేరినందుకు మీ స్వాగత బహుమతి.");
}

/** Admin: how referrals are doing. */
export async function referralReport() {
  const { list, ...totals } = await getStore().referrals(50);
  const users = new Map(await Promise.all([...new Set(list.flatMap((r) => [r.friendId, r.referrerId]))].map(async (id) => [id, await getStore().findUser(id)] as const)));
  const who = (id: string) => {
    const u = users.get(id);
    return u && !isDeleted(u) ? { id, name: u.name ?? "", phone: u.phone } : { id, name: "Deleted customer", phone: "" };
  };
  return { ...totals, latest: list.map((r) => ({ friend: who(r.friendId), referrer: who(r.referrerId), at: r.at, rewardedAt: r.rewardedAt ?? null, orderId: r.orderId ?? null, paid: (r.referrerReward ?? 0) + (r.friendReward ?? 0) })) };
}
