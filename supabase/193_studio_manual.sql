-- studiomanual-1 (owner 29 Nov 2026, for Oliareen's marketer Raj): a second Studio mode, "ম্যানুয়াল", beside the automatic one
-- (studio-1 / studiosteps-1 stay exactly as they are). Raj drives every step himself:
--   1 গল্প     his story / 4 scenes in his own words (Claude may split a long text into 4 scenes or rewrite one on his ask)
--   2 ছবি      one picture per scene, made FROM that scene's text; he picks the source each time (ChatGPT / Gemini / Veo) with
--              the source's limit shown; a picture is saved to his library and/or put in frame slot 1-4
--   3 ভিডিও    4 clips, one from each placed picture, each continuing into the next (start frame = picture N, end = picture N+1)
--   4 সম্পূর্ণ   the 4 clips joined and edited into one video by the existing render pipeline (content_studio_jobs kind 'render',
--              detail.manual = true) - versions, save / to drafts, bell and WhatsApp as before
-- Changing one part (one scene, one picture, one clip) redoes only that part and what depends on it; nothing is deleted
-- (an older row stays, state 'replaced'). Every row is also the learning record (his sources, prompts, redos, picks); it is
-- never pushed into the automatic Studio as is (the PC engine copies the files to G:\oliareen-brand\raj-manual as references).
do $$ begin
  alter table public.content_studio_projects drop constraint if exists content_studio_projects_mode_check;
  alter table public.content_studio_projects add constraint content_studio_projects_mode_check check (mode in ('video', 'steps', 'manual'));
end $$;

create table if not exists public.content_studio_manual (
  id          bigserial primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  project_id  bigint not null references public.content_studio_projects(id) on delete cascade,
  user_id     uuid not null,
  step        text not null check (step in ('split', 'story', 'pic', 'clip')),
  scene       smallint,                                -- story / clip: the scene (1-4); pic: the scene whose text it was made from
  slot        smallint,                                -- pic only: the frame (1-4) he put it in ("পরের ধাপে ব্যবহার করুন"); null = not placed
  source      text not null check (source in ('him', 'claude', 'chatgpt', 'gemini', 'veo', 'still', 'library')),
  prompt      text not null default '',                -- what he asked (his whole story for a split, his note for a picture / clip)
  text        text not null default '',                -- story: the scene text
  state       text not null default 'queued' check (state in ('queued', 'making', 'waiting', 'ready', 'failed', 'replaced')),
  saved       boolean not null default false,          -- pic: in his library
  file_path   text,                                    -- content/studio-manual/<uuid>.jpg|mp4 in the business's file store
  error       text,
  limited     boolean not null default false,          -- failed because the source's limit was used up (does not count as used)
  detail      jsonb not null default '{}'::jsonb,      -- storyId / picId / nextPicId / his edit history / the Flow request ...
  replaced_by bigint,
  created_at  timestamptz not null default now(),
  made_at     timestamptz,
  mirrored_at timestamptz                              -- copied to the owner's PC (raj-manual folder)
);
create index if not exists content_studio_manual_p_idx on public.content_studio_manual (project_id, step, scene, id);
create index if not exists content_studio_manual_q_idx on public.content_studio_manual (business_id, state, source);
create index if not exists content_studio_manual_u_idx on public.content_studio_manual (business_id, user_id, saved);

alter table public.content_studio_manual enable row level security;
drop policy if exists content_studio_manual_read on public.content_studio_manual;
create policy content_studio_manual_read on public.content_studio_manual for select to authenticated using (business_id in (select public.my_business_ids('member')));
drop policy if exists content_studio_manual_ins on public.content_studio_manual;
create policy content_studio_manual_ins on public.content_studio_manual for insert to authenticated with check (business_id in (select public.my_business_ids('manager')));
drop policy if exists content_studio_manual_upd on public.content_studio_manual;
create policy content_studio_manual_upd on public.content_studio_manual for update to authenticated using (business_id in (select public.my_business_ids('manager'))) with check (business_id in (select public.my_business_ids('manager')));
grant select, insert, update on public.content_studio_manual to authenticated;
grant usage, select on sequence public.content_studio_manual_id_seq to authenticated;
