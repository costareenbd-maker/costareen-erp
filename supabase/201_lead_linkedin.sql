-- 201 li-premium-1 (owner 18 Dec 2026: his personal LinkedIn is now Premium Business; "every plan updated so no
-- paid feature is missed"). A lead keeps the company facts read on a Premium company page (staff, growth, hiring)
-- and the last LinkedIn touch (connection sent, InMail sent / replied, viewed my profile, message). The touches
-- themselves are rows in inbox_lead_events ("LinkedIn: InMail sent"); these columns are the latest for the list.
alter table public.inbox_leads add column if not exists co_size     integer;        -- employees on LinkedIn
alter table public.inbox_leads add column if not exists co_growth   numeric(6,1);   -- headcount growth, % a year
alter table public.inbox_leads add column if not exists co_hiring   boolean;        -- open jobs on LinkedIn
alter table public.inbox_leads add column if not exists li_last     text;           -- connect | inmail | inmail_reply | viewed | message
alter table public.inbox_leads add column if not exists li_last_at  timestamptz;
create index if not exists inbox_lead_events_li_idx on public.inbox_lead_events (business_id, at) where what like 'LinkedIn:%';
