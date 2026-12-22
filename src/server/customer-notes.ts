// The store's own notes about customers ("rings only after 6", "likes ripe bananas").
// Customers never see them, and they go when the customer deletes the account.
import { getStore } from "./db";

const KEY = "customer_notes";
export type CustomerNote = { text: string; at: number };

export const customerNotes = async () => (await getStore().getDoc<Record<string, CustomerNote>>(KEY)) ?? {};

/** Blank text removes the note. */
export async function saveCustomerNote(userId: string, text: string): Promise<CustomerNote | null> {
  const all = { ...(await customerNotes()) };
  if (!text && !all[userId]) return null;
  if (text) all[userId] = { text, at: Date.now() };
  else delete all[userId];
  await getStore().setDoc(KEY, all);
  return all[userId] ?? null;
}
