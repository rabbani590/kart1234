// Family account types shared by the shop and the backend.
export type Relation = "Self" | "Spouse" | "Father" | "Mother" | "Son" | "Daughter" | "Brother" | "Sister" | "Grandparent" | "Other";
export const RELATIONS: Relation[] = ["Self", "Spouse", "Father", "Mother", "Son", "Daughter", "Brother", "Sister", "Grandparent", "Other"];

/**
 * Loose form of a family code, so "pb abcd-2345" matches "PB-ABCD2345". Codes shared before the
 * rename started with "KART-" and still work. The code itself is 8 characters and may begin with "PB".
 */
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^(?:KART|PB)(?=.{8}$)/, "");
