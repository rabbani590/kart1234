"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { rupee } from "@/lib/format";
import { useCounterBills } from "@/lib/store/counter-bills";
import { useOrders } from "@/lib/store/orders";
import { PrintButton, Printable, Receipt } from "./print";
import { Card } from "./ui";

// Printable bill for a shop order (?order=PB…) or a counter sale (?bill=B-…).
export function InvoiceView() {
  const params = useSearchParams();
  const orderId = params.get("order");
  const billId = params.get("bill");
  const order = useOrders((s) => s.orders.find((o) => o.id === orderId));
  const bill = useCounterBills((s) => s.bills.find((b) => b.id === billId));
  const back = bill ? "/admin/billing" : "/admin/orders";

  let receipt = null;
  if (order) {
    receipt = (
      <Receipt
        title="Receipt · home delivery"
        number={order.id}
        at={order.placedAt}
        to={order.address}
        lines={order.lines.map((l) => ({ key: l.productId, ...l }))}
        rows={[
          ["Items total", rupee(order.subtotal)],
          ["Delivery", order.delivery ? rupee(order.delivery) : "Free"],
          ...(order.handling ? ([["Handling", rupee(order.handling)]] as [string, string][]) : []),
          ...(order.fees ?? []).map((f) => [f.label, rupee(f.amount)] as [string, string]),
          ...(order.discount ? ([[`Coupon ${order.coupon ?? ""}`, `− ${rupee(order.discount)}`]] as [string, string][]) : []),
          ...(order.tip ? ([["Rider tip", rupee(order.tip)]] as [string, string][]) : []),
          ...(order.cancelledAt ? ([["Status", "CANCELLED"]] as [string, string][]) : []),
        ]}
        total={order.total}
        saved={order.saved}
        payment={order.payment}
      />
    );
  } else if (bill) {
    receipt = (
      <Receipt
        title="Cash memo · counter sale"
        number={bill.id}
        at={bill.at}
        to={bill.customer}
        lines={bill.lines.map((l) => ({ key: l.productId, ...l }))}
        rows={[["Items total", rupee(bill.subtotal)], ...(bill.discount ? ([["Discount", `− ${rupee(bill.discount)}`]] as [string, string][]) : [])]}
        total={bill.total}
        saved={bill.saved}
        payment={bill.payment}
      />
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={back} className="font-semibold text-kart-green hover:underline">
          ← Back
        </Link>
        {receipt && <PrintButton label="🖨 Print bill" />}
      </div>
      {receipt ? (
        <Printable className="rounded-2xl border border-kart-line bg-white shadow-kart print:border-0 print:shadow-none">{receipt}</Printable>
      ) : (
        <Card>
          <p className="py-8 text-center text-kart-muted">That bill isn&apos;t in this browser.</p>
        </Card>
      )}
    </>
  );
}
