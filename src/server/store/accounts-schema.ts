// Tables for family accounts and regular lists. Runs right after SCHEMA_SQL.
export const ACCOUNTS_SQL = `
-- Khata was removed in December 2026. Its two tables stay so that no old record is lost.
create table if not exists kart_khata (
  user_id     text primary key references kart_users(id) on delete cascade,
  status      text not null check (status in ('none', 'pending', 'approved', 'paused')),
  limit_rs    integer not null check (limit_rs >= 0),
  name        text not null,
  phone       text not null,
  applied_at  bigint,
  approved_at bigint
);

create table if not exists kart_khata_payments (
  id      text primary key,
  user_id text not null references kart_users(id) on delete cascade,
  at      bigint not null,
  amount  integer not null, -- negative: a packing refund taken back when the order was cancelled
  method  text not null,
  paid_by text not null
);
alter table kart_khata_payments drop constraint if exists kart_khata_payments_amount_check;
create index if not exists kart_khata_payments_user on kart_khata_payments (user_id, at desc);

create table if not exists kart_families (
  id           text primary key,
  name         text not null,
  code         text not null unique,
  owner_id     text not null references kart_users(id) on delete cascade,
  home_address jsonb,
  created_at   bigint not null
);

create table if not exists kart_family_members (
  id        text primary key,
  family_id text not null references kart_families(id) on delete cascade,
  user_id   text unique references kart_users(id) on delete set null,
  position  integer not null,
  name      text not null,
  phone     text not null,
  relation  text not null,
  is_owner  boolean not null default false,
  limit_rs  integer
);
create index if not exists kart_family_members_family on kart_family_members (family_id);

create table if not exists kart_regular_lists (
  user_id       text primary key references kart_users(id) on delete cascade,
  items         jsonb not null default '{}'::jsonb,
  updated_at    bigint not null,
  last_added_at bigint not null default 0
);

create index if not exists kart_orders_member on kart_orders ((data->'orderedBy'->>'id'), placed_at desc);

alter table kart_khata          enable row level security;
alter table kart_khata_payments enable row level security;
alter table kart_families       enable row level security;
alter table kart_family_members enable row level security;
alter table kart_regular_lists  enable row level security;
`;
