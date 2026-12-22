// Payment options shown at checkout. Which ones depends on PayMode: real online payment happens on
// Cashfree's page (src/server/payments.ts); the UPI, card, bank and wallet forms here are
// pretend ones for test copies of the site, where no money moves.

import { PAY_AT_STORE } from "@/lib/orders";
import { KHATA_PAYMENT } from "@/lib/khata";

/** gateway: real online payment. demo: pretend payments, test copies only. off: cash, khata and Pakkinti Wallet only. */
export type PayMode = "gateway" | "demo" | "off";

export type PaymentKind = "online" | "upi" | "card" | "netbanking" | "wallet" | "cod" | "khata";

export type PaymentChoice =
  | { kind: "online" }
  | { kind: "upi"; app: string; vpa?: string }
  | { kind: "card"; number: string; name: string; expiry: string; cvv: string }
  | { kind: "netbanking"; bank: string }
  | { kind: "wallet"; wallet: string }
  | { kind: "cod"; mode: "cash" | "upi-on-delivery" }
  | { kind: "khata"; available: number };

export const PAYMENT_TABS: { kind: PaymentKind; label: string; icon: string; hint: string }[] = [
  { kind: "online", label: "Pay online", icon: "📲", hint: "UPI (GPay, PhonePe, Paytm), cards and net banking" },
  { kind: "upi", label: "UPI", icon: "📲", hint: "GPay, PhonePe, Paytm, BHIM or any UPI ID" },
  { kind: "card", label: "Credit / Debit card", icon: "💳", hint: "Visa, Mastercard, RuPay, Amex" },
  { kind: "netbanking", label: "Net banking", icon: "🏦", hint: "All major Indian banks" },
  { kind: "wallet", label: "Wallets", icon: "👛", hint: "Pakkinti Wallet, Paytm, PhonePe, Amazon Pay and more" },
  { kind: "cod", label: "Cash on delivery", icon: "💵", hint: "Pay cash or scan UPI at your door" },
  { kind: "khata", label: "Khata (pay later)", icon: "📒", hint: "Add it to your credit book and pay by the end of the month" },
];

/** The options for this order. Local shops' orders can't be paid online or by khata. */
export const paymentTabs = (mode: PayMode, localShop: boolean) =>
  PAYMENT_TABS.filter((t) => {
    if (t.kind === "khata") return !localShop;
    if (t.kind === "online") return mode === "gateway" && !localShop;
    return mode === "demo" || t.kind === "cod" || t.kind === "wallet";
  }).map((t) => (t.kind === "wallet" && mode !== "demo" ? { ...t, label: "Pakkinti Wallet", hint: "Pay from your Pakkinti Basket balance" } : t));

export const UPI_APPS = [
  { id: "gpay", name: "Google Pay", icon: "🟢" },
  { id: "phonepe", name: "PhonePe", icon: "🟣" },
  { id: "paytm", name: "Paytm", icon: "🔵" },
  { id: "bhim", name: "BHIM", icon: "🟠" },
  { id: "other", name: "Other UPI ID", icon: "➕" },
];

export const POPULAR_BANKS = [
  { id: "sbi", name: "SBI" },
  { id: "hdfc", name: "HDFC" },
  { id: "icici", name: "ICICI" },
  { id: "axis", name: "Axis" },
  { id: "union", name: "Union Bank" },
  { id: "canara", name: "Canara" },
];

export const MORE_BANKS = [
  "Bank of Baroda",
  "Indian Bank",
  "Kotak Mahindra",
  "Punjab National Bank",
  "Bank of India",
  "Central Bank of India",
  "IDBI Bank",
  "IndusInd Bank",
  "Yes Bank",
  "Federal Bank",
  "Karur Vysya Bank",
  "Andhra Pradesh Grameena Vikas Bank",
];

/** The balance kept with Pakkinti Basket itself; the server takes the money when the order is placed. */
export const KART_WALLET = "kart";

export const WALLETS = [
  { id: KART_WALLET, name: "Pakkinti Wallet", icon: "👛" },
  { id: "paytm", name: "Paytm Wallet", icon: "🔵" },
  { id: "phonepe", name: "PhonePe Wallet", icon: "🟣" },
  { id: "amazonpay", name: "Amazon Pay", icon: "🟠" },
  { id: "mobikwik", name: "MobiKwik", icon: "🔷" },
  { id: "freecharge", name: "Freecharge", icon: "🟩" },
  { id: "airtel", name: "Airtel Payments Bank", icon: "🔴" },
];

export const COD_LIMIT = 3000;

// ---- validation helpers ----

export const isValidVpa = (v: string) => /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(v.trim());

export const digitsOnly = (v: string) => v.replace(/\D/g, "");

export function luhnOk(num: string) {
  const d = digitsOnly(num);
  if (d.length < 12 || d.length > 19) return false;
  let sum = 0;
  let dbl = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = Number(d[i]);
    if (dbl) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

export function cardBrand(num: string): string {
  const d = digitsOnly(num);
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^3[47]/.test(d)) return "Amex";
  if (/^(60|65|81|82|508|353|356)/.test(d)) return "RuPay";
  return "";
}

export const formatCardNumber = (v: string) =>
  digitsOnly(v)
    .slice(0, 19)
    .replace(/(.{4})/g, "$1 ")
    .trim();

export function formatExpiry(v: string) {
  const d = digitsOnly(v).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

export function expiryOk(v: string, now: Date) {
  const m = /^(\d{2})\/(\d{2})$/.exec(v);
  if (!m) return false;
  const month = Number(m[1]);
  const year = 2000 + Number(m[2]);
  if (month < 1 || month > 12) return false;
  const end = new Date(year, month, 1); // first day after expiry month
  return end > now;
}

// Returns an error message, or null when the choice can be paid.
export function validatePayment(p: PaymentChoice | null, grand: number, now: Date): string | null {
  if (!p) return "Choose a payment method";
  switch (p.kind) {
    case "online":
      return null;
    case "upi":
      if (p.app === "other" && !isValidVpa(p.vpa ?? "")) return "Enter a valid UPI ID, like name@okbank";
      return null;
    case "card": {
      if (!luhnOk(p.number)) return "Card number looks wrong";
      if (!p.name.trim()) return "Enter the name on the card";
      if (!expiryOk(p.expiry, now)) return "Enter a valid expiry (MM/YY)";
      const cvvLen = cardBrand(p.number) === "Amex" ? 4 : 3;
      if (digitsOnly(p.cvv).length !== cvvLen) return `CVV must be ${cvvLen} digits`;
      return null;
    }
    case "netbanking":
      return p.bank ? null : "Choose your bank";
    case "wallet":
      return p.wallet ? null : "Choose a wallet";
    case "cod":
      return grand > COD_LIMIT ? `Cash on delivery is available for orders up to ₹${COD_LIMIT}` : null;
    case "khata":
      return grand > p.available ? `Only ₹${p.available} left on your khata this month` : null;
  }
}

export function describePayment(p: PaymentChoice, pickup = false): string {
  switch (p.kind) {
    case "online":
      return "Online payment";
    case "upi":
      return p.app === "other"
        ? `UPI · ${p.vpa || "your UPI ID"}`
        : `UPI · ${UPI_APPS.find((a) => a.id === p.app)?.name ?? p.app}`;
    case "card": {
      const last4 = digitsOnly(p.number).slice(-4);
      if (last4.length < 4) return "Credit / debit card";
      return `${cardBrand(p.number) || "Card"} ending ${last4}`;
    }
    case "netbanking":
      if (!p.bank) return "Net banking";
      return `Net banking · ${POPULAR_BANKS.find((b) => b.id === p.bank)?.name ?? p.bank}`;
    case "wallet":
      return WALLETS.find((w) => w.id === p.wallet)?.name ?? "Wallet";
    case "cod":
      if (pickup) return PAY_AT_STORE;
      return p.mode === "cash" ? "Cash on delivery" : "Pay by UPI on delivery";
    case "khata":
      return KHATA_PAYMENT;
  }
}

// Mock gateway. Test failures: UPI ID starting with "fail", or card ending 0002.
export async function processPayment(p: PaymentChoice): Promise<{ ok: true } | { ok: false; error: string }> {
  if (p.kind === "online") return { ok: true }; // really paid on the next page
  await new Promise((r) => setTimeout(r, p.kind === "cod" || p.kind === "khata" ? 600 : 1600));
  if (p.kind === "upi" && p.vpa?.toLowerCase().startsWith("fail"))
    return { ok: false, error: "UPI request was declined. Try again or use another method." };
  if (p.kind === "card" && digitsOnly(p.number).endsWith("0002"))
    return { ok: false, error: "Your bank declined this card. Try another card or method." };
  return { ok: true };
}
