// The Pakkinti wallet. A family shares the owner's wallet: everyone in it pays from it, adds
// money to it and gets refunds into it. A member's own balance waits until they leave.
import { ApiError, int, str } from "./http";
import { getStore, type UserRecord } from "./db";
import { requireDemoPayments } from "./payments-mode";
import { realBalance } from "./wallet-real";

const TOPUP_METHODS = ["UPI", "Card", "Netbanking"];
const MAX_BALANCE = 100_000;

export async function walletView(user: UserRecord) {
  const f = await getStore().familyOf(user.id);
  const ownerId = f?.ownerId ?? user.id;
  const w = await getStore().wallet(ownerId);
  const own = ownerId !== user.id ? await realBalance(user.id, user.wallet) : undefined;
  return {
    ...w,
    balance: await realBalance(ownerId, w.balance),
    shared: f ? { family: f.name, owner: f.members.find((m) => m.owner)?.name ?? "" } : null,
    ...(own !== undefined ? { ownBalance: own } : {}),
  };
}

const full = () => new ApiError(400, "wallet_full", `Your wallet can hold up to ₹${MAX_BALANCE}.`);

/** The amount to add, checked before the customer pays it online. */
export async function topUpAmount(user: UserRecord, raw: unknown) {
  const amount = int(raw, "amount", 10, 10_000);
  if ((await walletView(user)).balance + amount > MAX_BALANCE) throw full();
  return amount;
}

/** Money the customer really paid (payments.ts). `id` keeps it from being added twice. */
export async function addPaidMoney(user: UserRecord, amount: number, note: string, id: string) {
  const f = await getStore().familyOf(user.id);
  await getStore().creditWallet(f?.ownerId ?? user.id, amount, note, undefined, id);
}

/** Pretend top-up, on test copies of the site only. */
export async function topUp(user: UserRecord, body: Record<string, unknown>) {
  const amount = int(body.amount, "amount", 10, 10_000);
  const method = str(body.method, "method", { max: 20, required: false }) || "UPI";
  if (!TOPUP_METHODS.includes(method)) throw new ApiError(400, "bad_field", `method must be one of: ${TOPUP_METHODS.join(", ")}.`);
  requireDemoPayments();
  const f = await getStore().familyOf(user.id);
  await getStore().creditWallet(f?.ownerId ?? user.id, amount, `Added money via ${method}`, (balance) => {
    if (balance + amount > MAX_BALANCE) throw full();
  });
  return walletView(user);
}
