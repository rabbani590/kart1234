// Each store's own notes about customers ("rings only after 6", "likes ripe bananas").
// Customers never see them, other stores never see them, and they go when the customer
// deletes the account.
import { getStore } from "./db";
import { MAIN_STORE } from "./store/types";

const KEY = "customer_notes";
export type CustomerNote = { text: string; at: number };
type Notes = Record<string, CustomerNote>;

// The main shop's notes are saved under the user id alone, other shops' as "ST01/user id".
const keyOf = (userId: string, storeId: string) => (storeId === MAIN_STORE ? userId : `${storeId}/${userId}`);

/** One shop's notes, by user id. */
export async function customerNotes(storeId = MAIN_STORE): Promise<Notes> {
  const all = Object.entries((await getStore().getDoc<Notes>(KEY)) ?? {});
  if (storeId === MAIN_STORE) return Object.fromEntries(all.filter(([k]) => !k.includes("/")));
  const start = `${storeId}/`;
  return Object.fromEntries(all.filter(([k]) => k.startsWith(start)).map(([k, n]) => [k.slice(start.length), n]));
}

/** Blank text removes the note. */
export function saveCustomerNote(userId: string, text: string, storeId = MAIN_STORE): Promise<CustomerNote | null> {
  return getStore().updateDoc<Notes, CustomerNote | null>(KEY, (cur) => {
    const value = { ...cur };
    const key = keyOf(userId, storeId);
    if (text) value[key] = { text, at: Date.now() };
    else delete value[key];
    return { value, result: value[key] ?? null };
  });
}

/** Every shop's note about a customer who deleted their account. */
export function removeCustomerNotes(userId: string) {
  return getStore().updateDoc<Notes, void>(KEY, (cur) => ({
    value: Object.fromEntries(Object.entries(cur ?? {}).filter(([k]) => k !== userId && !k.endsWith(`/${userId}`))),
    result: undefined,
  }));
}
