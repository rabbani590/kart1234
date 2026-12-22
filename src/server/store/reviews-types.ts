// Customers' ratings in the data store (see types.ts).

export const REVIEW_KINDS = ["product", "store", "rider"] as const;
export type ReviewKind = (typeof REVIEW_KINDS)[number];

/**
 * One rating. A customer has one per product and per shop (a new one replaces it), so buying
 * the same thing often doesn't count twice. Riders are rated once per delivery.
 */
export type ReviewRecord = {
  id: string;
  userId: string;
  kind: ReviewKind;
  target: string; // product id, store id or rider id
  per: string; // the order id for riders, "" otherwise
  orderId: string; // the delivered order it was given for
  storeId: string; // who sold that order
  stars: number; // 1 to 5
  text?: string;
  name?: string; // the customer's first name, shown next to the comment
  label: string; // what was rated, in words, for the store's list
  hidden: boolean; // the admin hid the comment; the stars still count
  at: number;
};

export type ReviewCount = { kind: ReviewKind; target: string; stars: number; count: number };

export type ReviewQuery = {
  kind?: ReviewKind;
  target?: string;
  storeId?: string;
  userId?: string;
  maxStars?: number;
  shown?: boolean; // only with a comment that isn't hidden
  limit: number;
  offset: number;
};

export interface ReviewsStore {
  /** Adds the ratings, or replaces the customer's earlier ones. A hidden comment stays hidden. */
  saveReviews(list: ReviewRecord[]): Promise<void>;
  /** Newest first. */
  reviews(q: ReviewQuery): Promise<{ reviews: ReviewRecord[]; total: number }>;
  /** How many of each star everything has. */
  reviewCounts(q?: { kind: ReviewKind; target: string }): Promise<ReviewCount[]>;
  hideReview(id: string, hidden: boolean): Promise<ReviewRecord | null>;
}
