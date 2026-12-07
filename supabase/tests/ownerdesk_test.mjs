// owner-1 (owner 7 Dec 2026): Alvi as the owner's personal agent - address book, messages for him (one at once, many after
// his yes), daily follow-ups until done, answers back to him, voice notes heard. Made-up numbers only.
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { sql, FIX, owner, check, done, deps, web, fnDir } from './harness.mjs';

const od = await import(pathToFileURL(path.join(fnDir, 'handlers', 'ownerdesk.js')));
const ib = await import(pathToFileURL(path.join(fnDir, 'handlers', 'inbox.js')));
const sup = await import(pathToFileURL(path.join(fnDir, 'handlers', 'superior.js')));
const chm = await import(pathToFileURL(path.join(fnDir, 'handlers', 'inboxch.js')));
const jobs = await import(pathToFileURL(path.join(fnDir, 'jobs.js')));
const at = (iso) => async (fn) => { const rows = await jobs.owners(sql, [FIX.B]); return jobs.asBusiness(deps, rows[0], 'test', async (ctx) => { ctx.now = new Date(iso); return fn(ctx); }); };
const day1 = at('2026-12-07T05:30:00Z');   // 11:30 Dhaka
const night = at('2026-12-07T18:00:00Z');  // 00:00 Dhaka (next day)

const calls = [];
web.on(/evo\.test/, (url, opts) => {
  const b = opts && opts.body ? JSON.parse(opts.body) : null;
  if (/fetchInstances/.test(url)) return { status: 200, body: [] };
  calls.push({ url, ...(b || {}) });
  return { status: 201, body: { key: { id: 'W' + calls.length } } };
});
let heard = 0;
web.on(/gw\.test\/v1\/audio\/transcriptions/, (url, opts) => { heard++; const b = JSON.parse(opts.body); return { status: 200, body: { text: b.audio ? 'এমডি সাহেবকে জিজ্ঞেস করো প্ল্যান হয়েছে কিনা' : '' } }; });
web.on(/gw\.test\/v1\/chat\/completions/, () => ({ status: 200, body: { choices: [{ message: { role: 'assistant', content: 'ধন্যবাদ স্যার, রহমান স্যারকে জানিয়ে দিচ্ছি।' } }] } }));
await sql`insert into erp_provider_secrets (key, value_enc) values ('CUSTOM_AI_KEY', 'v0.gwsecret'), ('CUSTOM_AI_BASE', 'v0.https://gw.test/v1') on conflict (key) do update set value_enc = excluded.value_enc`;

const AI = (await sql`insert into inbox_channels (business_id, kind, name, external_id, status, ai_on, settings) values (${FIX.B}, 'wa_evo', 'Faujia Alvi', 'ai9', 'live', true, ${sql.json({ purpose: 'chat' })}) returning *`)[0];
await day1(async (ctx) => { await chm.chSecretSet(ctx, AI, 'URL', 'https://evo.test'); await chm.chSecretSet(ctx, AI, 'KEY', 'k'); });
// team_wa = the MD first, then the owner
await owner('erpInboxProfile', [{ save: { name: 'Costareen', agent_name: 'Faujia Alvi', superior_wa: '01900000652', team_wa: '01900000070, +821000000061', team_name: 'Hasnat', style: 'vai' } }]);
const prof = await day1(async (ctx) => ib.profile(ctx, false));
const OWNER = '821000000061', MD = '8801900000070', MGR = '8801900000652';
check('owner-1: the owner = team_wa after the MD', JSON.stringify(od.ownerPhones(prof)) === JSON.stringify([OWNER]), od.ownerPhones(prof));

const tool = (when, name, a) => when(async (ctx) => od.runOwnerTool(ctx, prof, name, a, async (x) => ({ prepared: true, ...x })));
let r = await tool(day1, 'people', {});
check('owner-1: the book starts with the MD and the manager', r.book.length === 2 && r.book[0].role === 'MD' && r.book[0].phone === MD && r.book[1].phone === MGR, r);
r = await tool(day1, 'people', { action: 'add', name: 'Karim', phone: '01700-000033', role: 'partner', call: 'ভাই' });
check('owner-1: add a person (phone normalised)', r.saved && r.book.some((x) => x.name === 'Karim' && x.phone === '8801700000033'), r);
r = await tool(day1, 'people', { action: 'add', name: 'Nobody' });
check('owner-1: add needs a number', /number/.test(r.error || ''), r);
r = await tool(day1, 'people', { action: 'add', name: 'Hasnat', phone: '01900000070', call: 'স্যার' });
check('owner-1: naming the MD keeps him the MD (one entry, his name)', r.book.length === 3 && r.book[0].name === 'Hasnat' && r.book[0].role === 'MD', r);
r = await tool(day1, 'people', { action: 'list' });
check('owner-1: "Hasnat" and "MD" both find him', r.book.filter((x) => x.phone === MD).length === 1);

// one message -> sent at once from Alvi's number
calls.length = 0;
r = await tool(day1, 'send_message', { to: ['MD'], text: 'রহমান স্যার জানাতে বলেছেন: কাল সকাল ১০টায় মিটিং।' });
check('owner-1: a message to one person goes at once, from Alvi', r.sent && r.to === 'Hasnat' && calls.length === 1 && /\/ai9(\?|$)/.test(calls[0].url) && calls[0].number === MD && /মিটিং/.test(calls[0].text), [r, calls]);
r = await tool(day1, 'send_message', { to: ['Jamal'], text: 'x' });
check('owner-1: an unknown name is a plain question naming the book', /Jamal/.test(r.error || '') && /Hasnat/.test(r.error), r);
// several -> prepared (his yes), never to himself
calls.length = 0;
r = await tool(day1, 'send_message', { to: ['everyone'], text: 'সবাইকে জানানো হচ্ছে: শুক্রবার অফিস বন্ধ।' });
check('owner-1: a message to many is only prepared (yes first), nothing sent yet', r.prepared && r.tool === 'owner_send' && r.args.to.length === 3 && calls.length === 0, [r, calls]);
r = await day1(async (ctx) => od.doOwnerChange(ctx, prof, { tool: 'owner_send', args: r.args }));
check('owner-1: after the yes everyone gets it', r.sent === 3 && calls.length === 3 && calls.every((c) => /অফিস বন্ধ/.test(c.text)) && !calls.some((c) => c.number === OWNER), [r, calls]);

// follow-up: first ask now, then daily, answers to the owner
calls.length = 0;
r = await tool(day1, 'followup_add', { to: 'MD', about: 'নতুন পার্টনারের টাকায় বিনিয়োগ পরিকল্পনা', ask: 'আসসালামু আলাইকুম স্যার, রহমান স্যার জানতে চেয়েছেন নতুন পার্টনারের টাকায় প্রিন্টার কেনা/বিনিয়োগের পরিকল্পনা কি তৈরি হয়েছে?' });
check('owner-1: follow-up F1 made, first ask sent now (11:30 Dhaka)', r.id === 'F1' && r.firstAsk === 'sent now' && calls.length === 1 && calls[0].number === MD && /পরিকল্পনা/.test(calls[0].text), [r, calls]);
r = await tool(day1, 'followup_add', { to: 'MD', about: 'নতুন পার্টনারের টাকায় বিনিয়োগ পরিকল্পনা', ask: 'x' });
check('owner-1: the same follow-up twice is refused', /already/.test(r.error || ''), r);
calls.length = 0;
r = await day1(async (ctx) => od.ownerTick(ctx, prof));
check('owner-1: no second ask the same day', r.asked === 0 && calls.length === 0, [r, calls]);
const day2 = at('2026-12-08T05:05:00Z');   // 11:05 Dhaka next day
r = await day2(async (ctx) => od.ownerTick(ctx, prof));
check('owner-1: next day at the hour -> asked again (a softer reminder)', r.asked === 1 && calls.length === 1 && calls[0].number === MD && /(আবিদুর রহমান|রহমান নাজির) স্যার/.test(calls[0].text), [r, calls]);
calls.length = 0;
r = await at('2026-12-09T03:00:00Z')(async (ctx) => od.ownerTick(ctx, prof));   // 09:00 Dhaka, before the 11:00 hour
check('owner-1: before the hour -> quiet', r.asked === 0 && calls.length === 0, r);
r = await night(async (ctx) => od.ownerTick(ctx, prof));
check('owner-1: at night -> quiet', !r.asked && calls.length === 0, r);

// the MD's answer (in his chat with Alvi, bosschat calls recordAnswer): not done -> the owner told, keeps running
calls.length = 0;
r = await day2(async (ctx) => od.recordAnswer(ctx, prof, MD, { id: 'F1', done: false, answer: 'এই সপ্তাহে করে দেব' }));
check('owner-1: an answer goes to the owner at once', r.recorded && !r.done && r.ownerTold && calls.some((c) => c.number === OWNER && /এই সপ্তাহে করে দেব/.test(c.text) && /আবার জিজ্ঞেস/.test(c.text)), [r, calls]);
r = await day2(async (ctx) => od.recordAnswer(ctx, prof, MGR, { id: 'F1', done: true, answer: 'x' }));
check('owner-1: another person cannot close someone else\'s follow-up', /No such open/.test(r.error || ''), r);
calls.length = 0;
r = await at('2026-12-09T05:30:00Z')(async (ctx) => od.recordAnswer(ctx, prof, MD, { id: 'f1', done: true, answer: 'প্ল্যান করা হয়ে গেছে' }));
const t1 = JSON.parse((await sql`select value from business_config where business_id = ${FIX.B} and key = 'owner_tasks'`)[0].value)[0];
check('owner-1: "done" closes it and the owner hears it', r.done && t1.status === 'done' && calls.some((c) => c.number === OWNER && /বন্ধ করলাম/.test(c.text)), [r, t1]);
calls.length = 0;
r = await at('2026-12-10T05:30:00Z')(async (ctx) => od.ownerTick(ctx, prof));
check('owner-1: a closed follow-up is never asked again', !r.asked && calls.length === 0, r);

// a person outside the team with an open follow-up answers on Alvi's number (superiorInbound)
await tool(day1, 'followup_add', { to: 'Karim', about: 'চুক্তির কাগজ', ask: 'করিম ভাই, রহমান স্যার জানতে চেয়েছেন চুক্তির কাগজ কি সই হয়েছে?' });
calls.length = 0;
let handled = await day1(async (ctx) => sup.superiorInbound(ctx, AI, { from: '8801700000033@s.whatsapp.net', text: 'জি কাল সই করব' }));
const t2 = JSON.parse((await sql`select value from business_config where business_id = ${FIX.B} and key = 'owner_tasks'`)[0].value).find((x) => x.id === 'F2');
check('owner-1: their reply is handled (not a customer chat), kept, the owner told, they get a short reply', handled === true && t2.replies.length === 1 && /কাল সই/.test(t2.replies[0].text) &&
  calls.some((c) => c.number === OWNER && /করিম|Karim/.test(c.text)) && calls.some((c) => c.number === '8801700000033'), [t2, calls]);
handled = await day1(async (ctx) => sup.superiorInbound(ctx, AI, { from: '8801700000099@s.whatsapp.net', text: 'price koto?' }));
check('owner-1: a customer without a follow-up still goes to the sales AI', handled === false);

// voice notes
const vn = await day1(async (ctx) => od.hearVoice(ctx, AI, { kind: 'audio', base64: Buffer.from('OggS fake').toString('base64'), mime: 'audio/ogg' }));
check('owner-1: a voice note is heard through the gateway (local Whisper)', heard === 1 && /এমডি/.test(vn), vn);
check('owner-1: not a voice note -> nothing', (await day1(async (ctx) => od.hearVoice(ctx, AI, { kind: 'image', base64: 'eA==' }))) === '');

// the wiring
const bsrc = fs.readFileSync(path.join(fnDir, 'handlers', 'bosschat.js'), 'utf8');
check('owner-1: bosschat gives the OWNER the agent tools, the asked person followup_answer, and runs owner_send after the yes',
  /isOwner \? OWNER_TOOLS : \[\]/.test(bsrc) && /fups\.length \? \[ANSWER_TOOL\]/.test(bsrc) && /doOwnerChange\(ctx, p, c\)/.test(bsrc) && /PERSONAL AI AGENT of the owner, Md\. Abidur Rahman/.test(bsrc));
const ssrc = fs.readFileSync(path.join(fnDir, 'handlers', 'superior.js'), 'utf8');
check('owner-1: superiorInbound hears the team\'s voice notes', /OD\.hearVoice\(ctx, ch, ev\.media\)/.test(ssrc));
const msrc = fs.readFileSync(path.join(fnDir, 'handlers', 'mgrdesk.js'), 'utf8');
check('owner-1: the inbox timer runs the daily follow-ups (even without a manager number)', /ownerTick\(ctx, p\)/.test(msrc) && msrc.indexOf('ownerTick') < msrc.indexOf("return { off: true"));
check('owner-1: never just "রহমান স্যার" in Alvi\'s own words', !/রহমান স্যার/.test(fs.readFileSync(path.join(fnDir, 'handlers', 'ownerdesk.js'), 'utf8').replace(/আবিদুর রহমান স্যার/g, '')));
done();

