-- benstock-3 (29 Nov 2026): other people's goods that came through our shipments (Benndar Express).
-- Owner: "their goods carry a QR; scanning it shows the owner has taken the product, and what that shipment earned
-- us is counted on our desk." One parcel (PC-0001) = one owner's goods waiting in one office; it is made by itself
-- when such goods come into an office. Handing over takes everything of that owner in that office out of stock
-- (moves 'owner') and records the fee we got (our income), with the shipments the goods came on.
create table if not exists public.ship_parcels (
  id           bigserial primary key,
  business_id  uuid not null references public.businesses(id) on delete cascade,
  code         text not null,
  owner_label  text not null,
  owner_phone  text not null default '',
  place_id     bigint not null references public.ship_places(id),
  state        text not null default 'waiting' check (state in ('waiting', 'handed')),
  fee_amt      numeric(14,2),
  fee_cur      text not null default 'BDT' check (fee_cur in ('BDT', 'KRW', 'USD')),
  paid_amt     numeric(14,2),
  lines        jsonb not null default '[]'::jsonb,   -- at hand-over: [{goodsId, name, qty}]
  ship_codes   text not null default '',             -- ' AC-0001 TR-0004 ' the shipments the goods came on
  handed_at    timestamptz,
  handed_by    text not null default '',
  note         text not null default '',
  created_at   timestamptz not null default now(),
  unique (business_id, code)
);
create unique index if not exists ship_parcels_waiting_idx on public.ship_parcels (business_id, lower(owner_label), place_id) where state = 'waiting';
create index if not exists ship_parcels_handed_idx on public.ship_parcels (business_id, handed_at desc);
alter table public.ship_moves add column if not exists parcel_id bigint references public.ship_parcels(id);

alter table public.ship_parcels enable row level security;
drop policy if exists ship_parcels_read on public.ship_parcels;
create policy ship_parcels_read on public.ship_parcels for select to authenticated using (business_id in (select public.my_business_ids('member')));
drop policy if exists ship_parcels_ins on public.ship_parcels;
create policy ship_parcels_ins on public.ship_parcels for insert to authenticated with check (business_id in (select public.my_business_ids('member')));
drop policy if exists ship_parcels_upd on public.ship_parcels;
create policy ship_parcels_upd on public.ship_parcels for update to authenticated using (business_id in (select public.my_business_ids('member'))) with check (business_id in (select public.my_business_ids('member')));
grant select, insert, update on public.ship_parcels to authenticated;
grant usage, select on sequence public.ship_parcels_id_seq to authenticated;
