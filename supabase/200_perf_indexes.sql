-- perf-1 (15 Dec 2026): indexes for reads that run on every page open or every minute and had no index to use.
-- Measured with pg_stat_statements + EXPLAIN on the dev database (see docs/CHANGES.md perf-1). Additive only: no table,
-- row or column changes, safe to run again. `create index if not exists` keeps it idempotent.

-- 1. The bell / alerts read on every page open (erpAlerts, platform health):
--      select ... from erp_errors where business_id = $1 and who = $2 and at > now() - interval '..' order by at desc limit ..
--      select count(*), ... from erp_errors where business_id = $1 and who <> $2 and at > now() - interval '..'
--    erp_errors had only its primary key, so every call read the whole table.
create index if not exists erp_errors_biz_at_idx on public.erp_errors (business_id, at desc);

-- Looked at and left alone: the inbox timer's reads (inbox_channels is served by its unique key (business_id, kind, ..);
-- inbox_comments has no rows on dev, so an index there could not be measured), and business_config by (business_id, key),
-- which its unique key already serves.

-- 2. Platform > Health "last run of each timer": a lateral `order by start_time desc limit 1` per job over
--    cron.job_run_details, which pg_cron never trims (90k rows on dev). The cron schema belongs to the database's admin
--    role on some installs; when this role may not add the index, it is skipped with a notice and nothing else changes.
do $$
begin
  if to_regclass('cron.job_run_details') is not null then
    begin
      execute 'create index if not exists job_run_details_job_start_idx on cron.job_run_details (jobid, start_time desc)';
    exception when insufficient_privilege or undefined_table then
      raise notice 'perf-1: cron.job_run_details index skipped (%).', sqlerrm;
    end;
  end if;
end $$;
