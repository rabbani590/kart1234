// Customers' ratings in Postgres.
import type postgres from "postgres";
import type { ReviewCount, ReviewRecord, ReviewsStore } from "./reviews-types";

type Sql = postgres.Sql;

// Runs after SCHEMA_SQL.
export const REVIEWS_SQL = `
create table if not exists kart_reviews (
  id       text primary key,
  user_id  text not null references kart_users(id) on delete cascade,
  kind     text not null,
  target   text not null,
  per      text not null default '',
  order_id text not null,
  store_id text not null,
  stars    integer not null check (stars between 1 and 5),
  comment  text,
  name     text,
  label    text not null,
  hidden   boolean not null default false,
  at       bigint not null,
  unique (user_id, kind, target, per)
);
create index if not exists kart_reviews_target on kart_reviews (kind, target, at desc);
create index if not exists kart_reviews_at on kart_reviews (at desc);

alter table kart_reviews enable row level security;
`;

const toReview = (r: Record<string, unknown>): ReviewRecord => ({
  id: String(r.id),
  userId: String(r.user_id),
  kind: r.kind as ReviewRecord["kind"],
  target: String(r.target),
  per: String(r.per),
  orderId: String(r.order_id),
  storeId: String(r.store_id),
  stars: Number(r.stars),
  ...(r.comment ? { text: String(r.comment) } : {}),
  ...(r.name ? { name: String(r.name) } : {}),
  label: String(r.label),
  hidden: !!r.hidden,
  at: Number(r.at),
});

export function reviewsPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): ReviewsStore {
  return {
    saveReviews: (list) =>
      run((db) =>
        db.begin(async (tx) => {
          for (const r of list) {
            await tx`insert into kart_reviews (id, user_id, kind, target, per, order_id, store_id, stars, comment, name, label, hidden, at)
              values (${r.id}, ${r.userId}, ${r.kind}, ${r.target}, ${r.per}, ${r.orderId}, ${r.storeId}, ${r.stars}, ${r.text ?? null}, ${r.name ?? null}, ${r.label}, false, ${r.at})
              on conflict (user_id, kind, target, per) do update set order_id = excluded.order_id, store_id = excluded.store_id,
                stars = excluded.stars, comment = excluded.comment, name = excluded.name, label = excluded.label, at = excluded.at`;
          }
        }),
      ) as never,
    reviews: ({ kind, target, storeId, userId, maxStars, shown, limit, offset }) =>
      run(async (db) => {
        const where = db`where true
          ${kind ? db`and kind = ${kind}` : db``} ${target ? db`and target = ${target}` : db``}
          ${storeId ? db`and store_id = ${storeId}` : db``} ${userId ? db`and user_id = ${userId}` : db``}
          ${maxStars ? db`and stars <= ${maxStars}` : db``} ${shown ? db`and comment is not null and not hidden` : db``}`;
        const rows = await db`select * from kart_reviews ${where} order by at desc, id limit ${limit} offset ${offset}`;
        const [{ n }] = await db`select count(*)::int as n from kart_reviews ${where}`;
        return { reviews: rows.map(toReview), total: n };
      }),
    reviewCounts: (q) =>
      run(async (db) =>
        (
          await db`select kind, target, stars, count(*)::int as count from kart_reviews
            ${q ? db`where kind = ${q.kind} and target = ${q.target}` : db``} group by kind, target, stars`
        ).map((r) => ({ kind: r.kind, target: r.target, stars: Number(r.stars), count: r.count }) as ReviewCount),
      ),
    hideReview: (id, hidden) =>
      run(async (db) => {
        const [r] = await db`update kart_reviews set hidden = ${hidden} where id = ${id} returning *`;
        return r ? toReview(r) : null;
      }),
  };
}
