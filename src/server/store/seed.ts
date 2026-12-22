// What every store starts with (and goes back to on reset): the shelf stock and, on test
// copies only, two dummy customers with their orders.
import { products } from "@/lib/data/products";
import { seedOrders } from "@/lib/orders";
import { SAMPLE_DATA } from "@/lib/sample-data";
import type { Address } from "@/lib/types";
import type { OrderRecord, UserRecord, WalletTxn } from "./types";

const DEMO_ADDRESS: Address = {
  id: "addr-demo-home",
  label: "Home",
  name: "Ravi Teja",
  phone: "9876543210",
  line1: "H.No 4-12, 1st floor",
  area: "Main Road, near RTC bus stand",
  landmark: "Opp. SBI",
  city: "Vuyyuru",
  state: "Andhra Pradesh",
  pincode: "521165",
  isDefault: true,
};

// The live site starts with empty shelves: the store counts its own products.
// Same rough numbers every time: most items plenty, every 7th low, every 23rd sold out.
export function seedStock() {
  const stock: Record<number, number> = {};
  if (!SAMPLE_DATA) return stock;
  for (const p of products) stock[p.id] = p.id % 23 === 0 ? 0 : p.id % 7 === 0 ? 4 : 40 + (p.id % 5) * 10;
  return stock;
}

/** The invented customers and their welcome money. Also used to find them again on the live site (sample.ts). */
export function sampleCustomers(): { users: UserRecord[]; txn: WalletTxn & { userId: string } } {
  const t = Date.parse("2026-11-01T10:00:00+05:30");
  const ravi: UserRecord = {
    id: "usr_demo_ravi",
    phone: "9876543210",
    name: "Ravi Teja",
    email: "ravi@example.com",
    createdAt: t,
    addresses: [DEMO_ADDRESS],
    wallet: 150,
  };
  const lakshmi: UserRecord = {
    id: "usr_demo_lakshmi",
    phone: "9123456789",
    name: "Lakshmi",
    createdAt: t,
    addresses: [
      { ...DEMO_ADDRESS, id: "addr-demo-l1", name: "Lakshmi", phone: "9123456789", line1: "Flat 202, Sai Residency", area: "Kankipadu Road", landmark: "", city: "Kankipadu", pincode: "521151" },
    ],
    wallet: 0,
  };
  return { users: [ravi, lakshmi], txn: { id: "wt_demo_1", userId: ravi.id, at: t, amount: 150, note: "Welcome cashback" } };
}

export function seedData(): { users: UserRecord[]; orders: OrderRecord[]; txns: (WalletTxn & { userId: string })[]; stock: Record<number, number> } {
  if (!SAMPLE_DATA) return { users: [], orders: [], txns: [], stock: seedStock() };
  const { users, txn } = sampleCustomers();
  return {
    users,
    orders: seedOrders.map((o) => ({ ...o, userId: users[0].id, paymentKind: /cash/i.test(o.payment) ? "cod" : "upi", paid: !/cash/i.test(o.payment) })),
    txns: [txn],
    stock: seedStock(),
  };
}
