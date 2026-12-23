// Types for offers, wallet, notifications and help. Kept apart from types.ts
// so parallel work on the catalogue types doesn't conflict.

export type BankOffer = { id: string; icon: string; title: string; detail: string };

export type WalletTxn = { id: string; label: string; amount: number; at: string };

export type AppNotification = {
  id: string;
  kind: "order" | "offer" | "wallet" | "system" | "help" | "reminder";
  title: string;
  body: string;
  at: string;
  href?: string;
};

export type Faq = { q: string; a: string };
export type FaqSection = { id: string; title: string; icon: string; faqs: Faq[] };
