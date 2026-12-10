// bx-rfq-1 (owner 11 Dec 2026): the benndar.com RFQ inbox (requests for quotation from foreign buyers) lives in the
// ERP's Benndar desk, so the owner never needs a separate admin login on the website. Each RFQ is still e-mailed to him
// by the website; this is where he reads them, marks them replied / closed and keeps a short note.
//
// The ERP talks to the website server to server: {url}/api/v1/erp/rfq (GET list ?status=, GET /{id}, PATCH /{id}
// {status?, note?}), header X-Erp-Token. Nothing is stored in the ERP: the website's rfq table stays the only copy.
// Address = business_config 'bxrfq_url' (default https://benndar.com); key = business_secrets BENNDAR_RFQ_KEY
// (never returned to the page). Website side: G:\benndar-site backend/app/routers/rfq.py erp_router, env RFQ_ERP_TOKEN.
//
// Owner-only ("Only me" app 'bxrfq'): a business of kind 'cargo' (Benndar) whose owner is the platform admin, or any
// cargo business once the provider turns the flag on for everyone. Only the owner (or the platform admin) gets in -
// buyers' names, e-mails and phones are not for staff.
//
//   erpBxRfq({status?, page?})          {on, configured, items, total, counts, page, pageSize}
//   erpBxRfqGet({id})                   one RFQ
//   erpBxRfqSet({id, status?, note?})   status new / replied / closed and/or the owner's note
//   erpBxRfqConnect({url?, key?})       save the website address and/or key (key write-only; '' = keep)
import { getConfig, setConfig, getSecret, setSecret, httpFetch } from '../lib/ext.js';
import { isPlatformAdmin } from './platform.js';

const str = (v) => String(v == null ? '' : v).trim();
const DEFAULT_URL = 'https://benndar.com';
const STATUSES = ['new', 'replied', 'closed'];
const KEY = 'BENNDAR_RFQ_KEY';

/** Is the RFQ inbox switched on for this business? (owner-only app 'bxrfq', cargo businesses only) */
export async function rfqOn(ctx) {
  if (ctx.memo && ctx.memo.__bxrfq !== undefined) return ctx.memo.__bxrfq;
  let on = false;
  try {
    if (str(await getConfig(ctx, 'business_kind', '')) === 'cargo') {
      const ctl = (ctx.deps && ctx.deps.control) || ctx.sql;
      let flag = null;
      try { flag = (await ctl`select enabled from erp_app_flags where key = 'bxrfq'`)[0] || null; } catch (_) { flag = null; }
      if (flag && flag.enabled) on = true;
      else {
        const owners = await ctx.sql`select user_id from memberships where business_id = ${ctx.biz} and role = 'owner'`;
        for (const o of owners) if (await isPlatformAdmin(ctx.sql, o.user_id)) { on = true; break; }
      }
    }
  } catch (_) { on = false; }
  if (ctx.memo) ctx.memo.__bxrfq = on;
  return on;
}

async function gate(ctx) {
  if (ctx.s.role !== 'owner' && !(await isPlatformAdmin(ctx.sql, ctx.s.userId))) throw new Error('Only the owner sees the website\'s buyer requests.');
  if (!(await rfqOn(ctx))) throw new Error('The website\'s buyer requests are switched off for this business (Apps → Only me → Website RFQs).');
}

async function site(ctx) {
  const base = str(await getConfig(ctx, 'bxrfq_url', '')) || DEFAULT_URL;
  return { base: base.replace(/\/+$/, ''), key: str(await getSecret(ctx, KEY)) };
}

function cleanUrl(u) {
  const v = str(u).replace(/\/+$/, '');
  if (!v) return '';
  if (!/^https?:\/\/[^\s/]+(\/[^\s]*)?$/i.test(v)) throw new Error('The website address must start with https://');
  if (/^http:\/\//i.test(v) && !/^http:\/\/(localhost|127\.0\.0\.1|host\.docker\.internal|[a-z0-9-]+)(:\d+)?(\/|$)/i.test(v)) throw new Error('The website address must start with https://');
  return v;
}

const rowOut = (r) => ({
  id: Number(r.id), name: str(r.name), company: str(r.company), country: str(r.country), email: str(r.email),
  phone: str(r.phone), products: Array.isArray(r.products) ? r.products.map(str) : [], application: str(r.application),
  specs: str(r.specs), quantity: str(r.quantity), unit: str(r.unit), port: str(r.destination_port), message: str(r.message),
  lang: str(r.lang), status: STATUSES.includes(r.status) ? r.status : 'new', note: str(r.note), at: r.created_at ? str(r.created_at) : null,
});

async function call(ctx, method, path, body) {
  const s = await site(ctx);
  if (!s.key) throw new Error('The website key is not set yet (Benndar → RFQ → Connection).');
  const res = await httpFetch(ctx, s.base + '/api/v1/erp/rfq' + path, {
    method, body, headers: { 'x-erp-token': s.key, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
  });
  if (res.code === 403) throw new Error('The website refused the key. Paste the key again (Benndar → RFQ → Connection).');
  if (res.code === 404) throw new Error('This request is not on the website.');
  if (res.code === 422) throw new Error('The website did not accept that change.');
  if (res.code === 0) throw new Error('The website could not be reached. Try again in a minute.');
  if (res.code < 200 || res.code >= 300 || !res.json) throw new Error('The website answered with an error (' + res.code + '). Try again in a minute.');
  return res.json;
}

export async function erpBxRfq(ctx, payload) {
  await gate(ctx);
  const p = payload || {};
  const status = str(p.status);
  if (status && !STATUSES.includes(status)) throw new Error('Unknown status.');
  const s = await site(ctx);
  const out = { on: true, configured: !!s.key, url: s.base, items: [], total: 0, counts: { new: 0, replied: 0, closed: 0 }, page: 1, pageSize: 50 };
  if (!s.key) return out;
  const page = Math.max(1, Math.min(1000, Math.floor(Number(p.page) || 1)));
  const j = await call(ctx, 'GET', '?page=' + page + '&page_size=50' + (status ? '&status=' + status : ''));
  out.items = (j.items || []).map(rowOut);
  out.total = Number(j.total) || 0;
  for (const k of STATUSES) out.counts[k] = Number((j.counts || {})[k]) || 0;
  out.page = page;
  return out;
}

export async function erpBxRfqGet(ctx, payload) {
  await gate(ctx);
  const id = Math.floor(Number((payload || {}).id));
  if (!(id > 0)) throw new Error('Which request?');
  return rowOut(await call(ctx, 'GET', '/' + id));
}

export async function erpBxRfqSet(ctx, payload) {
  await gate(ctx);
  const p = payload || {};
  const id = Math.floor(Number(p.id));
  if (!(id > 0)) throw new Error('Which request?');
  const body = {};
  if (p.status != null && p.status !== '') {
    if (!STATUSES.includes(p.status)) throw new Error('Unknown status.');
    body.status = p.status;
  }
  if (p.note != null) {
    const n = String(p.note).trim();
    if (n.length > 2000) throw new Error('The note is too long (2000 letters at most).');
    body.note = n;
  }
  if (!Object.keys(body).length) throw new Error('Nothing to change.');
  return rowOut(await call(ctx, 'PATCH', '/' + id, body));
}

export async function erpBxRfqConnect(ctx, payload) {
  await gate(ctx);
  const p = payload || {};
  if (p.url != null) await setConfig(ctx, 'bxrfq_url', cleanUrl(p.url));
  const key = str(p.key);
  if (key) {
    if (key.length < 16 || key.length > 200 || /\s/.test(key)) throw new Error('That does not look like the website key.');
    await setSecret(ctx, KEY, key);
  }
  if (p.clearKey === true) await setSecret(ctx, KEY, '');
  const s = await site(ctx);
  return { configured: !!s.key, url: s.base };
}

export const HANDLERS = { erpBxRfq, erpBxRfqGet, erpBxRfqSet, erpBxRfqConnect };
