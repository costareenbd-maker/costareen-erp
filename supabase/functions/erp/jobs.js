// The sheet ERP's time-driven triggers and its doPost webhook, re-homed.
//
//   nightly   (03:00 Dhaka)   Steadfast payout sync + backup, every business; old log rows pruned (pruneLogs)
//   campaigns (every 10 min)  spread WhatsApp campaigns that have work waiting
//   websync   (every 15 min)  pull website orders, push stock (czSyncCycle)
//   deliveries (every hour)   delivered parcels: record the payment, clear the due (erpDeliveryTick)
//
// pg_cron calls the Edge Function with header x-erp-cron (deploy/cron.sql).
// Each business runs in its own transaction, as that business's owner, so
// row-level security still applies and one business failing cannot stop
// the others. Failures go to erp_errors like any other call.

import { ERP_ROLES, ERP_DISCOUNT_CAP } from './allow.js';

/** Owner of each business (or just the ones asked for). */
export async function owners(sql, ids) {
  // one ACTIVE owner per business (the earliest), and no suspended business: a switched-off owner sees
  // nothing through row security, so a job run as them silently does nothing (or backs up empty tables)
  return ids && ids.length
    ? sql`select distinct on (m.business_id) m.business_id, m.user_id, b.name from memberships m join businesses b on b.id = m.business_id
          where m.role = 'owner' and coalesce(m.active, true) and b.suspended_at is null and m.business_id = any(${ids})
          order by m.business_id, m.created_at`
    : sql`select distinct on (m.business_id) m.business_id, m.user_id, b.name from memberships m join businesses b on b.id = m.business_id
          where m.role = 'owner' and coalesce(m.active, true) and b.suspended_at is null
          order by m.business_id, m.created_at`;
}

/** Run fn(ctx) for one business, inside one transaction, as its owner. */
export async function asBusiness(deps, row, label, fn) {
  const sql = deps.sql;
  const s = {
    userId: row.user_id, name: row.who || 'Timer', role: 'owner', roleLabel: ERP_ROLES.owner.label,
    discountCap: ERP_DISCOUNT_CAP.owner, businessId: row.business_id, businessName: row.name,
    memberships: [{ business_id: row.business_id, role: 'owner', name: row.name }], implicit: true, job: true,   // mgr-quiet-1: a timer / webhook, not a person
  };
  const claims = JSON.stringify({ sub: row.user_id, role: 'authenticated' });
  try {
    const out = await sql.begin(async (tx) => {
      await tx`select set_config('role', 'authenticated', true),
                      set_config('request.jwt.claims', ${claims}, true)`;
      return fn({ tx, sql: deps.sqlAux || sql, s, biz: row.business_id, now: new Date(), memo: {}, deps });
    });
    // a timer may have changed the books (payouts, web orders): drop the kept dashboard
    try { await sql`delete from erp_dash_cache where business_id = ${row.business_id}`; } catch (_) { /* never fatal */ }
    return out;
  } catch (e) {
    try {
      await sql`insert into erp_errors (business_id, who, role, action, message, build)
                values (${row.business_id}, ${row.who || 'Timer'}, 'owner', ${label},
                        ${String((e && e.message) || e).slice(0, 500)}, 'jobs')`;
    } catch (_) { /* never the reason a job stops */ }
    return { error: String((e && e.message) || e) };
  }
}

/** Try an optional export; a missing one is simply skipped. */
async function maybe(mod, name) {
  try { const m = await import(mod); return typeof m[name] === 'function' ? m[name] : null; } catch (_) { return null; }
}

/** Joint stock across databases (handlers/joint.js): only on the provider's own server, which reaches every company. */
async function jointCheck(deps) {
  if (!deps.tenantDeps || (deps.install && deps.install.bridged)) return 'skipped';
  const rec = await maybe('./handlers/joint.js', 'jointReconcile');
  if (!rec) return 'skipped';
  try { return await rec(deps); } catch (e) { return { error: String((e && e.message) || e) }; }
}

async function crmJob(deps, sql, out) {
  const crmT = await maybe('./handlers/crm.js', 'crmTick');
  let cids = [];
  try { cids = (await sql`select distinct business_id from crm_hooks where on_`).map((r) => r.business_id); } catch (_) { cids = []; }
  if (crmT && cids.length) for (const row of await owners(sql, cids)) { try { out['crm:' + row.name] = await asBusiness(deps, row, 'crm:tick', (ctx) => crmT(ctx)); } catch (e) { out['crm:' + row.name] = String((e && e.message) || e); } }
}
/** content-desk-1 (handlers/contentdesk.js): due Content desk events go to each business's own content engine. */
async function contentJob(deps, sql, out) {
  const tick = await maybe('./handlers/contentdesk.js', 'contentTick');
  let ids = [];
  try { ids = (await sql`select distinct business_id from content_events where due_at <= now() and (state = 'waiting' or (state = 'failed' and tries < 2))`).map((r) => r.business_id); } catch (_) { ids = []; }
  if (tick && ids.length) for (const row of await owners(sql, ids)) { try { out['content:' + row.name] = await asBusiness(deps, row, 'content:tick', (ctx) => tick(ctx)); } catch (e) { out['content:' + row.name] = String((e && e.message) || e); } }
}
/** studio-1 (handlers/studio.js): a finished studio video -> WhatsApp to the person who asked for it, once. */
async function studioJob(deps, sql, out) {
  const tick = await maybe('./handlers/studio.js', 'studioNotifyTick');
  let ids = [];
  try { ids = (await sql`select distinct business_id from content_studio_jobs where state in ('done', 'failed') and notified_at is null and finished_at > now() - interval '1 day'`).map((r) => r.business_id); } catch (_) { ids = []; }
  if (tick && ids.length) for (const row of await owners(sql, ids)) { try { out['studio:' + row.name] = await asBusiness(deps, row, 'studio:notify', (ctx) => tick(ctx)); } catch (e) { out['studio:' + row.name] = String((e && e.message) || e); } }
}
/** clinic-1 (handlers/clinic.js): holds that ran out, the doctor's nudge, the patients' reminders. */
async function clinicJob(deps, sql, out) {
  const tick = await maybe('./handlers/clinic.js', 'clinicTick');
  let ids = [];
  try { ids = (await sql`select distinct business_id from clinic_consults where state in ('requested', 'confirmed') and starts_at > now() - interval '1 hour'`).map((r) => r.business_id); } catch (_) { ids = []; }
  if (tick && ids.length) for (const row of await owners(sql, ids)) { try { out['clinic:' + row.name] = await asBusiness(deps, row, 'clinic:tick', (ctx) => tick(ctx)); } catch (e) { out['clinic:' + row.name] = String((e && e.message) || e); } }
}
/** final-server (10 Nov 2026): the server's own logs do not grow for ever. Each table keeps what its screens read
 *  (errors 180 days - the provider's error list; AI log 180 days; speed samples 30 days; activity 90 days as in core.js;
 *  public-page hit counters 1 day; skill previews 7 days). Each delete is its own statement: one missing table never
 *  stops the others. Returns {table: rows removed}. */
export async function pruneLogs(sql) {
  const out = {};
  // the activity log (who did what) and the AI log (spend, what the AI wrote) are history and are NEVER pruned - nothing
  // traceable is deleted; only technical logs and short-lived helper rows go
  for (const [t, keep] of [['erp_errors', '180 days'], ['erp_speed', '30 days'],
                           ['erp_pub_hits', '1 day'], ['engine_skill_previews', '7 days'], ['erp_op_keys', '3 days']]) {
    try { out[t] = (await sql`delete from ${sql(t)} where at < now() - ${keep}::interval`).count; } catch (e) { out[t] = 'skipped: ' + String((e && e.message) || e).slice(0, 80); }
  }
  return out;
}

/**
 * final-server (10 Nov 2026): one run of a job at a time. pg_cron fires the inbox tick every minute and the hourly jobs
 * on the hour; a slow run (a courier that answers late, a big backup) used to overlap with the next, and two ticks
 * could then send one reply twice or back up the same business twice. The lock is held on one reserved connection
 * for the whole run; a second caller gets {skipped} and the timer simply tries again next time.
 */
export async function runJob(deps, job) {
  const key = 'erp-job:' + String(job);
  // the lock lives on its own one-connection pool (deps.jobLock, made in index.ts) so the job's own work keeps the
  // whole main pool; without one (the tests) a connection of the main pool is reserved for it
  let r = null;
  const lockPool = deps.jobLock || deps.sql;
  try { r = typeof lockPool.reserve === 'function' ? await lockPool.reserve() : null; } catch (_) { r = null; }
  if (r) {
    let got = false;
    try { got = !!(((await r`select pg_try_advisory_lock(hashtext(${key})) as ok`)[0] || {}).ok); }
    catch (_) { try { r.release(); } catch (_) { /* gone */ } r = null; got = true; }   // no lock service: run anyway, as before
    if (!got) { try { r.release(); } catch (_) { /* gone */ } return { skipped: 'the previous run of this job is still going' }; }
  }
  try { return await runJobNow(deps, job); }
  finally {
    if (r) { try { await r`select pg_advisory_unlock(hashtext(${key}))`; } catch (_) { /* the connection may be gone */ } try { r.release(); } catch (_) { /* gone */ } }
  }
}

async function runJobNow(deps, job) {
  const sql = deps.sql;
  const out = {};
  if (job === 'nightly') {
    out.pruned = await pruneLogs(sql);
    const sfNightly = await maybe('./handlers/courier.js', 'sfNightly');
    const backupNow = await maybe('./handlers/settings.js', 'backupNow');
    for (const row of await owners(sql)) {
      out[row.name] = {
        steadfast: sfNightly ? await asBusiness(deps, row, 'nightly:steadfast', (ctx) => sfNightly(ctx)) : 'skipped',
        backup: backupNow ? await asBusiness(deps, row, 'nightly:backup', (ctx) => backupNow(ctx, 'night')) : 'skipped',
        seo: await asBusiness(deps, row, 'nightly:seo', async (ctx) => { try { return await (await import('./handlers/seo.js')).seoNightly(ctx); } catch (e) { return 'failed: ' + String((e && e.message) || e).slice(0, 120); } }),
        holds: await asBusiness(deps, row, 'nightly:holds', async (ctx) => { try { return await (await import('./handlers/holds.js')).expireHolds(ctx); } catch (e) { return 'failed: ' + String((e && e.message) || e).slice(0, 120); } }),
        youtube: await asBusiness(deps, row, 'nightly:youtube', async (ctx) => { try { return await (await import('./handlers/creatorportal.js')).ytRefresh(ctx, {}); } catch (e) { return 'failed: ' + String((e && e.message) || e).slice(0, 120); } }),
      };
    }
    // the master catalogue: every listed product linked to its item, the unsure ones asked of the AI reader
    if (deps.control) { try { out['catalogue'] = await (await import('./handlers/catalogue.js')).catalogSync(deps, { ai: true }); } catch (e) { out['catalogue'] = 'failed: ' + String((e && e.message) || e).slice(0, 200); } }
    out.joint = await jointCheck(deps);
  } else if (job === 'campaigns') {
    const tick = await maybe('./handlers/campaigns.js', 'campaignTick');
    const which = await maybe('./handlers/campaigns.js', 'spreadBusinesses');
    if (tick && which) {
      const ids = await which(sql);
      if (ids && ids.length) {
        for (const row of await owners(sql, ids)) {
          out[row.name] = await asBusiness(deps, row, 'campaigns:tick', (ctx) => tick(ctx));
        }
      }
    }
  } else if (job === 'alerts') {
    const push = await maybe('./handlers/alerts.js', 'alertsPush');
    const which = await maybe('./handlers/alerts.js', 'alertBusinesses');
    if (push && which) {
      const ids = await which(sql);
      if (ids.length) {
        for (const row of await owners(sql, ids)) {
          if (out[row.name]) continue;               // one owner per business is enough
          out[row.name] = await asBusiness(deps, row, 'alerts:push', (ctx) => push(ctx));
        }
      }
    }
    // ship-4: vendor shipment reminders (flight tomorrow, landed, late) on WhatsApp, once each
    const shipT = await maybe('./handlers/shipnotify.js', 'shipNotifyTick');
    let shipIds = [];
    try { shipIds = (await sql`select business_id from business_config where key = 'business_kind' and value = 'cargo'`).map((r) => r.business_id); } catch (_) { shipIds = []; }
    if (shipT && shipIds.length) for (const row of await owners(sql, shipIds)) {
      if (out['ship:' + row.name]) continue;
      try { out['ship:' + row.name] = await asBusiness(deps, row, 'ship:notify', (ctx) => shipT(ctx)); } catch (e) { out['ship:' + row.name] = String((e && e.message) || e); }
    }
    // bx-track-1: shipment steps the website has not got yet (retry queue; owner-only app 'bxtrack')
    const trackD = await maybe('./handlers/shiptrack.js', 'trackDrain');
    if (trackD && shipIds.length) for (const row of await owners(sql, shipIds)) {
      if (out['track:' + row.name]) continue;
      try { out['track:' + row.name] = await asBusiness(deps, row, 'ship:track', (ctx) => trackD(ctx, {})); } catch (e) { out['track:' + row.name] = String((e && e.message) || e); }
    }
  } else if (job === 'sheet') {
    // the live backup sheet: tabs whose rows changed are written again
    const tick = await maybe('./handlers/sheet.js', 'sheetTick');
    const ids = (await sql`select c.business_id from business_config c join business_secrets s on s.business_id = c.business_id and s.key = 'GOOGLE_REFRESH'
                           where c.key = 'google_sheet_id' and coalesce(c.value, '') <> ''`).map((r) => r.business_id);
    if (tick && ids.length) {
      for (const row of await owners(sql, ids)) {
        if (out[row.name]) continue;
        out[row.name] = await asBusiness(deps, row, 'sheet:write', (ctx) => tick(ctx));
      }
    }
  } else if (job === 'inbox') {
    // every minute: answers whose wait is over, held chats whose time is up, follow-ups, comments, order updates
    const tick = await maybe('./handlers/inbox.js', 'inboxTick');
    let ids = [];
    try { ids = (await sql`select distinct business_id from inbox_channels where status in ('live', 'practice')`).map((r) => r.business_id); } catch (_) { ids = []; }
    try { for (const r of await sql`select distinct business_id from landing_pages`) if (!ids.includes(r.business_id)) ids.push(r.business_id); } catch (_) { /* before 135 */ }
    if (tick && ids.length) for (const row of await owners(sql, ids)) out[row.name] = await asBusiness(deps, row, 'inbox:tick', (ctx) => tick(ctx));
    // social posts (handlers/social.js): publish what is due, finish Instagram uploads, read the figures
    const social = await maybe('./handlers/social.js', 'socialTick');
    let sids = [];
    try { sids = (await sql`select business_id from social_posts where (state in ('scheduled', 'publishing')) or (state = 'published' and published_at > now() - interval '30 days' and (stats_at is null or stats_at < now() - interval '1 hour')) union select business_id from social_assets where status = 'rendering' union select business_id from business_config where key = 'ad_daily' and value like '%"on":true%' union select business_id from social_inspo where status = 'studying' union select business_id from social_posts where state = 'published' and published_at > now() - interval '60 days' group by business_id`).map((r) => r.business_id); } catch (_) { sids = []; }
    if (social && sids.length) for (const row of await owners(sql, sids)) { try { out['social:' + row.name] = await asBusiness(deps, row, 'social:tick', (ctx) => social(ctx)); } catch (e) { out['social:' + row.name] = String((e && e.message) || e); } }
    // factory-1 (handlers/factory.js): the weekly ad factory - Monday plans, approved pictures post, Friday reviews
    const facT = await maybe('./handlers/factory.js', 'factoryTick');
    let fids = [];
    try { fids = (await sql`select business_id from business_config where key = 'ad_factory' and value like '%"on":true%'`).map((r) => r.business_id); } catch (_) { fids = []; }
    if (facT && fids.length) for (const row of await owners(sql, fids)) { try { out['factory:' + row.name] = await asBusiness(deps, row, 'factory:tick', (ctx) => facT(ctx)); } catch (e) { out['factory:' + row.name] = String((e && e.message) || e); } }
    // paid ads (handlers/ads.js): every hour, results and spend from Meta, the caps and the auto-pause rules
    const adsTick = await maybe('./handlers/ads.js', 'adsTick');
    let aids = [];
    try { aids = (await sql`select distinct business_id from ad_campaigns where status in ('running', 'paused', 'ready') and campaign_id is not null and (stats_at is null or stats_at < now() - interval '1 hour')`).map((r) => r.business_id); } catch (_) { aids = []; }
    if (adsTick && aids.length) for (const row of await owners(sql, aids)) { try { out['ads:' + row.name] = await asBusiness(deps, row, 'ads:tick', (ctx) => adsTick(ctx)); } catch (e) { out['ads:' + row.name] = String((e && e.message) || e); } }
    // crm-1 (handlers/crm.js): events to the addresses (n8n ...) that have not had them yet
    await crmJob(deps, sql, out);
    await contentJob(deps, sql, out);
    await studioJob(deps, sql, out);
    await clinicJob(deps, sql, out);
  } else if (job === 'crm') {
    // the same event delivery alone (n8n-1: the dev ERP's timer runs only this, no inbox/social/ads)
    await crmJob(deps, sql, out);
    await contentJob(deps, sql, out);
    await studioJob(deps, sql, out);
    await clinicJob(deps, sql, out);
  } else if (job === 'drive') {
    // copies of new files into each connected owner's Google Drive
    const tick = await maybe('./handlers/google.js', 'driveTick');
    const ids = (await sql`select distinct q.business_id from drive_queue q join business_secrets s on s.business_id = q.business_id and s.key = 'GOOGLE_REFRESH'
                           where q.done_at is null and q.tries < 5`).map((r) => r.business_id);
    if (tick && ids.length) {
      for (const row of await owners(sql, ids)) {
        if (out[row.name]) continue;
        out[row.name] = await asBusiness(deps, row, 'drive:copy', (ctx) => tick(ctx));
      }
    }
  } else if (job === 'deliveries') {
    out.joint = await jointCheck(deps);       // joint sales across databases: confirm or take out what was left pending
    // every company copy follows the newest release by itself (only the provider's own server does this)
    if (!(deps.install && deps.install.bridged) && !(deps.install && deps.install.id)) {
      const upd = await maybe('./handlers/installer.js', 'updateAll');
      if (upd) { try { out.updates = await upd(deps); } catch (e) { out.updates = { error: String((e && e.message) || e) }; } }
      const doms = await maybe('./handlers/installer.js', 'domainsAll');
      if (doms) { try { out.domains = await doms(deps); } catch (e) { out.domains = { error: String((e && e.message) || e) }; } }
    }
    // erpDeliveryTick: delivered parcels have their due cleared, every hour
    const tick = await maybe('./handlers/courier.js', 'deliveryTick');
    if (tick) {
      const keyed = (await sql`select distinct business_id from business_secrets where key in ('CZ_SYNC_KEY', 'ERP_SF_KEY')`).map((r) => r.business_id);
      const withParcels = (await sql`select distinct business_id from courier_log where booked_at > now() - interval '60 days'`).map((r) => r.business_id);
      const ids = Array.from(new Set(keyed.concat(withParcels)));
      if (ids.length) {
        for (const row of await owners(sql, ids)) {
          if (out[row.name]) continue;
          out[row.name] = await asBusiness(deps, row, 'deliveries:tick', (ctx) => tick(ctx));
        }
      }
    }
  } else if (job === 'websync') {
    const pull = await maybe('./handlers/weborders.js', 'pullWebOrders');
    const push = await maybe('./handlers/weborders.js', 'pushStockToWebsite');
    // only businesses that have a website key
    // only where the key is saved AND the owner switched the sync on (Settings > Connections)
    // (the plugin's key, or a WooCommerce / Shopify shop's keys - checked when switching on, and by the pull itself)
    const keyed = (await sql`select c.business_id from business_config c
                             where c.key = 'website_sync_on' and c.value = '1'
                               and exists (select 1 from business_secrets s where s.business_id = c.business_id
                                           and s.key in ('CZ_SYNC_KEY', 'WOO_KEY', 'SHOPIFY_TOKEN'))`).map((r) => r.business_id);
    if (keyed.length) {
      for (const row of await owners(sql, keyed)) {
        // fix-4 H19: orders in and stock out in ONE transaction under the website lock - when the orders could not be
        // read the stock is not sent (it would offer again units the website already sold)
        const both = await asBusiness(deps, row, 'websync', async (ctx) => {
          const a = pull ? await pull(ctx) : 'skipped';
          if (a && typeof a === 'object' && a.ok === false) return { pull: a, push: 'skipped: the orders did not come in' };
          return { pull: a, push: push ? await push(ctx, 'apply') : 'skipped' };
        });
        out[row.name] = both && both.pull !== undefined ? both : { pull: both, push: 'skipped: the orders did not come in' };
      }
    }
    // the open market: every business that shares its stock lists it again (stock bands, prices, new products)
    if (deps.control) {
      const { marketRefresh } = await import('./handlers/market.js');
      const sharing = (await sql`select business_id from business_config where key = 'market_share_on' and value = '1'`).map((r) => r.business_id);
      if (sharing.length) {
        for (const row of await owners(sql, sharing)) {
          out['market:' + row.name] = await asBusiness(deps, row, 'websync:market', (ctx) => marketRefresh(ctx));
        }
      }
      // new or renamed listings get their catalogue item at once (by the words; the AI reader waits for the night)
      try { const cr = await (await import('./handlers/catalogue.js')).catalogSync(deps, { ai: false }); if (cr && cr.looked) out['catalogue'] = cr; } catch (e) { out['catalogue'] = 'failed: ' + String((e && e.message) || e).slice(0, 200); }
      // Stage N9: suppliers that sell through resellers - the reseller catalogue and the order states
      const { resellerRefresh } = await import('./handlers/resellers.js');
      const resellers = (await sql`select business_id from business_config where key = 'reseller_on' and value = '1'`).map((r) => r.business_id);
      if (resellers.length) {
        for (const row of await owners(sql, resellers)) {
          out['resellers:' + row.name] = await asBusiness(deps, row, 'websync:resellers', (ctx) => resellerRefresh(ctx));
        }
      }
    }
  } else if (job === 'heartbeat') {
    // a company's copy reports to its provider (lib/control.js); nothing on the provider's own system
    const { heartbeat } = await import('./lib/control.js');
    out.heartbeat = await heartbeat(deps);
  } else {
    throw new Error('Unknown job: ' + job);
  }
  return out;
}

/**
 * WhatsApp STOP webhook (erpWaHook_). Evolution posts to
 * .../erp?biz=<business id>&hook=<word>; waHook checks the word against the
 * business's secret itself, so a forged biz gets nowhere.
 */
export async function runHook(deps, query, body) {
  const biz = String(query.biz || '');
  if (!/^[0-9a-f-]{36}$/i.test(biz)) return { ok: false, error: 'unknown business' };
  const waHook = await maybe('./handlers/campaigns.js', 'waHook');
  if (!waHook) return { ok: false, error: 'not available' };
  const rows = await owners(deps.sql, [biz]);
  if (!rows.length) return { ok: false, error: 'unknown business' };
  const r = await asBusiness(deps, rows[0], 'whatsapp:hook', (ctx) => waHook(ctx, body, query));
  return r && r.error ? { ok: false, error: 'not handled' } : { ok: true, result: r };
}
