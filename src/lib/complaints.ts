// Complaints and questions to Pakkinti Basket, answered by the admin. Shared by the website,
// the admin pages, the server and the customer app (npm run sync in customer-app).
// Refunds for a missing or damaged item have their own form on the order page.

export const COMPLAINT_TOPICS = [
  { id: "late", label: "Late or missing delivery", icon: "⏰" },
  { id: "items", label: "Item quality or wrong items", icon: "🥬" },
  { id: "payment", label: "Payment or refund", icon: "💳" },
  { id: "rider", label: "Rider behaviour", icon: "🛵" },
  { id: "shop", label: "A store or restaurant", icon: "🏪" },
  { id: "app", label: "App or website problem", icon: "📱" },
  { id: "other", label: "Something else", icon: "💬" },
] as const;
export type ComplaintTopic = (typeof COMPLAINT_TOPICS)[number]["id"];

/** open: waits for Pakkinti Basket; answered: waits for the customer; closed: finished. */
export type ComplaintStatus = "open" | "answered" | "closed";
export type ComplaintMessage = { id: string; at: number; from: "customer" | "store"; text: string; photos: string[] };
export type Complaint = {
  id: string;
  topic: ComplaintTopic;
  orderId: string | null;
  status: ComplaintStatus;
  createdAt: number;
  updatedAt: number;
  unread: boolean; // an answer the customer hasn't opened yet
  messages: ComplaintMessage[];
};

export const COMPLAINT_STATUS_LABEL: Record<ComplaintStatus, string> = { open: "Waiting for our reply", answered: "We replied", closed: "Closed" };
export const COMPLAINT_TEXT_MAX = 1000;
export const COMPLAINT_PHOTOS = 3; // with one message
export const REOPEN_DAYS = 30;

export const topicOf = (id: string) => COMPLAINT_TOPICS.find((t) => t.id === id) ?? COMPLAINT_TOPICS[COMPLAINT_TOPICS.length - 1];
/** A closed complaint can be opened again by writing on it, for some time. */
export const canWrite = (c: Pick<Complaint, "status" | "updatedAt">, now: number) => c.status !== "closed" || now - c.updatedAt < REOPEN_DAYS * 86400_000;
