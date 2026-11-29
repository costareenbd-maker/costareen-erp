-- benstock-2 (29 Nov 2026): goods of our shops leave a Benndar Express office and are received in the shop's own ERP.
-- Owner: "Benndar is a shipping company; the goods are sold through other channels. When they are sold from our
-- platform we enter them there in one click, and they go down here." One send = one code (BX-0001) with lines; the
-- shop's staff see it on their Stock entry screen and receive it (their normal receive: stock, lots, cost book).
create table if not exists public.ship_handoffs (
  id               bigserial primary key,
  business_id      uuid not null references public.businesses(id) on delete cascade,   -- the shipment business
  shop_business_id uuid not null references public.businesses(id) on delete cascade,   -- the shop that receives
  code             text not null,                                                        -- BX-0001, one per send
  goods_id         bigint not null references public.ship_goods(id),
  name             text not null,
  qty              int not null check (qty > 0),
  place_id         bigint not null references public.ship_places(id),
  move_id          bigint references public.ship_moves(id),
  state            text not null default 'sent' check (state in ('sent', 'received', 'back')),
  sku              text not null default '',
  got_qty          int,
  received_at      timestamptz,
  received_by      text not null default '',
  note             text not null default '',
  sent_by          text not null default '',
  from_name        text not null default '',
  shop_name        text not null default '',
  place_name       text not null default '',                                             -- the office it left                                             -- the shop's name as the goods say                                             -- the shipment business's name (the shop cannot read that row)
  created_at       timestamptz not null default now()
);
create index if not exists ship_handoffs_shop_idx on public.ship_handoffs (shop_business_id, state, code);
create index if not exists ship_handoffs_biz_idx on public.ship_handoffs (business_id, code);

alter table public.ship_handoffs enable row level security;
drop policy if exists ship_handoffs_read on public.ship_handoffs;
create policy ship_handoffs_read on public.ship_handoffs for select to authenticated
  using (business_id in (select public.my_business_ids('member')) or shop_business_id in (select public.my_business_ids('member')));
drop policy if exists ship_handoffs_ins on public.ship_handoffs;
create policy ship_handoffs_ins on public.ship_handoffs for insert to authenticated
  with check (business_id in (select public.my_business_ids('member')));
drop policy if exists ship_handoffs_upd on public.ship_handoffs;
create policy ship_handoffs_upd on public.ship_handoffs for update to authenticated
  using (business_id in (select public.my_business_ids('member')) or shop_business_id in (select public.my_business_ids('member')))
  with check (business_id in (select public.my_business_ids('member')) or shop_business_id in (select public.my_business_ids('member')));
grant select, insert, update on public.ship_handoffs to authenticated;
grant usage, select on sequence public.ship_handoffs_id_seq to authenticated;

