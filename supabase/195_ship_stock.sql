-- benstock-1 (29 Nov 2026): stock of the shipment business (Benndar Express) by office.
-- Owner: "what do we have in Bangladesh and what abroad, office by office". Goods are counted when they are packed
-- (the packing list) and once more when the bag is opened on arrival; whatever was really found goes into the office
-- chosen at the end of counting. Goods also come into an office by hand (bought in Korea, brought in), move between
-- offices, and leave a Korea office when they are packed into a shipment.
--   ship_places   our offices (Korea office, Dhaka office 1..3; renamed in the stock screen)
--   ship_goods    one product of one owner: our shop (Costareen / Oliareen), Benndar itself, or another person
--   ship_moves    every change of stock, signed qty (nothing deleted; a mistake is put right with another move)
--   ship_items    + goods_id (what a packing line is), from_place_id (packed out of that office's stock),
--                   owner_kind (shop / ours / other); for_label keeps the owner's name as before
--   ships         + stock_place_id / stocked_at (the office the counted goods went into)

create table if not exists public.ship_places (
  id          bigserial primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  name        text not null,
  country     text not null default 'BD' check (country in ('KR', 'BD', 'OTHER')),
  sort        int not null default 0,
  retired_at  timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists ship_places_name_idx on public.ship_places (business_id, lower(name));

create table if not exists public.ship_goods (
  id               bigserial primary key,
  business_id      uuid not null references public.businesses(id) on delete cascade,
  name             text not null,
  owner_kind       text not null default 'ours' check (owner_kind in ('shop', 'ours', 'other')),
  owner_label      text not null default '',
  owner_phone      text not null default '',
  shop_business_id uuid,
  shop_sku         text not null default '',
  created_at       timestamptz not null default now()
);
create unique index if not exists ship_goods_key_idx on public.ship_goods (business_id, owner_kind, lower(owner_label), lower(name));

create table if not exists public.ship_moves (
  id          bigserial primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  goods_id    bigint not null references public.ship_goods(id),
  place_id    bigint not null references public.ship_places(id),
  qty         int not null check (qty <> 0),
  kind        text not null check (kind in ('in', 'arrive', 'pack', 'move', 'adjust', 'shop', 'owner')),
  ship_id     bigint references public.ships(id),
  pair_id     bigint,
  note        text not null default '',
  by_user     uuid,
  by_name     text not null default '',
  at          timestamptz not null default now()
);
create index if not exists ship_moves_goods_idx on public.ship_moves (business_id, goods_id, place_id);
create index if not exists ship_moves_at_idx on public.ship_moves (business_id, at desc);

alter table public.ship_items add column if not exists goods_id bigint references public.ship_goods(id);
alter table public.ship_items add column if not exists from_place_id bigint references public.ship_places(id);
alter table public.ship_items add column if not exists owner_kind text not null default 'ours';
do $$ begin
  alter table public.ship_items add constraint ship_items_owner_kind_chk check (owner_kind in ('shop', 'ours', 'other'));
exception when duplicate_object then null; end $$;
alter table public.ships add column if not exists stock_place_id bigint references public.ship_places(id);
alter table public.ships add column if not exists stocked_at timestamptz;

do $$
declare t text;
begin
  foreach t in array array['ship_places', 'ship_goods', 'ship_moves'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (business_id in (select public.my_business_ids(''member'')))', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_ins', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (business_id in (select public.my_business_ids(''member'')))', t || '_ins', t);
    execute format('drop policy if exists %I on public.%I', t || '_upd', t);
    execute format('create policy %I on public.%I for update to authenticated using (business_id in (select public.my_business_ids(''member''))) with check (business_id in (select public.my_business_ids(''member'')))', t || '_upd', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('grant usage, select on sequence public.%I to authenticated', t || '_id_seq');
  end loop;
end $$;
