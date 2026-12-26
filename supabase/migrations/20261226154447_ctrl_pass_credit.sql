-- The booking row is locked before checking and debiting the same-day balance.
create table if not exists ctrl.pass_redemptions (
  receipt text primary key references ctrl.payments(receipt),
  booking text not null references ctrl.bookings(id),
  amount integer not null check (amount between 1 and 200)
);
alter table ctrl.pass_redemptions enable row level security;
revoke all on table ctrl.pass_redemptions from public;
create index if not exists by_pass on ctrl.pass_redemptions(booking);
create index if not exists by_payer on ctrl.payments(uid);
insert into ctrl.schema_versions(id) values('002_pass_credit') on conflict do nothing;
