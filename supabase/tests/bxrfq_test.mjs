// bx-rfq-1: the benndar.com RFQ inbox in the Benndar desk - owner-only, server to server, key never leaves the ERP.
import { sql, FIX, web, owner, mgr, sales, makeShareholder, shareholder, check, done } from './harness.mjs';

const B = FIX.B, B2 = FIX.B2;
const KEY = 'site-key-0123456789abcdef';
const rows = [
  { id: 2, name: 'Second Buyer', company: 'Second Co', country: 'Vietnam', email: 'two@example.com', phone: '', products: ['bopp-film'], application: '', specs: '', quantity: '1', unit: 'ton', destination_port: 'Haiphong', message: 'Price?', consent: true, lang: 'en', status: 'new', note: '', created_at: '2026-12-11T05:00:00' },
  { id: 1, name: 'Kim Buyer', company: 'Acme Pack', country: 'India', email: 'kim@example.com', phone: '+91 1', products: ['pvc-rigid-film', 'aluminium-foil'], application: 'Pharma blister', specs: '250 micron', quantity: '5', unit: 'ton', destination_port: 'Chennai', message: '', consent: true, lang: 'ko', status: 'new', note: '', created_at: '2026-12-10T05:00:00' },
];
const seen = [];
let down = false;
web.on(/^https:\/\/benndar\.test\/api\/v1\/erp\/rfq/, (url, opts) => {
  seen.push({ url, method: opts.method, key: opts.headers['x-erp-token'], body: opts.body ? JSON.parse(opts.body) : null });
  if (down) return { status: 502, body: 'bad gateway' };
  if (opts.headers['x-erp-token'] !== KEY) return { status: 403, body: { detail: 'Forbidden' } };
  const u = new URL(url), m = /\/rfq\/(\d+)$/.exec(u.pathname);
  if (!m) {
    const st = u.searchParams.get('status');
    const items = rows.filter((r) => !st || r.status === st);
    const counts = { new: 0, replied: 0, closed: 0 };
    rows.forEach((r) => { counts[r.status]++; });
    return { status: 200, body: { items, total: items.length, page: 1, page_size: 50, counts } };
  }
  const r = rows.find((x) => x.id === Number(m[1]));
  if (!r) return { status: 404, body: { detail: 'RFQ not found' } };
  if (opts.method === 'PATCH') { const b = JSON.parse(opts.body); if (b.status) r.status = b.status; if (b.note != null) r.note = b.note; }
  return { status: 200, body: r };
});

// 0. not a cargo business: switched off even for the owner (owner is not the platform admin yet)
let r = await owner('erpBxRfq', [{}]);
check('off on a shop business', !r.ok && /switched off/.test(r.error), r);

for (const b of [B, B2]) await sql`insert into business_config (business_id, key, value) values (${b}, 'business_kind', 'cargo') on conflict (business_id, key) do update set value = 'cargo'`;
r = await owner('erpBxRfq', [{}]);
check('cargo but no flag and owner not platform admin: off', !r.ok && /switched off/.test(r.error), r);

// 1. owner = platform admin: on; no key yet -> told, nothing called
await sql`insert into platform_admins (user_id) values (${FIX.U.owner}) on conflict do nothing`;
r = await owner('erpBxRfq', [{}]);
check('on, not configured, empty list, default address', r.ok && r.result.on && r.result.configured === false && r.result.items.length === 0 && r.result.url === 'https://benndar.com', r);
check('nothing sent without a key', seen.length === 0, seen);
r = await owner('erpBxRfqGet', [{ id: 1 }]);
check('get without key: plain sentence', !r.ok && /key is not set/.test(r.error), r);

// 2. staff never get in (buyers' details)
for (const [who, fn] of [['manager', mgr], ['sales', sales]]) {
  r = await fn('erpBxRfq', [{}]);
  check(who + ' refused', !r.ok, r);
  r = await fn('erpBxRfqConnect', [{ key: KEY }]);
  check(who + ' cannot set the key', !r.ok, r);
}
await makeShareholder();
r = await shareholder('erpBxRfq', [{}]);
check('shareholder refused', !r.ok, r);

// 3. connect: bad address / short key refused; key is write-only
r = await owner('erpBxRfqConnect', [{ url: 'ftp://x' }]);
check('bad address refused', !r.ok && /https/.test(r.error), r);
r = await owner('erpBxRfqConnect', [{ key: 'short' }]);
check('short key refused', !r.ok, r);
r = await owner('erpBxRfqConnect', [{ url: 'https://benndar.test/', key: KEY }]);
check('connected, key never returned', r.ok && r.result.configured === true && r.result.url === 'https://benndar.test' && !JSON.stringify(r.result).includes(KEY), r);
const sec = await sql`select business_id from business_secrets where key = 'BENNDAR_RFQ_KEY'`;
check('key stored for this business only', sec.length === 1 && sec[0].business_id === B, sec);

// 4. list, filter, detail
r = await owner('erpBxRfq', [{}]);
check('list from the website', r.ok && r.result.total === 2 && r.result.items[0].company === 'Second Co' && r.result.counts.new === 2, r);
check('fields mapped (port, products)', r.result.items[1].port === 'Chennai' && r.result.items[1].products.length === 2 && r.result.items[1].lang === 'ko', r.result.items[1]);
check('key sent as header, not in the url', seen.every((s) => s.key === KEY && !s.url.includes(KEY)), seen);
check('the list result never carries the key', !JSON.stringify(r.result).includes(KEY), '');
r = await owner('erpBxRfq', [{ status: 'bogus' }]);
check('unknown status refused', !r.ok, r);
r = await owner('erpBxRfqGet', [{ id: 1 }]);
check('detail', r.ok && r.result.company === 'Acme Pack' && r.result.specs === '250 micron', r);
r = await owner('erpBxRfqGet', [{ id: 99 }]);
check('missing on the website: plain sentence', !r.ok && /not on the website/.test(r.error), r);

// 5. status + note
r = await owner('erpBxRfqSet', [{ id: 1, status: 'replied' }]);
check('marked replied', r.ok && r.result.status === 'replied' && seen[seen.length - 1].method === 'PATCH' && JSON.stringify(seen[seen.length - 1].body) === '{"status":"replied"}', r);
r = await owner('erpBxRfqSet', [{ id: 1, note: '  Sent price on WhatsApp ' }]);
check('note saved, trimmed, status kept', r.ok && r.result.note === 'Sent price on WhatsApp' && r.result.status === 'replied', r);
r = await owner('erpBxRfqSet', [{ id: 1, status: 'archived' }]);
check('bad status refused before the website', !r.ok && /Unknown status/.test(r.error), r);
r = await owner('erpBxRfqSet', [{ id: 1 }]);
check('nothing to change refused', !r.ok, r);
r = await owner('erpBxRfqSet', [{ id: 1, note: 'x'.repeat(2001) }]);
check('long note refused', !r.ok && /too long/.test(r.error), r);
r = await owner('erpBxRfq', [{ status: 'replied' }]);
check('filter replied', r.ok && r.result.items.length === 1 && r.result.items[0].id === 1, r);

// 6. wrong key and website down: plain sentences
await owner('erpBxRfqConnect', [{ key: 'wrong-key-0123456789abcdef' }]);
r = await owner('erpBxRfq', [{}]);
check('wrong key: told to paste again', !r.ok && /refused the key/.test(r.error), r);
await owner('erpBxRfqConnect', [{ key: KEY }]);
down = true;
r = await owner('erpBxRfq', [{}]);
check('site error: plain sentence', !r.ok && /error \(502\)/.test(r.error), r);
down = false;
r = await owner('erpBxRfqConnect', [{ clearKey: true }]);
check('key can be removed', r.ok && r.result.configured === false, r);

done();
