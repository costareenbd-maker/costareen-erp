// cgroup-1 (owner 10 Nov 2026): one WhatsApp group per customer, made by the manager's number, welcomed by the AI
// salesperson; group messages from our team pause the AI, other groups are ignored. Made-up numbers only.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { sql, FIX, owner, mgr, sales, check, done, deps, web, fnDir } from './harness.mjs';

const ib = await import(pathToFileURL(path.join(fnDir, 'handlers', 'inbox.js')));
const cg = await import(pathToFileURL(path.join(fnDir, 'handlers', 'cgroups.js')));
const chm = await import(pathToFileURL(path.join(fnDir, 'handlers', 'inboxch.js')));
const jobs = await import(pathToFileURL(path.join(fnDir, 'jobs.js')));
const asB = async (fn) => { const rows = await jobs.owners(sql, [FIX.B]); return jobs.asBusiness(deps, rows[0], 'test', fn); };
deps.geminiKey = 'k';

const OWN = { boss1: '8801900000652', ai9: '8801900000659' };
const sent = [], made = [];
let inGroup = true, waDown = '';   // alvi-guard-1: '' = fine, 'close' = logged out, 'dead' = says open but calls fail
const restarts = [];
web.on(/evo\.test/, (url, opts) => {
  const b = opts && opts.body ? JSON.parse(opts.body) : null;
  const bossUrl = /\/boss1(\?|$)/.test(url);
  if (/connectionState/.test(url)) return { status: 200, body: { instance: { state: bossUrl && waDown === 'close' ? 'close' : 'open' } } };
  if (/fetchAllGroups/.test(url)) return bossUrl && waDown ? { status: 500, body: { status: 500, error: 'Internal Server Error', response: { message: 'Connection Closed' } } } : { status: 200, body: [] };
  if (/instance\/restart/.test(url)) { restarts.push(url); return { status: 200, body: {} }; }
  if (/group\/create\/boss1/.test(url) && waDown) return { status: 500, body: { message: 'Connection Closed' } };
  if (/fetchInstances/.test(url)) { const inst = /instanceName=([^&]+)/.exec(url)[1]; return { status: 200, body: [{ name: inst, ownerJid: OWN[inst] + '@s.whatsapp.net' }] }; }
  if (/group\/create\/boss1/.test(url)) { made.push(b); return { status: 201, body: { id: '1203630000000' + made.length + '@g.us', subject: b.subject } }; }
  if (/group\/participants/.test(url)) return { status: 200, body: { participants: (inGroup ? made[made.length - 1].participants : made[made.length - 1].participants.slice(1)).map((p) => ({ id: p + '@s.whatsapp.net' })) } };
  if (/group\/inviteCode/.test(url)) return { status: 200, body: { inviteUrl: 'https://chat.whatsapp.com/ABC123' } };
  if (/message\/send/.test(url)) { sent.push({ inst: /send\w*\/([^/?]+)/.exec(url)[1], ...b }); return { status: 201, body: { key: { id: 'W' + sent.length } } }; }
  return { status: 200, body: {} };
});
web.on(/generativelanguage\.googleapis\.com/, () => ({ status: 200, body: { candidates: [{ content: { parts: [{ text: 'জি ভাই।' }] } }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1 } } }));

const mk = async (name, inst, purpose, ago) => {
  const c = (await sql`insert into inbox_channels (business_id, kind, name, external_id, status, ai_on, settings, created_at) values (${FIX.B}, 'wa_evo', ${name}, ${inst}, 'live', true, ${sql.json({ purpose })}, ${new Date(Date.now() - ago)}) returning *`)[0];
  await asB(async (ctx) => { await chm.chSecretSet(ctx, c, 'URL', 'https://evo.test'); await chm.chSecretSet(ctx, c, 'KEY', 'k'); });
  return c;
};
const BOSS = await mk('WhatsApp', 'boss1', 'collect', 3600e3), AI = await mk('Faujia Alvi', 'ai9', 'chat', 1000);
await owner('erpInboxProfile', [{ save: { name: 'Costareen', agent_name: 'Faujia Alvi (ফাউজিয়া আলভি)', superior_wa: '01900000652', style: 'vai' } }]);

// the list: a WhatsApp chat + invoiced customers; never our own numbers
const k1 = (await sql`insert into inbox_contacts (business_id, channel_id, external_id, name, gender) values (${FIX.B}, ${BOSS.id}, '8801711000001', 'Rahim Uddin', 'm') returning *`)[0];
await sql`insert into inbox_contacts (business_id, channel_id, external_id, name) values (${FIX.B}, ${BOSS.id}, '8801900000652', 'Manager')`;
await sql`insert into invoices (business_id, invoice_no, customer_name, customer_phone, subtotal, grand_total) values (${FIX.B}, 'INV-CG-1', 'Mim Akter', '01712-000002', 100, 100), (${FIX.B}, 'INV-CG-2', 'Old', '01712000003', 100, 100)`;
await sql`update invoices set created_at = now() - interval '400 days' where invoice_no = 'INV-CG-2'`;
let r = await sales('erpCustomerGroups', [{ action: 'get' }]);
check('cgroup-1: sales staff cannot run customer groups', !r.ok);
r = await mgr('erpCustomerGroups', [{ action: 'fill' }]);
const phones = r.result.rows.map((x) => x.phone).sort();
check('cgroup-1: Fill takes the WhatsApp chats and the last 12 months\' invoiced customers, never our own numbers', r.ok && phones.join() === '8801711000001,8801712000002', phones);
r = await owner('erpCustomerGroups', [{ action: 'start' }]);
check('cgroup-1: Start needs the MD\'s WhatsApp first', !r.ok && /MD/.test(r.error || ''));
await owner('erpInboxProfile', [{ save: { team_wa: '01900000070' } }]);

// make one: the manager's number makes it with the customer, the MD and Faujia; Faujia welcomes them
sent.length = 0;
r = await owner('erpCustomerGroups', [{ action: 'make_one' }]);
const g1 = (await sql`select * from customer_groups where phone = '8801711000001'`)[0];
check('cgroup-1: the group is made by the manager\'s number with the customer, the MD and the AI salesperson; the customer\'s name in the subject',
  r.ok && made.length === 1 && made[0].participants.join() === '8801711000001,8801900000070,8801900000659' && made[0].subject === 'Rahim Vai (Costareen)' && g1.status === 'made' && g1.group_jid, [made, g1]);
check('cgroup-2: the MANAGER\'s number greets the group (why it is open), kept as the team\'s message', sent.length === 1 && sent[0].inst === 'boss1' && sent[0].number === g1.group_jid && /ম্যানেজার/.test(sent[0].text) && / ভাই/.test(sent[0].text), sent);
const gc = (await sql`select * from inbox_contacts where channel_id = ${AI.id} and external_id = ${g1.group_jid}`)[0];
check('cgroup-1: the group is a chat in the Inbox on Faujia\'s number', gc && g1.conversation_id && gc.name === 'Rahim Uddin');

// "only my contacts can add me": the invite link goes to their chat from the manager's number
inGroup = false; sent.length = 0;
r = await owner('erpCustomerGroups', [{ action: 'make_one' }]);
const g2 = (await sql`select * from customer_groups where phone = '8801712000002'`)[0];
check('cgroup-1: when the customer could not be added, the invite link goes to them from Alvi\'s number (mgr-quiet-1)', g2.status === 'invited' && sent.some((s) => s.inst === 'ai9' && s.number === '8801712000002' && /chat\.whatsapp\.com\/ABC123/.test(s.text)) && !sent.some((s) => s.inst === 'boss1' && s.number === '8801712000002'), sent);

// group messages
const hook = chm.readHook ? chm.readHook : null;
const evs = chm.readHook('wa_evo', { event: 'messages.upsert', data: { key: { remoteJid: g1.group_jid, participant: '8801711000001@s.whatsapp.net', id: 'G1', fromMe: false }, pushName: 'Rahim', message: { conversation: 'PLA ache?' } } });
check('cgroup-1: a group message is read with the group and the sender', evs.length === 1 && evs[0].group && evs[0].from === g1.group_jid && /8801711000001/.test(evs[0].participant), evs);
let res = await asB((ctx) => ib.ingest(ctx, AI, { ...evs[0] }));
check('cgroup-1: the customer writing in their group gets the AI (an answer is due)', res && res.dueInMs !== undefined, res);
res = await asB((ctx) => ib.ingest(ctx, AI, { type: 'message', from: g1.group_jid, group: true, participant: '8801900000070@s.whatsapp.net', name: 'Hasnat', text: 'ami dekhchi', id: 'G2' }));
const conv = (await sql`select * from inbox_conversations where id = ${g1.conversation_id}`)[0];
check('cgroup-1: our MD writing in the group pauses the AI for 15 minutes (kept as the team\'s message)', res.team && conv.mode === 'human' && conv.human_until && !conv.reply_due_at &&
  (await sql`select 1 from inbox_messages where conversation_id = ${conv.id} and author = 'team' and text = 'ami dekhchi'`).length === 1);
res = await asB((ctx) => ib.ingest(ctx, AI, { type: 'message', from: '120363999@g.us', group: true, participant: '8801555000000', text: 'supplier group', id: 'G3' }));
check('cgroup-1: any other group (a supplier\'s) is ignored - no chat', res.ignored && !(await sql`select 1 from inbox_contacts where external_id = '120363999@g.us'`).length);
res = await asB((ctx) => ib.ingest(ctx, BOSS, { type: 'message', from: g1.group_jid, group: true, participant: '8801711000001', text: 'PLA ache?', id: 'G4' }));
check('cgroup-1: the manager\'s number does not answer in the group (only Faujia\'s)', res.ignored);

// the AI in the group: told it is the customer's group; the order receipt carries the shop's note
const reply = (history) => asB(async (ctx) => ib.agentReply(ctx, { id: null, channel_id: AI.id }, { test: true, channel: AI, contact: { name: 'Rahim Uddin', external_id: g1.group_jid, gender: 'm' }, history }));
const bodies = [];
web.on(/generativelanguage\.googleapis\.com/, (url, opts) => { bodies.push(JSON.parse(opts.body)); return { status: 200, body: { candidates: [{ content: { parts: [{ text: 'জি ভাই।' }] } }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1 } } }; });
await reply([{ direction: 'in', kind: 'text', text: 'PLA ache?' }]);
check('cgroup-1: the AI knows it is the customer\'s own group with our team and follows the team', /OWN WHATSAPP GROUP with our team/.test(bodies[0].systemInstruction.parts[0].text));
check('cgroup-1: the group note text (as the supplier\'s group)', /সম্মানিত গ্রাহক/.test(cg.groupNotice()) && /আলাদা ডেলিভারি চার্জ/.test(cg.groupNotice()));
check('cgroup-1: subject for a woman is "Apu", titles dropped', cg.subjectFor('Mst. Mim Akter', 'f', 'Costareen') === 'Mim Apu (Costareen)');

// the timer: off by default; on: makes one when it is time, stops after three failures
r = await asB((ctx) => cg.cgTick(ctx));
check('cgroup-1: the timer does nothing until Start', r.off);
r = await mgr('erpCustomerGroups', [{ action: 'start' }]);
check('cgroup-1: a manager cannot start it', !r.ok);
r = await owner('erpCustomerGroups', [{ action: 'start' }]);
check('cgroup-1: Start switches it on', r.ok && r.result.on, r);
r = await mgr('erpCustomerGroups', [{ action: 'skip', id: (await sql`select id from customer_groups where status = 'queued' limit 1`)[0]?.id || null }]);
check('cgroup-1: the other business has no groups', !(await sql`select 1 from customer_groups where business_id = ${FIX.B2}`).length);
// ---- cgroup-2: never the owner; only after a purchase; the manager greets, then the invoice
await owner('erpInboxProfile', [{ save: { team_wa: '01900000070, +82 10-0000-1111', cg_welcome: 'আসসালামু আলাইকুম{salute}\nআমি মেহেদী (test).', cg_welcome_buy: 'আসসালামু আলাইকুম{salute}\nধন্যবাদ (test). নিচে ইনভয়েস।' } }]);
r = await owner('erpCustomerGroups', [{ action: 'after_purchase' }]);
check('cgroup-2: "after purchase" mode is set (on, since now)', r.ok && r.result.on && r.result.mode === 'purchase' && r.result.since, r);
const prof = await asB(async (ctx) => ib.profile(ctx, false));
let t2 = await asB(async (ctx) => cg.purchaseTick(ctx, prof, true));
check('cgroup-2: no purchase since - no group (the old list is not worked)', t2.waiting === 'no new invoice', t2);
await sql`insert into invoices (business_id, invoice_no, customer_name, customer_phone, subtotal, grand_total) values (${FIX.B}, 'INV-CG-9', 'Karim Hasan', '01713-000009', 500, 500)`;
made.length = 0; sent.length = 0; inGroup = true;
const later = (ctx, min) => ({ ...ctx, now: new Date(Date.now() + (min || 10) * 60e3) });   // cgpost-1: invoices wait 3 min
t2 = await asB(async (ctx) => cg.purchaseTick(later(ctx), prof, true));
const g9 = (await sql`select * from customer_groups where phone = '8801713000009'`)[0];
check('cgroup-2: a buyer gets a group: the customer, the MD and Alvi - NOT the owner\'s number', t2.made && made.length === 1 && made[0].participants.join() === '8801713000009,8801900000070,8801900000659' && g9.source === 'purchase' && g9.invoice_no === 'INV-CG-9', [t2, made, g9]);
check('cgroup-2: the manager greets with the purchase text', sent.length >= 1 && sent[0].inst === 'boss1' && sent[0].number === g9.group_jid && /ধন্যবাদ \(test\)/.test(sent[0].text), sent);
check('cgroup-2: the greeting is in the group\'s Inbox chat as the team\'s message', g9 && (await sql`select 1 from inbox_messages where conversation_id = ${g9.conversation_id} and author = 'team' and text like '%ধন্যবাদ (test)%'`).length === 1);
check('cgroup-2: no invoice PDF stored here: a note says send it by hand (never a crash)', g9 && (await sql`select 1 from inbox_messages where conversation_id = ${g9.conversation_id} and direction = 'note' and text like '%INV-CG-9%'`).length === 1);
t2 = await asB(async (ctx) => cg.purchaseTick(later(ctx), prof, true));
check('cgroup-2: the same buyer is not grouped twice', t2.waiting === 'no new invoice' && made.length === 1, t2);
// ---- cgpost-1: every invoice once; the window moves past 40; a repeat buyer's invoice goes into their group
await sql`insert into invoices (business_id, invoice_no, customer_name, customer_phone, subtotal, grand_total) values (${FIX.B}, 'INV-CG-10', 'Karim Hasan', '01713-000009', 300, 300)`;
made.length = 0; sent.length = 0;
t2 = await asB(async (ctx) => cg.purchaseTick(later(ctx), prof, true));
check('cgpost-1: a repeat buyer\'s new invoice is worked in their OWN group (no new group); no PDF here -> error, kept for the next tick', made.length === 0 && t2.error && /PDF/.test(t2.error) && t2.invoice === 'INV-CG-10', [t2, made]);
t2 = await asB(async (ctx) => cg.purchaseTick(later(ctx, 200), prof, true));
check('cgpost-1: after 2 hours a failing invoice is left for the team with a note (never blocks the rest)', t2.waiting === 'no new invoice' && (await sql`select 1 from inbox_messages where conversation_id = ${g9.conversation_id} and direction = 'note' and text like '%INV-CG-10 could not be sent%'`).length === 1, t2);
for (let k = 0; k < 41; k++) await sql`insert into invoices (business_id, invoice_no, customer_name, customer_phone, subtotal, grand_total) values (${FIX.B}, ${'INV-TEAM-' + k}, 'Our MD', '01900000070', 1, 1)`;
await sql`insert into invoices (business_id, invoice_no, customer_name, customer_phone, subtotal, grand_total, created_at) values (${FIX.B}, 'INV-CG-11', 'Rahim Uddin', '01713-000011', 400, 400, now() + interval '1 second')`;
made.length = 0;
t2 = await asB(async (ctx) => cg.purchaseTick(later(ctx), prof, true));
const t3 = await asB(async (ctx) => cg.purchaseTick(later(ctx), prof, true));
check('cgpost-1: the 40-invoice window moves on (the old bug: buyer no. 41 was never seen)', t2.waiting === 'no new invoice' && t3.made && made.length === 1 && made[0].participants[0] === '8801713000011', [t2, t3, made]);
await sql`insert into invoices (business_id, invoice_no, customer_name, customer_phone, subtotal, grand_total) values (${FIX.B}, 'INV-CG-77', 'Salma Akter', '01713-000077', 700, 700)`;
made.length = 0;
const hand = await asB(async (ctx) => cg.sendInvoiceToGroup(ctx, prof, 'inv-cg-77'));
check('cgpost-1: by hand (manager/MD): a buyer with no group gets the group made with the invoice', hand.sent && hand.newGroup && made.length === 1 && hand.invoice === 'INV-CG-77', [hand, made]);
const hand2 = await asB(async (ctx) => cg.sendInvoiceToGroup(ctx, prof, 'INV-NOPE-1'));
check('cgpost-1: by hand: an unknown invoice is a plain answer', !hand2.sent && /No invoice/.test(hand2.error || ''), hand2);
t2 = await asB(async (ctx) => cg.purchaseTick(later(ctx), prof, true));
check('cgpost-1: an invoice sent by hand is not sent again by the timer', t2.waiting === 'no new invoice' && made.length === 1, t2);
const bsrc = fs.readFileSync(path.join(fnDir, 'handlers', 'bosschat.js'), 'utf8');
check('cgpost-1: the manager and MD have invoice_to_group and report_bug; the AI is told never to make up reasons', /name: 'invoice_to_group'/.test(bsrc) && /if \(name === 'report_bug'\)/.test(bsrc) && /NEVER make up a reason/.test(bsrc));
// greet the groups made before, once
sent.length = 0;
r = await owner('erpCustomerGroups', [{ action: 'greet_all' }]);
const greeted = sent.filter((x) => x.inst === 'boss1' && /মেহেদী \(test\)/.test(x.text));
check('cgroup-2: greet_all: the manager\'s greeting once in every group made before', r.ok && greeted.length >= 1 && greeted.every((x) => /@g\.us$/.test(x.number)), [r.result && r.result.note, sent]);
sent.length = 0;
r = await owner('erpCustomerGroups', [{ action: 'greet_all' }]);
check('cgroup-2: greet_all again sends nothing new', r.ok && !sent.length, sent);
check('cgroup-2: no salute when the gender is unknown', cg.managerWelcome({ cg_welcome: 'আসসালামু আলাইকুম{salute}' }, null, false) === 'আসসালামু আলাইকুম' && cg.managerWelcome({ cg_welcome: 'হাই{salute}' }, 'f', false) === 'হাই আপু');
// ---- mgr-quiet-1: the manager's number sends nothing automatic - Alvi does; a person may still press Send on it
const sp = await import(pathToFileURL(path.join(fnDir, 'handlers', 'superior.js')));
const kB = (await sql`select * from inbox_contacts where channel_id = ${BOSS.id} and external_id = '8801711000001'`)[0];
const vB = (await sql`insert into inbox_conversations (business_id, channel_id, contact_id) values (${FIX.B}, ${BOSS.id}, ${kB.id}) on conflict (contact_id) do update set channel_id = excluded.channel_id returning *`)[0];
for (const author of ['system', 'ai', 'team']) {
  sent.length = 0;
  const rr = await asB(async (ctx) => ib.deliver(ctx, BOSS, vB, kB, { kind: 'text', text: 'auto ' + author }, { author, userName: 'Timer' }));
  check('mgr-quiet-1: an automatic message (' + author + ') on the manager\'s number goes from Alvi\'s number instead', rr.ok && sent.length === 1 && sent[0].inst === 'ai9' && sent[0].number === '8801711000001' && sent[0].text === 'auto ' + author, [rr, sent]);
}
check('mgr-quiet-1: the manager\'s chat gets a note that Alvi sent it', (await sql`select count(*)::int n from inbox_messages where conversation_id = ${vB.id} and direction = 'note' and text like '%sends nothing automatic%'`)[0].n === 3);
check('mgr-quiet-1: ...and the message is in Alvi\'s chat with that person', (await sql`select 1 from inbox_messages m join inbox_conversations v on v.id = m.conversation_id join inbox_contacts c on c.id = v.contact_id where c.channel_id = ${AI.id} and c.external_id = '8801711000001' and m.text = 'auto system'`).length === 1);
sent.length = 0;
r = await owner('erpInboxSend', [{ id: vB.id, text: 'Mehedi nije likhche' }]);
check('mgr-quiet-1: a person pressing Send on the manager\'s chat still sends from the manager\'s number', r.ok && sent.length === 1 && sent[0].inst === 'boss1' && sent[0].text === 'Mehedi nije likhche', [r.error, sent]);
sent.length = 0;
const hq = await asB(async (ctx) => sp.superiorInbound(ctx, BOSS, { from: '8801900000070', text: 'aj sale koto?' }));
check('mgr-quiet-1: the MD writing to the manager\'s number gets no automatic answer from it', hq === true && !sent.length, sent);

// ---- grev-1: a review card in the customer's group after an invoice is delivered
let pr = await asB(async (ctx) => ib.profile(ctx, false));
let rv = await asB(async (ctx) => cg.reviewGroupTick(ctx, pr, true));
check('grev-1: off until the owner switches it on', rv.off, rv);
await owner('erpInboxProfile', [{ save: { cg_review_on: true } }]);
pr = await asB(async (ctx) => ib.profile(ctx, false));
await sql`insert into invoice_lines (business_id, invoice_id, sku, name, qty, unit_price, line_total) select business_id, id, 'PLA-RED-1', 'PLA Red 1kg', 1, 500, 500 from invoices where invoice_no = 'INV-CG-9'`;
await sql`insert into courier_log (business_id, invoice_no, consignment_id, customer, phone) values (${FIX.B}, 'INV-CG-10', '990001', 'Karim Hasan', '01713000009')`;
rv = await asB(async (ctx) => cg.reviewGroupTick(later(ctx, 30), pr, true));
check('grev-1: nothing on the day of the invoice (not delivered yet)', rv.waiting && !(await sql`select 1 from review_asks where invoice_no is not null`).length, rv);
sent.length = 0;
const day1 = (ctx) => later(ctx, 21 * 60);
rv = await asB(async (ctx) => cg.reviewGroupTick(day1(ctx), pr, true));
const ask9 = (await sql`select * from review_asks where invoice_no = 'INV-CG-9'`)[0];
check('grev-1: a pickup / same-day invoice gets its card the next day, from Alvi\'s number, in the customer\'s group',
  rv.review === 'INV-CG-9' && ask9 && ask9.conversation_id === g9.conversation_id && sent.length === 1 && sent[0].inst === 'ai9' && sent[0].number === g9.group_jid, [rv, sent]);
check('grev-1: the card says thanks, one tap on the stars (the review page link), or reply 1-5',
  /ধন্যবাদ/.test(sent[0].text) && /INV-CG-9/.test(sent[0].text) && new RegExp('review\\.html\\?r=' + ask9.token).test(sent[0].text) && /১ থেকে ৫/.test(sent[0].text), sent[0]);
check('grev-1: what was bought is on the review page', (ask9.items || []).some((x) => x.sku === 'PLA-RED-1'), ask9.items);
check('grev-1: the card is in the group\'s Inbox chat', (await sql`select 1 from inbox_messages where conversation_id = ${g9.conversation_id} and author = 'ai' and text like '%review.html%'`).length === 1);
sent.length = 0;
rv = await asB(async (ctx) => cg.reviewGroupTick(day1(ctx), pr, true));
check('grev-1: a booked courier parcel waits for the courier\'s "delivered" (no card while unknown); the next invoice goes on',
  /^INV-CG-(11|77)$/.test(rv.review || '') && !(await sql`select 1 from review_asks where invoice_no = 'INV-CG-10'`).length, rv);
res = await asB((ctx) => ib.ingest(day1(ctx), AI, { type: 'message', from: g9.group_jid, group: true, participant: '8801713000009@s.whatsapp.net', name: 'Karim', text: '5', id: 'GRV1' }));
// (the fake server reuses group ids, so the newest ask in that chat is the one rated)
const shop5 = (await sql`select r.rating from chat_reviews r join review_asks a on a.id = r.ask_id where a.conversation_id = ${g9.conversation_id} and r.kind = 'shop'`)[0];
check('grev-1: the customer writing "5" in the group rates the shop and gets a thanks', res && shop5 && shop5.rating === 5 && sent.some((s) => s.number === g9.group_jid && /অনেক ধন্যবাদ|dhonnobad/.test(s.text)), [res, shop5, sent.slice(-1)]);
for (let k = 0; k < 3; k++) await asB(async (ctx) => cg.reviewGroupTick(day1(ctx), pr, true));
check('grev-1: one card per invoice, never twice', (await sql`select invoice_no, count(*)::int n from review_asks where invoice_no is not null group by 1 having count(*) > 1`).length === 0);
check('grev-1: an invoice of our own team never gets a card', !(await sql`select 1 from review_asks where invoice_no like 'INV-TEAM-%'`).length);
check('grev-1: the other business is untouched', !(await sql`select 1 from review_asks where business_id = ${FIX.B2}`).length);

// alvi-guard-1 (26 Dec 2026): the manager's number was logged out for 25 days; making stopped for good, one stopped buyer
// blocked every invoice and review after it, and nobody was told.
const pg = await asB(async (ctx) => ib.profile(ctx, false));
let st = await asB(async (ctx) => cg.waState(ctx, BOSS));
check('alvi-guard-1: a connected number is ok', st.ok, st);
waDown = 'dead';
st = await asB(async (ctx) => cg.waState(ctx, BOSS));
check('alvi-guard-1: "open" but every call fails ("Connection Closed") is seen as dead', !st.ok && st.state === 'dead' && /Connection Closed/.test(st.why), st);
waDown = 'close';
st = await asB(async (ctx) => cg.waState(ctx, BOSS));
check('alvi-guard-1: a logged-out number says scan the QR again', !st.ok && st.state === 'close' && /QR/.test(st.why), st);
// three failed makes in a row, the number still down: a new buyer waits, a buyer with a group still gets the invoice
await sql`insert into customer_groups (business_id, phone, name, source, status, queued_at) values
  (${FIX.B}, '8801714000101', 'F1', 'purchase', 'failed', now() + interval '1 hour'), (${FIX.B}, '8801714000102', 'F2', 'purchase', 'failed', now() + interval '1 hour'),
  (${FIX.B}, '8801714000103', 'F3', 'purchase', 'failed', now() + interval '1 hour')`;
await sql`insert into invoices (business_id, invoice_no, customer_name, customer_phone, subtotal, grand_total, created_at) values
  (${FIX.B}, 'INV-AG-NEW', 'New Buyer', '01714000200', 100, 100, now() + interval '1 minute'), (${FIX.B}, 'INV-AG-OLD', 'Karim', '01713000009', 100, 100, now() + interval '2 minutes')`;
made.length = 0;
let ag = await asB(async (ctx) => cg.purchaseTick(later(ctx), pg, true));
check('alvi-guard-1: while making is stopped the new buyer waits and the next invoice (buyer with a group) is still worked', made.length === 0 && ag.invoice === 'INV-AG-OLD', [ag, made]);
let sentInv = JSON.parse((await sql`select value from business_config where business_id = ${FIX.B} and key = 'cg_inv_sent'`)[0].value).done;
check('alvi-guard-1: the waiting buyer\'s invoice is not marked done (it goes when the number is back)', !sentInv.includes('INV-AG-NEW'), sentInv.slice(-5));
const hz = await asB(async (ctx) => cg.groupHealth(later(ctx, 180), pg));
check('alvi-guard-1: the health check names the logged-out manager number and the invoice still not in a group', !hz.ok && hz.problems.some((x) => x.key === 'wa_manager' && /QR/.test(x.text)) && hz.lateInvoices.includes('INV-AG-NEW'), hz.problems);
sent.length = 0;
let ht = await asB(async (ctx) => cg.healthTick(later(ctx, 180), pg, true));
check('alvi-guard-1: the alert goes on WhatsApp from Alvi\'s number to the manager and the MD', ht.told >= 1 && sent.length >= 1 && sent.every((s) => s.inst === 'ai9') && /Alvi সতর্কতা/.test(sent[0].text) && /INV-AG-NEW/.test(sent[0].text), [ht, sent]);
sent.length = 0;
ht = await asB(async (ctx) => cg.healthTick(later(ctx, 240), pg, true));
check('alvi-guard-1: not again within 6 hours', !sent.length && ht.waiting !== 'night', [ht, sent]);
waDown = 'dead';
await sql`update business_config set value = ${JSON.stringify({ told: {} })} where business_id = ${FIX.B} and key = 'cg_health'`;
restarts.length = 0;
await asB(async (ctx) => cg.healthTick(later(ctx, 300), pg, true));
check('alvi-guard-1: a dead socket gets a restart by itself', restarts.length === 1 && /restart\/boss1/.test(restarts[0]), restarts);
waDown = '';
made.length = 0;
ag = await asB(async (ctx) => cg.purchaseTick(later(ctx, 300), pg, true));
check('alvi-guard-1: once the number is back, making resumes by itself and the waiting buyer gets the group', ag.made && made.length === 1 && made[0].participants[0] === '8801714000200', [ag, made]);
sent.length = 0;
await sql`update business_config set value = ${JSON.stringify({ told: { wa_manager: new Date().toISOString() } })} where business_id = ${FIX.B} and key = 'cg_health'`;
ht = await asB(async (ctx) => cg.healthTick(later(ctx, 400), pg, true));
check('alvi-guard-1: when it is fixed the team is told so', sent.some((s) => /ঠিক হয়েছে/.test(s.text) && /ম্যানেজারের নম্বর/.test(s.text)), sent);
check('alvi-guard-1: erpCustomerGroups health is for managers (sales refused)', !(await sales('erpCustomerGroups', [{ action: 'health' }])).ok);
done();
