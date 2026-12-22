// Family account types shared by the shop and the backend.
export type Relation = "Self" | "Spouse" | "Father" | "Mother" | "Son" | "Daughter" | "Brother" | "Sister" | "Grandparent" | "Other";
export const RELATIONS: Relation[] = ["Self", "Spouse", "Father", "Mother", "Son", "Daughter", "Brother", "Sister", "Grandparent", "Other"];

/** Loose form of a family code, so "kart abcd-2345" matches "KART-ABCD2345". */
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^KART/, "");
