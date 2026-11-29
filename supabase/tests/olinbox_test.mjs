// olinbox-1 (29 Nov 2026): Oliareen's Inbox like Costareen's.
//  - every WhatsApp on the Doctor desk's number shows in the Inbox (doctor / team side kept by keepSide)
//  - a Facebook page / Instagram / website chat can be answered by the Doctor desk's booking assistant
//  - a new Facebook login that leaves out a page another business uses is warned about
//  - "Use for Instagram" subscribes the page and makes the app listen to Instagram at the same webhook
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { sql, FIX, owner as owner0, mgr as mgr0, check, done, deps, web, fnDir } from './harness.mjs';

const un = (x) => (x && x.ok && 'result' in x ? x.result : x);
const owner = async (n, a) => un(await owner0(n, a)), mgr = async (n, a) => un(await mgr0(n, a));
const ib = await import(pathToFileURL(path.join(fnDir, 'handlers', 'inbox.js')));
const chm = await import(pathToFileURL(path.join(fnDir, 'handlers', 'inboxch.js')));
const mc = await import(pathToFileURL(path.join(fnDir, 'handlers', 'metaconnect.js')));
const jobs = await import(pathToFileURL(path.join(fnDir, 'jobs.js')));
const asB = async (fn) => { const rows = await jobs.owners(sql, [FIX.B]); return jobs.asBusiness(deps, rows[0], 'test', fn); };
deps.geminiKey = 'k';

const asked = [];
web.on(/generativelanguage\.googleapis\.com/, (url, opts) => {
  asked.push(String(opts && opts.body || ''));
  return { status: 200, body: { candidates: [{ content: { parts: [{ text: 'জি আপু, কোন সমস্যার জন্য ডাক্তার দেখাতে চান?' }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } } };
});
const wa = [];
web.on(/evo\.test/, (url, opts) => { if (/message\/send/.test(url)) wa.push({ url, ...JSON.parse(opts.body) }); return { status: 201, body: { key: { id: 'OUT' + wa.length } } }; });
const graph = [];
web.on(/graph\.facebook\.com/, (url, opts) => { graph.push({ url, body: String((opts && opts.body) || '') }); return { status: 200, body: /subscriptions$/.test(url) ? { success: true } : { success: true, recipient_id: 'X', message_id: 'm.' + graph.length } }; });

await sql`insert into erp_app_flags (key, enabled) values ('clinic', true) on conflict (key) do update set enabled = true`;
await sql`insert into erp_app_flags (key, enabled) values ('inbox', true) on conflict (key) do update set enabled = true`;

// ---- a Facebook page channel; who answers is the sales assistant until the business has a doctor
const FB = (await sql`insert into inbox_channels (business_id, kind, name, external_id, status, ai_on, settings) values (${FIX.B}, 'messenger', 'Demo page', 'PAGEO1', 'live', true, '{"wait_s":0}'::jsonb) returning *`)[0];
await asB(async (ctx) => chm.chSecretSet(ctx, FB, 'TOKEN', 'PT1'));
let r = await owner('erpInboxChannels', []);
check('no doctor yet: only the sales assistant can answer', r && r.agents && r.agents.length === 1 && r.agents[0].key === '', r && r.agents);
r = await owner('erpInboxChannelSave', [{ id: FB.id, settings: { agent: 'clinic' } }]);
check('the booking assistant needs a doctor first', r && r.error && /doctor/i.test(r.error), r);

r = await owner('erpClinicDoctorSave', [{ name: 'Demo Doctor', phone: '01711000071', fee: 0, slotMin: 10, gapMin: 0 }]);
const D = r.id;
check('a doctor is added', D > 0, r);
const W = (await sql`insert into inbox_channels (business_id, kind, name, external_id, status, ai_on, settings) values (${FIX.B}, 'wa_evo', 'Doctor booking', 'instO', 'live', true, '{"purpose":"clinic","number":"8801700000071"}'::jsonb) returning *`)[0];
await asB(async (ctx) => { await chm.chSecretSet(ctx, W, 'URL', 'https://evo.test'); await chm.chSecretSet(ctx, W, 'KEY', 'k1'); });
r = await owner('erpInboxChannels', []);
const cl = r && (r.agents || []).find((a) => a.key === 'clinic');
check('with a doctor: the Doctor booking assistant is offered, with its linked WhatsApp', cl && cl.wa === '+8801700000071' && cl.linked === true, r && r.agents);
r = await mgr('erpInboxChannelSave', [{ id: FB.id, settings: { agent: 'clinic' } }]);
check('a manager cannot change who answers', r && r.error, r);
r = await owner('erpInboxChannelSave', [{ id: W.id, settings: { agent: 'clinic' } }]);
check('a WhatsApp number gets its job under WhatsApp numbers, not here', r && r.error && /WhatsApp numbers/.test(r.error), r);
r = await owner('erpInboxChannelSave', [{ id: FB.id, settings: { agent: 'robot' } }]);
check('an unknown assistant is refused', r && r.error, r);
r = await owner('erpInboxChannelSave', [{ id: FB.id, settings: { agent: 'clinic' } }]);
check('owner gives the Facebook page to the booking assistant', r && r.channels && r.channels.find((c) => c.id === FB.id).settings.agent === 'clinic', r && r.error);

// ---- a Messenger message is answered by the booking assistant (not the sales agent)
asked.length = 0; graph.length = 0;
let res = await asB(async (ctx) => ib.ingest(ctx, (await sql`select * from inbox_channels where id = ${FB.id}`)[0], { type: 'message', from: 'PSID71', name: 'Demo Patient', text: 'ডাক্তার দেখাতে চাই', id: 'mo1' }));
check('the page message waits for an answer', res && res.conversationId && res.dueInMs !== undefined, res);
await asB(async (ctx) => ib.replyDue(ctx, res.conversationId));
check('the booking assistant wrote the answer (its own prompt, not the sales agent\'s)', asked.length >= 1 && /consent|doctor|ডাক্তার/i.test(asked[0]) && /book|বুক/i.test(asked[0]), asked.map((a) => a.slice(0, 200)));
const fbOut = (await sql`select author, text from inbox_messages where conversation_id = ${res.conversationId} and direction = 'out'`);
check('the answer went out on Messenger and shows in the chat', fbOut.length === 1 && fbOut[0].author === 'ai' && graph.some((g) => /me\/messages/.test(g.url)), fbOut);
r = await owner('erpInboxChannelSave', [{ id: FB.id, settings: { agent: '' } }]);
check('back to the sales assistant', r && r.channels && !r.channels.find((c) => c.id === FB.id).settings.agent, r && r.error);

// ---- the Doctor desk's own WhatsApp: the doctor's answer and the bot's reply both show in the Inbox
wa.length = 0;
res = await asB(async (ctx) => ib.ingest(ctx, W, { type: 'message', from: '8801711000071', name: 'Dr', text: 'কেমন আছেন', id: 'do1' }));
check('the doctor is caught by the Doctor desk (not answered as a patient)', res && res.doctor, res);
const dv = (await sql`select v.* from inbox_conversations v join inbox_contacts k on k.id = v.contact_id where v.channel_id = ${W.id} and k.external_id = '8801711000071'`)[0];
const dm = dv ? await sql`select direction, text from inbox_messages where conversation_id = ${dv.id} and direction <> 'note' order by id` : [];
check('her message, then the bot\'s answer, in the Inbox', dm.length === 2 && dm[0].direction === 'in' && dm[0].text === 'কেমন আছেন' && dm[1].direction === 'out' && wa.length === 1, dm);
res = await asB(async (ctx) => ib.ingest(ctx, W, { type: 'message', from: '8801711000071', text: 'কেমন আছেন', id: 'do1' }));
check('the same WhatsApp message twice is kept once', (await sql`select count(*)::int n from inbox_messages where external_id = 'do1'`)[0].n === 1);
r = await owner('erpInbox', [{ pile: 'all' }]);
check('the doctor\'s chat is in the Inbox list', r && r.list && r.list.some((x) => x.id === dv.id), r && r.list && r.list.map((x) => x.name));
check('the Doctor booking number has its own inbox button data', r && r.waNumbers && r.waNumbers.some((x) => x.id === W.id && x.purpose === 'clinic' && x.chats >= 1), r && r.waNumbers);
// a patient on the same number is still the booking assistant's (unchanged)
asked.length = 0;
res = await asB(async (ctx) => ib.ingest(ctx, W, { type: 'message', from: '8801712000071', name: 'Pat', text: 'appointment chai', id: 'po1' }));
check('a patient still waits for the booking assistant\'s answer', res && res.conversationId && res.dueInMs !== undefined && !res.doctor, res);

// ---- the Facebook guard: a new login that leaves out a page another business uses
await sql`insert into inbox_channels (business_id, kind, name, external_id, status, settings) values (${FIX.B2}, 'messenger', 'Other shop page', 'PAGEB2', 'live', '{}'::jsonb)`;
await sql`insert into business_config (business_id, key, value) values (${FIX.B2}, 'meta_name', 'Same Person') on conflict (business_id, key) do update set value = excluded.value`;
let w = await mc.droppedPages(sql, FIX.B, 'Same Person', { pages: [{ id: 'PAGEO1' }] });
check('a page of the other business left out is named in the warning', /Other shop page/.test(w) && /keep every page ticked/.test(w), w);
w = await mc.droppedPages(sql, FIX.B, 'Same Person', { pages: [{ id: 'PAGEO1' }, { id: 'PAGEB2' }] });
check('all pages ticked: no warning', w === '', w);
w = await mc.droppedPages(sql, FIX.B, 'Someone Else', { pages: [] });
check('a different Facebook person: not this login\'s business', w === '', w);

// ---- Use for Instagram: page subscribed + the app listens to Instagram (once)
deps.meta = { appId: 'APPO', appSecret: 'sec', redirect: 'https://fn.test/functions/v1/erp?meta=back', hookVerify: 'vword' };
await asB(async (ctx) => {
  const ext = await import(pathToFileURL(path.join(fnDir, 'lib', 'ext.js')));
  await ext.setSecret(ctx, 'META_USER_TOKEN', 'UT');
  await ext.setSecret(ctx, 'META_PAGE_PAGEO1', 'PT1');
  await ext.setConfig(ctx, 'meta_assets', JSON.stringify({ pages: [{ id: 'PAGEO1', name: 'Demo page', ig: { id: 'IGO1', username: 'demo.ig' } }] }));
  await ext.setConfig(ctx, 'meta_granted', 'pages_messaging,instagram_basic,instagram_manage_messages');
});
r = await owner('erpMetaConnect', [{}]);
check('the login says Instagram messages are allowed', r && r.igAllowed === true, r);
graph.length = 0;
r = await owner('erpMetaUse', [{ ig: 'IGO1' }]);
const sub = graph.find((g) => /\/APPO\/subscriptions$/.test(g.url));
check('Use for Instagram: the page is subscribed and the app listens to "instagram" at the one webhook', r && r.done && r.done.subscribe && r.done.subscribe.ok &&
  graph.some((g) => /PAGEO1\/subscribed_apps/.test(g.url)) && sub && /object=instagram/.test(sub.body) && /meta%3Dhook/.test(sub.body) && /verify_token=vword/.test(sub.body), graph);
graph.length = 0;
await owner('erpMetaUse', [{ ig: 'IGO1' }]);
check('asked once only (never again on each press)', !graph.some((g) => /subscriptions$/.test(g.url)), graph);
r = await owner('erpInboxChannels', []);
check('the Instagram channel is in the Inbox channels', r && r.channels.some((c) => c.kind === 'instagram' && c.externalId === 'IGO1'));
// the other business never touched
check('the other business\'s page is untouched', (await sql`select count(*)::int n from inbox_channels where business_id = ${FIX.B2} and status = 'live'`)[0].n >= 1);

done();
