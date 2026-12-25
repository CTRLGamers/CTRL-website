BEGIN;
-- Apply once inside a transaction. No public schema objects or shared policies.
create schema if not exists ctrl;
revoke all on schema ctrl from public;
set local search_path = ctrl, pg_catalog;
create table if not exists schema_versions(id text primary key, applied_at timestamptz default now());
CREATE TABLE IF NOT EXISTS bookings (
	id text PRIMARY KEY NOT NULL,
	uid text NOT NULL,
	name text NOT NULL,
	phone text NOT NULL,
	email text NOT NULL,
	day text NOT NULL,
	start integer NOT NULL,
	items text NOT NULL,
	price integer NOT NULL,
	source text NOT NULL,
	status text NOT NULL,
	rev integer NOT NULL,
	updated text NOT NULL
);

CREATE INDEX IF NOT EXISTS by_day ON bookings (day);
CREATE INDEX IF NOT EXISTS by_member ON bookings (uid);
CREATE TABLE IF NOT EXISTS claims (
	id text PRIMARY KEY NOT NULL,
	uid text NOT NULL,
	category text NOT NULL,
	detail text NOT NULL,
	value integer NOT NULL,
	status text NOT NULL,
	created text NOT NULL,
	actor text NOT NULL
);

CREATE INDEX IF NOT EXISTS by_claim ON claims (uid);
CREATE TABLE IF NOT EXISTS contacts (
	phone text PRIMARY KEY NOT NULL,
	name text NOT NULL,
	email text NOT NULL,
	consent integer NOT NULL,
	updated text NOT NULL
);

CREATE TABLE IF NOT EXISTS intake (
	id text PRIMARY KEY NOT NULL,
	phone text NOT NULL,
	source text NOT NULL,
	choice integer NOT NULL,
	created text NOT NULL,
	station text NOT NULL,
	visit text NOT NULL
);

CREATE INDEX IF NOT EXISTS by_phone ON intake (phone);
CREATE TABLE IF NOT EXISTS ledger (
	id text PRIMARY KEY NOT NULL,
	uid text NOT NULL,
	delta integer NOT NULL,
	reason text NOT NULL,
	actor text NOT NULL,
	created text NOT NULL
);

CREATE INDEX IF NOT EXISTS account ON ledger (uid);
CREATE TABLE IF NOT EXISTS limits (
	key text PRIMARY KEY NOT NULL,
	count integer NOT NULL
);

CREATE TABLE IF NOT EXISTS members (
	uid text PRIMARY KEY NOT NULL,
	phone text NOT NULL,
	name text NOT NULL,
	email text NOT NULL,
	profile text NOT NULL,
	created text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS member_phone ON members (phone);
CREATE TABLE IF NOT EXISTS occupancy (
	day text NOT NULL,
	unit text NOT NULL,
	tick integer NOT NULL,
	booking text NOT NULL,
	PRIMARY KEY(day, unit, tick)
);

CREATE INDEX IF NOT EXISTS by_booking ON occupancy (booking);
CREATE TABLE IF NOT EXISTS outbox (
	id text PRIMARY KEY NOT NULL,
	recipient text NOT NULL,
	subject text NOT NULL,
	body text NOT NULL,
	state text NOT NULL,
	created text NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
	key text PRIMARY KEY NOT NULL,
	value text NOT NULL
);

CREATE TABLE IF NOT EXISTS signups (
	phone text NOT NULL,
	event text NOT NULL,
	name text NOT NULL,
	email text NOT NULL,
	created text NOT NULL,
	PRIMARY KEY(phone, event)
);

CREATE TABLE IF NOT EXISTS versions (
	key text PRIMARY KEY NOT NULL,
	actor text NOT NULL,
	created text NOT NULL
);
create unique index if not exists member_email on members(lower(email));
create index if not exists booking_phone on bookings(phone);
create index if not exists chronological on bookings(updated desc);
create index if not exists notices on outbox(state,created);
-- Only a second independently verified Supabase identity can join a wallet.
create table if not exists linked_logins (
  auth_id text primary key, uid text not null unique references members(uid),
  created timestamptz not null default now(), check(auth_id<>uid)
);
create table if not exists payments(
  receipt text primary key, channel text not null check(channel in ('Gaming','Café')),
  uid text references members(uid), price int not null check(price>0),
  credit int not null check(credit>=0 and credit<=price),
  paid int not null check(paid=price-credit),
  bonus int not null check(bonus>=0),
  actor text not null, created text not null
);
create index if not exists by_sale on payments(created desc);
-- API and jobs connect as the backend database role. These tables have no
-- browser-facing grants or policies, even if someone exposes this schema.
do $$
declare tbl text;
begin
  foreach tbl in array array['schema_versions','bookings','members','contacts','intake',
  'claims','settings','signups','versions','ledger','occupancy','limits','outbox','payments','linked_logins']
  loop
    execute format('alter table ctrl.%I enable row level security',tbl);
    execute format('revoke all on table ctrl.%I from public',tbl);
  end loop;
end $$;
insert into schema_versions(id) values('001_ctrl') on conflict do nothing;
COMMIT;
