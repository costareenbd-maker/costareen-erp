-- bx-track-1 (owner 8 Dec 2026): Benndar Express shipments feed the public website's parcel tracking.
-- The customer types a shipment code (TR/AC/PC) or a customer code (C-n) on the website and sees which step the goods
-- are at. The ERP sends the steps it has really recorded (never a guessed date) to the website's
-- POST /api/v1/track/push. This table is the send queue: one row per code, sent again until the website says OK.
-- No names, phones or addresses ever go out: only codes, steps, times, places (our offices / airports) and counts.
create table if not exists public.ship_track_queue (
  id          bigserial primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  code        text not null,                          -- TR-0001 / AC-0001 / PC-0001
  state       text not null default 'wait' check (state in ('wait', 'sent', 'held', 'failed')),
  tries       int not null default 0,
  next_at     timestamptz not null default now(),
  last_error  text not null default '',
  sent_at     timestamptz,
  sent_events int not null default 0,
  updated_at  timestamptz not null default now(),
  unique (business_id, code)
);
create index if not exists ship_track_queue_due_idx on public.ship_track_queue (state, next_at);

alter table public.ship_track_queue enable row level security;
drop policy if exists ship_track_queue_read on public.ship_track_queue;
create policy ship_track_queue_read on public.ship_track_queue for select to authenticated using (business_id in (select public.my_business_ids('member')));
drop policy if exists ship_track_queue_ins on public.ship_track_queue;
create policy ship_track_queue_ins on public.ship_track_queue for insert to authenticated with check (business_id in (select public.my_business_ids('member')));
drop policy if exists ship_track_queue_upd on public.ship_track_queue;
create policy ship_track_queue_upd on public.ship_track_queue for update to authenticated using (business_id in (select public.my_business_ids('member'))) with check (business_id in (select public.my_business_ids('member')));
grant select, insert, update on public.ship_track_queue to authenticated;
grant usage, select on sequence public.ship_track_queue_id_seq to authenticated;
