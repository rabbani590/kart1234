// Finds the invented customers and orders (seed.ts) that a live database got when it was new.
// The live site removes them when it starts (postgres.ts); anything a real person added since stays.
import { isSampleOrder } from "@/lib/orders";
import { sampleCustomers } from "./seed";
import type { OrderRecord, UserRecord } from "./types";

const { users: SAMPLE_USERS, txn } = sampleCustomers();
export const SAMPLE_USER_IDS = SAMPLE_USERS.map((u) => u.id);
export const SAMPLE_TXN_ID = txn.id;

/** What the database holds for one sample customer. */
export type SampleRow = {
  user: UserRecord;
  orders: OrderRecord[]; // all of theirs
  hasWelcomeMoney: boolean;
  /** Real activity besides orders: other wallet entries, khata, family, regular list, a phone with the app. */
  used: boolean;
};

export type SampleFix = { user: UserRecord; after: UserRecord | null; orders: OrderRecord[]; welcomeMoney: boolean };

/** What removing the samples does to this customer; null when there is nothing invented left. */
export function sampleFix({ user, orders, hasWelcomeMoney, used }: SampleRow): SampleFix | null {
  const sample = SAMPLE_USERS.find((u) => u.id === user.id);
  if (!sample || user.phone !== sample.phone) return null; // deleted account
  const fake = orders.filter(isSampleOrder);
  const after: UserRecord = {
    ...user,
    addresses: user.addresses.filter((a) => !sample.addresses.some((b) => a.id === b.id && a.line1 === b.line1 && a.phone === b.phone)),
    wallet: hasWelcomeMoney ? Math.max(0, user.wallet - txn.amount) : user.wallet,
  };
  if (after.name === sample.name) delete after.name;
  if (after.email === sample.email) delete after.email;
  const real = used || fake.length < orders.length || after.addresses.length > 0 || !!after.name || !!after.email;
  if (!real) return { user, after: null, orders: fake, welcomeMoney: hasWelcomeMoney };
  const invented = fake.length > 0 || hasWelcomeMoney || after.addresses.length < user.addresses.length || after.name !== user.name || after.email !== user.email;
  return invented ? { user, after, orders: fake, welcomeMoney: hasWelcomeMoney } : null;
}
