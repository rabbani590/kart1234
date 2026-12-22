import { SAMPLE_DATA } from "@/lib/sample-data";
import type { AppNotification } from "@/lib/types-extras";

// Invented; the live site shows the customer's own (GET /api/me/notifications).
export const notifications: AppNotification[] = !SAMPLE_DATA ? [] : [
  { id: "n1", kind: "order", title: "Order delivered", body: "Your order #PB10482 was delivered in 11 minutes. Enjoy!", at: "2026-12-20T09:12:00+05:30", href: "/account/orders" },
  { id: "n2", kind: "offer", title: "Sankranti sale is live 🎉", body: "Use SANKRANTI100 for ₹100 off on orders above ₹799.", at: "2026-12-19T18:00:00+05:30", href: "/offers" },
  { id: "n3", kind: "wallet", title: "₹25 cashback credited", body: "UPI cashback from order #PB10471 was added to your Pakkinti Wallet.", at: "2026-12-18T20:45:00+05:30", href: "/wallet" },
  { id: "n4", kind: "order", title: "Order on the way", body: "Ravi has picked up your order #PB10471 and is 3 minutes away.", at: "2026-12-18T20:21:00+05:30", href: "/account/orders" },
  { id: "n5", kind: "offer", title: "Fresh mangoes are back", body: "Get 20% off fruits and vegetables with FRESH20.", at: "2026-12-16T08:30:00+05:30", href: "/offers" },
  { id: "n6", kind: "system", title: "Welcome to Pakkinti Basket", body: "Groceries in 10 minutes across Vuyyuru. Your first order gets ₹50 off with WELCOME50.", at: "2026-12-14T10:00:00+05:30", href: "/offers" },
];
