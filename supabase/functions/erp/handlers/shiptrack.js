// bx-track-1 (owner 8 Dec 2026): Benndar Express shipments feed the public website's parcel tracking, so staff never
// type a step twice. The customer types a shipment code (TR/AC/PC) or a customer code (C-n) on the website.
// Migration 199 (ship_track_queue).
//
// What goes out (POST {TRACK_PUSH_URL}/api/v1/track/push, header X-Track-Token = TRACK_PUSH_TOKEN; website spec in
// G:\benndar-express-site\docs\tracking-spec.md): code, customer code (the traveller's C-n for a TR shipment),
// direction, carton count, and only the steps the ERP really recorded, each with the time it was recorded and a place
// that is one of our offices or an airport. Never a name, phone, address, item name or a planned/guessed time
// (a flight's planned landing is not "arrived" until staff press the step). Events carry ext_id so a resend is a no-op.
//
// Owner-only ("Only me" app 'bxtrack'): a business queues pushes when the provider's flag is on for everyone, or when
// its owner is the platform admin. Nothing is sent until the website address + key are set (env TRACK_PUSH_URL /
// TRACK_PUSH_TOKEN, or deps.trackPush in tests). A draft shipment (not sealed / booked yet) is held, not sent.
// Retry: after the call is saved one send is tried; a failure waits 1, 2, 4 ... minutes (at most 6 hours) and the
// 'alerts' timer (every 10 minutes, jobs.js) sends what is due.
//
//   erpShipTrack({code?})        status: switched on? address set? queue rows (one code, or the latest 50)
//   erpShipTrackSend({code?})    queue this code (or every sealed shipment and every parcel) and send now
//   trackMarkShip(ctx, shipId) / trackMark(ctx, code)   called by shipments.js / shipparcel.js after a recorded step
//   trackDrain(ctx, {codes?})    send what is due (the timer, the after-save step, Send now)
import { getConfig } from '../lib/ext.js';
import { isPlatformAdmin } from './platform.js';
import { roleAtLeast } from '../allow.js';

const str = (v) => String(v == null ? '' : v).trim();
const iso = (d) => (d ? new Date(d).toISOString() : null);
const CODE = /^(TR|AC|PC)-\d{1,6}$/;
const BATCH = 20;
const TIMEOUT_MS = 8000;

function env(k) {
  try {
    if (globalThis.Deno && globalThis.Deno.env) return globalThis.Deno.env.get(k) || '';
    if (globalThis.process && globalThis.process.env) return globalThis.process.env[k] || '';
  } catch (_) { /* no access */ }
  return '';
}
export function trackConfig(ctx) {
  const d = (ctx.deps && ctx.deps.trackPush) || {};
  const base = str(d.url != null ? d.url : env('TRACK_PUSH_URL')).replace(/\/+$/, '');
  const url = !base ? '' : /\/track\/push$/.test(base) ? base : base + '/api/v1/track/push';
  return { url, token: str(d.token != null ? d.token : env('TRACK_PUSH_TOKEN')) };
}

/** Is website tracking switched on for this business? (owner-only app 'bxtrack') */
export async function trackOn(ctx) {
  if (ctx.memo && ctx.memo.__bxtrack !== undefined) return ctx.memo.__bxtrack;
  let on = false;
  try {
    if (str(await getConfig(ctx, 'business_kind', '')) === 'cargo') {
      const ctl = (ctx.deps && ctx.deps.control) || ctx.sql;
      let flag = null;
      try { flag = (await ctl`select enabled from erp_app_flags where key = 'bxtrack'`)[0] || null; } catch (_) { flag = null; }
      if (flag && flag.enabled) on = true;
      else {
        const owners = await ctx.sql`select user_id from memberships where business_id = ${ctx.biz} and role = 'owner'`;
        for (const o of owners) if (await isPlatformAdmin(ctx.sql, o.user_id)) { on = true; break; }
      }
    }
  } catch (_) { on = false; }
  if (ctx.memo) ctx.memo.__bxtrack = on;
  return on;
}

// ---------- what the website gets
const PORT = { ICN: 'Incheon Airport', DAC: 'Dhaka Airport' };
const OFFICE = { ICN: 'Korea office', DAC: 'Dhaka office' };
// [what the ERP wrote, site stage, place: 'from'|'to' office/port or '', note en, note bn]
const RULES = [
  [/^(Shipment made, packing started|Air cargo made|Way back of \S+: packing started)/, 'received', 'fromOffice', '', ''],
  [/^Sealed, ready to hand over/, 'packed', 'fromOffice', '', ''],
  [/^Booked with the forwarder/, 'packed', 'fromOffice', 'Booked on air cargo', 'এয়ার কার্গোতে বুক করা হয়েছে'],
  [/^Handed to the traveller/, 'to_airport', '', '', ''],
  [/^Picked up/, 'to_airport', '', '', ''],
  [/^Flight left/, 'departed', 'fromPort', '', ''],
  [/^Landed, at customs/, 'arrived', 'toPort', 'In customs clearance', 'কাস্টমস ক্লিয়ারেন্স চলছে'],
  [/^In hand - shipment complete \(scan /, 'scanned_in', 'toOffice', 'QR scanned', 'কিউআর স্ক্যান করা হয়েছে'],
  [/^In hand - shipment complete/, 'scanned_in', 'toOffice', '', ''],
  [/^Counted: /, 'scanned_in', 'toOffice', 'Counted', 'গণনা সম্পন্ন'],
];
function placeOf(t, which) {
  if (which === 'fromOffice') return OFFICE[t.from_port] || '';
  if (which === 'toOffice') return OFFICE[t.to_port] || '';
  if (which === 'fromPort') return PORT[t.from_port] || '';
  if (which === 'toPort') return PORT[t.to_port] || '';
  return '';
}
const extOf = (ctx, code, id) => 'bx:' + String(ctx.biz).replace(/-/g, '').slice(0, 8) + ':' + code + ':' + id;

/** The recorded steps of one shipment row, as website events (ext ids made for `forCode`). */
async function shipEvents(ctx, t, forCode) {
  const rows = await ctx.tx`select id, what, at from ship_events where business_id = ${ctx.biz} and ship_id = ${t.id} order by id`;
  const out = [];
  for (const r of rows) {
    const rule = RULES.find((x) => x[0].test(r.what));
    if (!rule) continue;
    out.push({ stage: rule[1], at: iso(r.at), place: placeOf(t, rule[2]), note_en: rule[3], note_bn: rule[4], ext_id: extOf(ctx, forCode, 'e' + r.id) });
  }
  return out;
}

/** The website body for one code, or {held: reason} when it must not go out yet. */
export async function trackBody(ctx, code) {
  const c = str(code).toUpperCase();
  if (!CODE.test(c)) return { held: 'Not a code the website knows.' };
  if (c.startsWith('PC-')) {
    const p = (await ctx.tx`select * from ship_parcels where business_id = ${ctx.biz} and code = ${c}`)[0];
    if (!p) return { held: 'No parcel with that code.' };
    const pl = (await ctx.tx`select country from ship_places where id = ${p.place_id}`)[0] || {};
    const office = pl.country === 'KR' ? OFFICE.ICN : pl.country === 'BD' ? OFFICE.DAC : '';
    // the shipments this owner's goods came on (kept on the parcel once handed over)
    let ships = [];
    if (p.state === 'handed') {
      const codes = str(p.ship_codes).split(' ').filter(Boolean);
      if (codes.length) ships = await ctx.tx`select * from ships where business_id = ${ctx.biz} and code in ${ctx.tx(codes)} order by id`;
    } else {
      ships = await ctx.tx`select distinct s.* from ship_moves m join ship_goods g on g.id = m.goods_id join ships s on s.id = m.ship_id
        where m.business_id = ${ctx.biz} and m.kind = 'arrive' and m.place_id = ${p.place_id} and g.owner_kind = 'other' and lower(g.owner_label) = lower(${p.owner_label})
        order by s.id`;
    }
    const events = [];
    for (const t of ships) events.push(...(await shipEvents(ctx, t, c)));
    events.push({ stage: 'ready_for_pickup', at: iso(p.created_at), place: office, note_en: '', note_bn: '', ext_id: extOf(ctx, c, 'ready') });
    if (p.state === 'handed' && p.handed_at) events.push({ stage: 'delivered', at: iso(p.handed_at), place: office, note_en: 'Collected from our office', note_bn: 'আমাদের অফিস থেকে নেওয়া হয়েছে', ext_id: extOf(ctx, c, 'handed') });
    const dir = ships[0] ? (ships[0].from_port === 'DAC' ? 'bd_kr' : 'kr_bd') : (pl.country === 'KR' ? 'bd_kr' : 'kr_bd');
    return { body: { code: c, customer_code: null, direction: dir, cartons: 1, events } };
  }
  const t = (await ctx.tx`select * from ships where business_id = ${ctx.biz} and code = ${c} order by trip_no desc limit 1`)[0];
  if (!t) return { held: 'No shipment with that code.' };
  if (Number(t.step) < 1) return { held: 'Not sealed / booked yet: a draft is not shown to customers.' };
  let cartons = 0;
  if (t.type === 'air') cartons = Number(t.cartons) || 0;
  else cartons = (await ctx.tx`select count(*)::int as n from ship_trip_bags where ship_id = ${t.id} and removed_at is null`)[0].n;
  if (!cartons) return { held: t.type === 'air' ? 'Write the carton count in the cargo details first.' : 'No bag in this shipment: nothing to count on the website.' };
  let customer = null;
  if (t.type === 'trip' && t.carrier_id) {
    const pc = str(((await ctx.tx`select code from ship_people where id = ${t.carrier_id}`)[0] || {}).code);
    if (/^C-\d{1,6}$/.test(pc)) customer = pc;
  }
  return { body: { code: c, customer_code: customer, direction: t.from_port === 'DAC' ? 'bd_kr' : 'kr_bd', cartons, events: await shipEvents(ctx, t, c) } };
}

// ---------- the queue
export async function trackMark(ctx, code) {
  const c = str(code).toUpperCase();
  if (!CODE.test(c) || !(await trackOn(ctx))) return false;
  await ctx.tx`insert into ship_track_queue (business_id, code) values (${ctx.biz}, ${c})
    on conflict (business_id, code) do update set state = 'wait', next_at = now(), tries = 0, updated_at = now()`;
  if (ctx.afterCommit) {
    ctx.memo.__bxq = ctx.memo.__bxq || [];
    if (!ctx.memo.__bxq.length) {
      // once this call is saved: one try now (its own transaction; a failure waits for the timer)
      ctx.afterCommit(() => ctx.deps.sql.begin((t2) => trackDrain({ ...ctx, tx: t2, memo: {}, afterCommit: null, onRollback: null }, { codes: ctx.memo.__bxq.slice() })));
    }
    if (!ctx.memo.__bxq.includes(c)) ctx.memo.__bxq.push(c);
  }
  return true;
}
export async function trackMarkShip(ctx, shipId) {
  try {
    if (!(await trackOn(ctx))) return;
    const r = (await ctx.tx`select code from ships where business_id = ${ctx.biz} and id = ${shipId}`)[0];
    if (r) await trackMark(ctx, r.code);
  } catch (e) { console.error('bxtrack mark', e); }   // never stops the shipment step itself
}

function backoff(tries) { return Math.min(2 ** Math.max(0, tries - 1), 360) * 60e3; }

/** Send the due rows (or the given codes). Returns {sent, held, failed}. */
export async function trackDrain(ctx, opts) {
  const o = opts || {};
  const res = { sent: 0, held: 0, failed: 0, waiting: 0 };
  const rows = o.codes && o.codes.length
    ? await ctx.tx`select * from ship_track_queue where business_id = ${ctx.biz} and code in ${ctx.tx(o.codes)} order by id for update skip locked`
    : await ctx.tx`select * from ship_track_queue where business_id = ${ctx.biz} and state = 'wait' and next_at <= now() order by next_at limit ${BATCH} for update skip locked`;
  if (!rows.length) return res;
  const cfg = trackConfig(ctx);
  const f = (ctx.deps && ctx.deps.fetch) || globalThis.fetch;
  for (const q of rows) {
    const b = await trackBody(ctx, q.code);
    if (b.held) {
      await ctx.tx`update ship_track_queue set state = 'held', last_error = ${b.held}, updated_at = now() where id = ${q.id}`;
      res.held++; continue;
    }
    if (!cfg.url || !cfg.token) {
      await ctx.tx`update ship_track_queue set state = 'wait', last_error = 'The website address or key is not set on the ERP server.', next_at = now() + interval '1 hour', updated_at = now() where id = ${q.id}`;
      res.waiting++; continue;
    }
    let err = '';
    try {
      const ac = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ac ? setTimeout(() => ac.abort(), TIMEOUT_MS) : null;
      let r;
      try { r = await f(cfg.url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-track-token': cfg.token }, body: JSON.stringify(b.body), signal: ac ? ac.signal : undefined }); }
      finally { if (timer) clearTimeout(timer); }
      if (!r || !(r.status >= 200 && r.status < 300)) {
        let txt = '';
        try { txt = typeof r.text === 'function' ? await r.text() : ''; } catch (_) { txt = ''; }
        err = 'The website said ' + (r ? r.status : '?') + (txt ? ': ' + str(txt).replace(/\s+/g, ' ').slice(0, 200) : '');
      }
    } catch (e) { err = 'Could not reach the website: ' + str((e && e.message) || e).slice(0, 160); }
    if (!err) {
      await ctx.tx`update ship_track_queue set state = 'sent', tries = 0, last_error = '', sent_at = now(), sent_events = ${b.body.events.length}, updated_at = now() where id = ${q.id}`;
      res.sent++;
    } else {
      const tries = Number(q.tries) + 1;
      await ctx.tx`update ship_track_queue set state = 'wait', tries = ${tries}, last_error = ${err}, next_at = ${new Date(Date.now() + backoff(tries))}, updated_at = now() where id = ${q.id}`;
      res.failed++;
    }
  }
  return res;
}

// ---------- the owner's screen
async function gate(ctx) {
  if (str(await getConfig(ctx, 'business_kind', '')) !== 'cargo') throw new Error('Website tracking is only in the shipment business.');
  if (!roleAtLeast(ctx.s.role, 'shareholder') && !(await isPlatformAdmin(ctx.sql, ctx.s.userId))) throw new Error('Only the owner sees website tracking.');
}
const rowOut = (r) => ({ code: r.code, state: r.state, tries: r.tries, lastError: r.last_error, sentAt: iso(r.sent_at), sentEvents: r.sent_events, nextAt: iso(r.next_at), at: iso(r.updated_at) });
export async function trackState(ctx, code) {
  const c = str(code).toUpperCase();
  const cfg = trackConfig(ctx);
  const rows = c ? await ctx.tx`select * from ship_track_queue where business_id = ${ctx.biz} and code = ${c}`
    : await ctx.tx`select * from ship_track_queue where business_id = ${ctx.biz} order by updated_at desc limit 50`;
  return { on: await trackOn(ctx), configured: !!(cfg.url && cfg.token), rows: rows.map(rowOut) };
}
export async function erpShipTrack(ctx, payload) {
  await gate(ctx);
  return trackState(ctx, (payload || {}).code);
}
export async function erpShipTrackSend(ctx, payload) {
  await gate(ctx);
  if (!(await trackOn(ctx))) throw new Error('Website tracking is switched off for this business (Apps → Only me → Website tracking).');
  const c = str((payload || {}).code).toUpperCase();
  let codes;
  if (c) {
    if (!CODE.test(c)) throw new Error('A code like TR-0001, AC-0001 or PC-0001.');
    codes = [c];
  } else {
    const s = await ctx.tx`select distinct code from ships where business_id = ${ctx.biz} and step >= 1`;
    const p = await ctx.tx`select code from ship_parcels where business_id = ${ctx.biz}`;
    codes = s.map((r) => r.code).concat(p.map((r) => r.code));
  }
  for (const k of codes) await ctx.tx`insert into ship_track_queue (business_id, code) values (${ctx.biz}, ${k})
    on conflict (business_id, code) do update set state = 'wait', next_at = now(), tries = 0, updated_at = now()`;
  const sent = codes.length ? await trackDrain(ctx, { codes: codes.slice(0, 200) }) : { sent: 0, held: 0, failed: 0, waiting: 0 };
  return { ...sent, ...(await trackState(ctx, c)) };
}

export const HANDLERS = { erpShipTrack, erpShipTrackSend };
