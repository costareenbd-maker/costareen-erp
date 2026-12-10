// Local stand-in for the `erp` Edge Function: same erpCall, Node http,
// throwaway database. For trying the real page on this computer only.
import http from 'node:http';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const require = createRequire(path.join(process.env.ERP_NODE_CWD || process.cwd(), 'package.json'));
const postgres = require('postgres');
const fnDir = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', 'functions', 'erp');
const { connect } = await import(pathToFileURL(path.join(fnDir, 'db.js')));
const { erpCall } = await import(pathToFileURL(path.join(fnDir, 'core.js')));
const { shopDoor } = await import(pathToFileURL(path.join(fnDir, 'handlers', 'shop.js')));
const { asBusiness, owners } = await import(pathToFileURL(path.join(fnDir, 'jobs.js')));
const { installRoute } = await import(pathToFileURL(path.join(fnDir, 'handlers', 'installer.js')));
const { signinRoute } = await import(pathToFileURL(path.join(fnDir, 'handlers', 'signin.js')));

const sql = connect(postgres, process.env.DB_URL);
// fake storage / PDF / outside world from the test harness (nothing leaves this computer)
const H = await import('./harness.mjs');
const deps = { ...H.deps, sql, control: connect(postgres, process.env.DB_URL, { max: 2 }), sqlAux: connect(postgres, process.env.DB_URL, { max: 2 }), verifyUser: async () => null };   // owner email sign-in is not simulated
const PORT = Number(process.env.PORT || 8794);
deps.hookBase = 'http://localhost:' + PORT + '/';
// local trial only (polish-1): BRIDGE_PASS=http://127.0.0.1:18791 (or that line in local/.bridge-pass) lets the Brand desk READ the real Mac bridge through an
// ssh forward. GET only - a write is refused here, so no post can be approved or sent from a local test by mistake.
let bridgePass = process.env.BRIDGE_PASS || '';
if (!bridgePass && process.env.LINK_KEY_FILE) { try { bridgePass = (await import('node:fs')).readFileSync(path.join(path.dirname(process.env.LINK_KEY_FILE), '.bridge-pass'), 'utf8').trim(); } catch (_) { /* not set */ } }
if (bridgePass) {
  // one or more addresses (space separated): the personal bridge and a business's content engine
  const bases = bridgePass.split(/\s+/).filter(Boolean).map((x) => x.replace(/\/+$/, ''));
  H.web.on({ test: (u) => bases.some((b0) => String(u).indexOf(b0) === 0) }, async (url, opts) => {
    // these reads take their question in a POST body; every other POST is a write and stays refused
    const post = opts && opts.method && opts.method !== 'GET', readPost = post && /\/(plan|biz\/state|biz\/posts|series|post\/view|line)$/.test(String(url).split('?')[0]);
    if (post && !readPost) return { status: 400, body: { error: 'Local test copy: this is read only.' } };
    const r = await fetch(url, { method: readPost ? 'POST' : 'GET', headers: opts.headers, body: readPost ? opts.body : undefined, signal: AbortSignal.timeout(60000) });
    return { status: r.status, body: await r.text() };
  });
}
// bx-track-1 (local trial only): TRACK_PUSH_URL=http://127.0.0.1:8021 (+ TRACK_PUSH_TOKEN) sends the shipment steps to a
// local Benndar Express website for real; every other outside call stays fake.
const trackBase = (process.env.TRACK_PUSH_URL || '').replace(/\/+$/, '');
if (trackBase) {
  H.web.on({ test: (u) => String(u).indexOf(trackBase + '/') === 0 }, async (url, opts) => {
    const r = await fetch(url, { method: 'POST', headers: opts.headers, body: opts.body, signal: AbortSignal.timeout(15000) });
    return { status: r.status, body: await r.text() };
  });
}
// bx-rfq-1 (local trial only): RFQ_SITE_URL=http://127.0.0.1:8031 lets the Benndar desk's RFQ tab talk to a local
// benndar.com backend for real (set the same address in RFQ → Connection); every other outside call stays fake.
const rfqBase = (process.env.RFQ_SITE_URL || '').replace(/\/+$/, '');
if (rfqBase) {
  H.web.on({ test: (u) => String(u).indexOf(rfqBase + '/api/v1/erp/rfq') === 0 }, async (url, opts) => {
    const r = await fetch(url, { method: opts.method || 'GET', headers: opts.headers, body: opts.body, signal: AbortSignal.timeout(15000) });
    return { status: r.status, body: await r.text() };
  });
  // RFQ_LOCAL_CARGO=1 (throwaway test DB only): the fixture business becomes a Benndar-style cargo business whose owner is the platform admin
  if (process.env.RFQ_LOCAL_CARGO === '1') {
    const fx = JSON.parse(process.env.FIX);
    await sql`insert into business_config (business_id, key, value) values (${fx.B}, 'business_kind', 'cargo') on conflict (business_id, key) do update set value = 'cargo'`;
    await sql`insert into platform_admins (user_id) values (${fx.U.owner}) on conflict do nothing`;
    await sql`update businesses set name = 'Benndar Express' where id = ${fx.B}`;
  }
}
// Stage N7: the Get-it-printed page PUTs the file straight to storage with a signed address; locally the fake storage
// lives in this process, so the signed address and the file links point back here (PUT /upload/..., GET /file/...)
deps.storage = { ...H.deps.storage,
  async signUpload(biz, folder, name) { return { url: deps.hookBase + 'upload/' + [biz, folder, name].join('/'), token: 'local', path: folder + '/' + name }; },
  async url(biz, folder, name) { return deps.hookBase + 'file/' + [biz, folder, name].join('/'); } };
if (process.env.LINK_ONLY) {
  // as deployed: no sign-in, a private link. One is made for the fixture owner and printed.
  const { keyHash, newKey } = await import(pathToFileURL(path.join(fnDir, 'handlers', 'access.js')));
  // local/run.py keeps the owner's key in a file so the link stays the same between starts
  const key = process.env.LINK_KEY || newKey();
  await sql`insert into erp_access_keys (key_hash, user_id, label) values (${await keyHash(key)}, ${JSON.parse(process.env.FIX).U.owner}, 'Local trial') on conflict (key_hash) do nothing`;
  if (process.env.LINK_KEY_FILE && !process.env.LINK_KEY) { try { (await import('node:fs')).writeFileSync(process.env.LINK_KEY_FILE, key); } catch (_) { /* printed below anyway */ } }
  deps.linkOnly = true;
  // locally the owner is also a platform admin, so the Platform screen can be tried
  try { await sql`insert into platform_admins (user_id, note) values (${JSON.parse(process.env.FIX).U.owner}, 'local') on conflict do nothing`; } catch (_) { /* before 043 */ }
  console.log('LINK http://localhost:8793/index-local.html#k=' + key);
}

http.createServer(async (req, res) => {
  const h = {
    'Access-Control-Allow-Origin': req.headers.origin || '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-erp-session, x-region',
    'Access-Control-Allow-Methods': 'POST, PUT, GET, OPTIONS',
    'Content-Type': 'application/json',
  };
  if (req.method === 'OPTIONS') { res.writeHead(200, { ...h, 'Access-Control-Allow-Headers': h['Access-Control-Allow-Headers'] + ', x-upsert' }); return res.end('ok'); }
  { const up = /^\/(upload|file)\/([^/?]+)\/(.+?)\/([^/?]+)(\?.*)?$/.exec(req.url);   // Stage N7: the local stand-in for the storage bucket
    if (up && req.method === 'PUT') { const parts = []; for await (const c of req) parts.push(c); await H.deps.storage.save(up[2], decodeURIComponent(up[3]), decodeURIComponent(up[4]), Buffer.concat(parts), req.headers['content-type'] || ''); res.writeHead(200, h); return res.end('{"Key":"ok"}'); }
    if (up && req.method === 'GET') { const bytes = await H.deps.storage.read(up[2], decodeURIComponent(up[3]), decodeURIComponent(up[4])); if (!bytes) { res.writeHead(404, h); return res.end('{}'); } res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment; filename="' + up[4] + '"' }); return res.end(Buffer.from(bytes)); } }
  let raw = '';
  for await (const c of req) raw += c;
  // the open door for any website (handlers/shop.js), as index.ts does
  { const sm = /[?&]signin=(check|forgot)/.exec(req.url);
    if (sm && req.method === 'POST') { let b = {}; try { b = JSON.parse(raw || '{}'); } catch (_) {} const out = await signinRoute(deps, sm[1], b); res.writeHead(200, h); return res.end(JSON.stringify(out)); } }
  if (/[?&](install|control)=/.test(req.url)) {
    const r = await installRoute(deps, new Request('http://localhost:' + PORT + req.url, { method: req.method, headers: req.headers, body: req.method === 'POST' ? raw : undefined }));
    res.writeHead(r.status, h); return res.end(JSON.stringify(r.body));
  }
  if (/[?&]pub=/.test(req.url)) {   // the public pages (handlers/passport.js), as index.ts does
    const { pubRoute } = await import(pathToFileURL(path.join(fnDir, 'handlers', 'passport.js')));
    const r = await pubRoute(deps, new Request('http://localhost:' + PORT + req.url, { method: req.method, headers: req.headers, body: req.method === 'POST' ? raw : undefined }), { asBusiness, owners, tenantDeps: null });
    res.writeHead(r.status, h); return res.end(JSON.stringify(r.body));
  }
  // review-1: the review page's API (web/review.html), as index.ts does
  { const rm = /[?&]inbox=review&r=([0-9a-f]{32})/.exec(req.url);
    if (rm) {
      const rv = await import(pathToFileURL(path.join(fnDir, 'handlers', 'reviews.js')));
      const row = (await sql`select business_id from review_asks where token = ${rm[1]}`)[0];
      if (!row) { res.writeHead(404, h); return res.end('{"ok":false,"error":"This page is not available."}'); }
      let b = {}; try { b = JSON.parse(raw || '{}'); } catch (_) {}
      const o = (await owners(sql, [row.business_id]))[0];
      const r = await asBusiness(deps, o, 'inbox:review', (ctx) => (req.method === 'POST' ? rv.reviewAct(ctx, rm[1], b, '127.0.0.1') : rv.reviewPage(ctx, rm[1])));
      res.writeHead(r.status, h); return res.end(JSON.stringify(r.body));
    } }
  if (/[?&]shop=/.test(req.url)) {
    const r = await shopDoor(deps, asBusiness, owners, new Request('http://localhost:' + PORT + req.url, { method: req.method, headers: req.headers, body: req.method === 'POST' ? raw : undefined }));
    res.writeHead(r.status, h); return res.end(JSON.stringify(r.body));
  }
  let body = {};
  try { body = JSON.parse(raw || '{}'); } catch (_) { /* empty */ }
  // local trial only: let every waiting device in
  if (process.env.AUTO_APPROVE) await sql`update erp_devices set status = 'approved' where status = 'pending'`;
  const out = await erpCall(deps, { name: body.name, args: body.args, token: body.token, authHeader: req.headers['x-erp-session'] || '' });
  res.writeHead(200, h);
  res.end(JSON.stringify(out));
}).listen(PORT, () => console.log('erp local server on', PORT));
