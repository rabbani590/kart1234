-- Pakkinti Basket tables. The app creates these by itself on first connect; this copy is for reference.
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

-- Stock of every shop other than the main one (whose stock is kart_stock).
create table if not exists kart_store_stock (
  store_id   text not null,
  product_id integer not null,
  qty        integer not null check (qty >= 0),
  primary key (store_id, product_id)
);

create table if not exists kart_docs (
  key        text primary key,
  value      jsonb not null,
  updated_at bigint not null
);

create table if not exists kart_devices (
  token      text primary key,
  user_id    text not null references kart_users(id) on delete cascade,
  platform   text not null,
  updated_at bigint not null
);
create index if not exists kart_devices_user on kart_devices (user_id);

create table if not exists kart_notifications (
  id       text primary key,
  user_id  text not null references kart_users(id) on delete cascade,
  at       bigint not null,
  title    text not null,
  body     text not null,
  order_id text,
  read     boolean not null default false
);
create index if not exists kart_notifications_user on kart_notifications (user_id, at desc);

-- Columns added after the first version.
alter table kart_devices add column if not exists lang text not null default 'en';
alter table kart_devices add column if not exists offers boolean not null default false;
alter table kart_devices add column if not exists app_version text;
alter table kart_notifications add column if not exists kind text not null default 'order';
alter table kart_notifications add column if not exists title_te text;
alter table kart_notifications add column if not exists body_te text;

create table if not exists kart_wa_chats (
  id         text primary key,
  phone      text,
  data       jsonb,
  busy_until bigint not null default 0,
  updated_at bigint not null default 0
);

-- Only the server (with the database password) may touch these tables. Row level
-- security with no policies blocks Supabase's public API keys from reading them.
alter table kart_users       enable row level security;
alter table kart_wallet_txns enable row level security;
alter table kart_orders      enable row level security;
alter table kart_stock         enable row level security;
alter table kart_store_stock   enable row level security;
alter table kart_docs          enable row level security;
alter table kart_devices       enable row level security;
alter table kart_notifications enable row level security;
alter table kart_wa_chats      enable row level security;

-- Khata, family accounts and regular lists
create table if not exists kart_counter_bills (
  id    text primary key,
  at    bigint not null,
  total integer not null,
  data  jsonb not null
);
create index if not exists kart_counter_bills_at on kart_counter_bills (at desc);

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

create table if not exists kart_riders (
  id   text primary key,
  data jsonb not null
);
create index if not exists kart_orders_rider on kart_orders ((data->'dispatch'->>'riderId'), placed_at desc);

alter table kart_riders enable row level security;
alter table kart_counter_bills enable row level security;

create table if not exists kart_applications (
  id         text primary key,
  phone      text not null unique,
  status     text not null,
  updated_at bigint not null,
  data       jsonb not null
);
create index if not exists kart_applications_status on kart_applications (status, updated_at desc);

create table if not exists kart_files (
  id     text primary key,
  owner  text not null,
  public boolean not null default false,
  type   text not null,
  size   int not null,
  at     bigint not null,
  data   bytea not null
);
create index if not exists kart_files_owner on kart_files (owner);

alter table kart_applications enable row level security;
alter table kart_files enable row level security;

create table if not exists kart_payments (
  id         text primary key,
  user_id    text not null,
  created_at bigint not null,
  busy_until bigint not null default 0,
  data       jsonb not null
);
create index if not exists kart_payments_user on kart_payments (user_id, created_at desc);

create table if not exists kart_limits (
  key      text primary key,
  n        integer not null,
  reset_at bigint not null
);

-- One online payment can never become two orders.
create unique index if not exists kart_orders_payment on kart_orders ((data->>'paymentId')) where data->>'paymentId' is not null;
create index if not exists kart_orders_refund_due on kart_orders (((data->>'refundDue')::bigint)) where data->>'refundDue' is not null;

alter table kart_payments enable row level security;
alter table kart_limits   enable row level security;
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

-- Complaints
create table if not exists kart_complaints (
  id         text primary key,
  user_id    text not null references kart_users(id) on delete cascade,
  status     text not null,
  updated_at bigint not null,
  data       jsonb not null
);
create index if not exists kart_complaints_user on kart_complaints (user_id, updated_at desc);
create index if not exists kart_complaints_status on kart_complaints (status, updated_at desc);
alter table kart_complaints enable row level security;

-- The complaint a notification is about.
alter table kart_notifications add column if not exists complaint_id text;

-- Change log and referrals (src/server/store/ops-postgres.ts)
create table if not exists kart_changes (
  id   text primary key,
  at   bigint not null,
  kind text not null,
  what text not null,
  data jsonb not null
);
create index if not exists kart_changes_at on kart_changes (at desc);

create table if not exists kart_referral_codes (
  code    text primary key,
  user_id text not null unique
);
create table if not exists kart_referrals (
  friend_id   text primary key,
  referrer_id text not null,
  at          bigint not null,
  rewarded_at bigint,
  data        jsonb not null
);
create index if not exists kart_referrals_referrer on kart_referrals (referrer_id);

alter table kart_changes enable row level security;
alter table kart_referral_codes enable row level security;
alter table kart_referrals enable row level security;

-- Google and email logins, passwords (src/server/store/identities.ts)
create table if not exists kart_identities (
  provider text not null,
  id       text not null,
  user_id  text not null references kart_users(id) on delete cascade,
  at       bigint not null,
  primary key (provider, id),
  unique (user_id, provider)
);

create table if not exists kart_passwords (
  user_id text primary key references kart_users(id) on delete cascade,
  hash    text not null,
  at      bigint not null
);
alter table kart_users add column if not exists logins_from bigint;

alter table kart_passwords enable row level security;
alter table kart_identities enable row level security;

-- "Running low?" reminders (src/server/store/running-low.ts)
create table if not exists kart_running_low (
  user_id text primary key references kart_users(id) on delete cascade,
  alerts  boolean not null default false,
  sent_at bigint not null default 0,
  data    jsonb not null default '{}'::jsonb
);
create index if not exists kart_running_low_alerts on kart_running_low (sent_at) where alerts;

alter table kart_running_low enable row level security;
