// Tables for Supabase / Postgres. The app runs this itself on first connect
// ("create table if not exists"), so nothing has to be pasted into Supabase.
// The same SQL is in supabase/schema.sql for reference.
export const SCHEMA_SQL = `
create table if not exists kart_users (
  id            text primary key,
  phone         text not null unique,
  name          text,
  email         text,
  created_at    bigint not null,
  last_login_at bigint,
  addresses     jsonb not null default '[]'::jsonb,
  wallet        integer not null default 0
);

create table if not exists kart_wallet_txns (
  id      text primary key,
  user_id text not null references kart_users(id) on delete cascade,
  at      bigint not null,
  amount  integer not null,
  note    text not null
);
create index if not exists kart_wallet_txns_user on kart_wallet_txns (user_id, at desc);

create table if not exists kart_orders (
  id           text primary key,
  user_id      text not null references kart_users(id) on delete cascade,
  placed_at    bigint not null,
  cancelled_at bigint,
  total        integer not null,
  data         jsonb not null
);
create index if not exists kart_orders_user on kart_orders (user_id, placed_at desc);
create index if not exists kart_orders_placed on kart_orders (placed_at desc);

create table if not exists kart_stock (
  product_id integer primary key,
  qty        integer not null check (qty >= 0)
);

-- Only the server (with the database password) may touch these tables. Row level
-- security with no policies blocks Supabase's public API keys from reading them.
alter table kart_users       enable row level security;
alter table kart_wallet_txns enable row level security;
alter table kart_orders      enable row level security;
alter table kart_stock       enable row level security;
`;
