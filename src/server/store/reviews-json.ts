// Customers' ratings in the JSON file store.
import type { ReviewCount, ReviewRecord, ReviewsStore } from "./reviews-types";

export type ReviewsData = { reviews?: ReviewRecord[] };

const copy = <T>(x: T): T => structuredClone(x);

export function reviewsJson(load: () => ReviewsData, write: <T>(fn: (d: ReviewsData) => T) => T): ReviewsStore {
  return {
    async saveReviews(list) {
      write((d) => {
        d.reviews ??= [];
        for (const r of list) {
          const i = d.reviews.findIndex((x) => x.userId === r.userId && x.kind === r.kind && x.target === r.target && x.per === r.per);
          if (i < 0) d.reviews.push(copy(r));
          else d.reviews[i] = { ...copy(r), id: d.reviews[i].id, hidden: d.reviews[i].hidden };
        }
      });
    },
    async reviews({ kind, target, storeId, userId, maxStars, shown, limit, offset }) {
      const list = (load().reviews ?? [])
        .filter((r) => (!kind || r.kind === kind) && (!target || r.target === target) && (!storeId || r.storeId === storeId) && (!userId || r.userId === userId))
        .filter((r) => (!maxStars || r.stars <= maxStars) && (!shown || (!!r.text && !r.hidden)))
        .sort((a, b) => b.at - a.at);
      return { reviews: copy(list.slice(offset, offset + limit)), total: list.length };
    },
    async reviewCounts(q) {
      const counts = new Map<string, ReviewCount>();
      for (const r of load().reviews ?? []) {
        if (q && (r.kind !== q.kind || r.target !== q.target)) continue;
        const key = `${r.kind}/${r.target}/${r.stars}`;
        const c = counts.get(key) ?? { kind: r.kind, target: r.target, stars: r.stars, count: 0 };
        counts.set(key, { ...c, count: c.count + 1 });
      }
      return [...counts.values()];
    },
    async hideReview(id, hidden) {
      return write((d) => {
        const r = d.reviews?.find((x) => x.id === id);
        if (!r) return null;
        r.hidden = hidden;
        return copy(r);
      });
    },
  };
}
