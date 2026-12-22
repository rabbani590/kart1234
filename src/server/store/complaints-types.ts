import type { ComplaintMessage, ComplaintStatus, ComplaintTopic } from "@/lib/complaints";

export type ComplaintRecord = {
  id: string; // C and 6 digits
  userId: string;
  name?: string; // the customer's name and phone when they wrote it
  phone: string;
  topic: ComplaintTopic;
  orderId?: string;
  storeId?: string; // the order's store
  status: ComplaintStatus;
  createdAt: number;
  updatedAt: number;
  unread: boolean;
  messages: ComplaintMessage[]; // oldest first
};

export interface ComplaintsStore {
  /** False when this id is taken. */
  addComplaint(c: ComplaintRecord): Promise<boolean>;
  complaint(id: string): Promise<ComplaintRecord | null>;
  /** Last changed first. */
  complaints(q: { status?: ComplaintStatus; userId?: string; limit: number }): Promise<ComplaintRecord[]>;
  complaintCounts(): Promise<Record<string, number>>;
  /** Read-change-save, safe against two answers at once. Null when there is no such complaint. */
  changeComplaint(id: string, fn: (c: ComplaintRecord) => ComplaintRecord): Promise<ComplaintRecord | null>;
}
