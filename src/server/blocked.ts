// Customers the admin has stopped from ordering (fake orders, refused deliveries...). They can
// still log in, see their orders and delete their account.
import { getStore } from "./db";
import { ApiError } from "./http";

const KEY = "blocked_customers";
export type Block = { at: number; reason: string };
type Blocks = Record<string, Block>;

export const blockedCustomers = async (): Promise<Blocks> => (await getStore().getDoc<Blocks>(KEY)) ?? {};

/** reason null lets the customer order again. */
export function setBlocked(userId: string, reason: string | null) {
  return getStore().updateDoc<Blocks, Block | null>(KEY, (cur) => {
    const value = { ...cur };
    if (reason === null) delete value[userId];
    else value[userId] = { at: Date.now(), reason };
    return { value, result: value[userId] ?? null };
  });
}

export async function checkNotBlocked(userId: string) {
  if ((await blockedCustomers())[userId]) throw new ApiError(403, "account_blocked", "This account can't place orders right now. Please contact the store.");
}
