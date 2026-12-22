import type { Order } from "@/lib/orders";
import { platformFeeOf } from "@/lib/pricing";

/** Platform fees on local shops' orders, per shop: what a shop owes if customers pay it directly. Leave cancelled orders out. */
export function platformFeesByShop(orders: Order[]) {
  const shops = new Map<string, { id: string; name: string; orders: number; amount: number }>();
  for (const o of orders) {
    const amount = platformFeeOf(o);
    if (!o.shop || !amount) continue;
    const row = shops.get(o.shop.id) ?? { id: o.shop.id, name: o.shop.name, orders: 0, amount: 0 };
    row.orders++;
    row.amount += amount;
    shops.set(o.shop.id, row);
  }
  return [...shops.values()].sort((a, b) => b.amount - a.amount);
}
