// owner-1 (owner 7 Dec 2026): "Alvi is now my own personal AI agent. She works for my main team wherever she is, not only
// for Costareen. She reminds people for me, passes my messages to everyone, checks that things are done and keeps me
// updated. I talk to her on WhatsApp by voice or text and she does it - I do not have to tell Claude."
//
//   people        the owner's address book for Alvi (name, phone, how to address them); the MD and the manager are in it
//                 by themselves (Agent Desk numbers)
//   send_message  a message from the owner to one person (sent at once) or to several (prepared -> his yes -> sent)
//   followup_*    "ask X every day until it is done": the first ask goes now (09-21 Dhaka), then once a day at the
//                 chosen hour until the person says it is done; every answer goes to the owner at once
//   ownerTick     the daily asks (inside the inbox timer, every minute)
//   hearVoice     a voice note from the owner / the team / a person with an open follow-up -> text (the AI gateway's
//                 local Whisper, /v1/audio/transcriptions)
//
// Everything is sent from Alvi's own WhatsApp number (the chat channel). Nothing here touches customers or money.

import { getConfig, setConfig } from '../lib/ext.js';
import { formatDate } from '../lib/time.js';
import { sendOut, mediaBytes } from './inboxch.js';
import { bossPhones } from './superior.js';

const str = (v) => String(v == null ? '' : v).trim();
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const TASKS = 'owner_tasks', PEOPLE = 'owner_people';
const MAX_ASKS = 30;

/** team_wa = the MD first, then the owner (cgroup-2); the owner's numbers are every one after the first. */
export function ownerPhones(p) { return bossPhones(p.team_wa).slice(1); }
const one = (v) => bossPhones(v)[0] || '';

async function readList(ctx, key) {
  try { const a = JSON.parse(str(await getConfig(ctx, key, '')) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; }
}
const writeList = (ctx, key, list) => setConfig(ctx, key, JSON.stringify(list));

/** The address book: the MD + the manager from Agent Desk, then the people the owner added. */
export async function people(ctx, p) {
  const out = [];
  const md = bossPhones(p.team_wa)[0], mg = bossPhones(p.superior_wa)[0];
  if (md) out.push({ name: str(p.team_name) || 'MD', phone: md, role: 'MD', call: 'স্যার', fixed: true });
  if (mg) out.push({ name: str(p.superior_name) || 'Manager', phone: mg, role: 'Manager', call: 'ভাই', fixed: true });
  for (const x of await readList(ctx, PEOPLE)) {
    if (!x || !x.phone) continue;
    const f = out.find((y) => y.phone === x.phone);
    if (f) { f.name = str(x.name) || f.name; if (str(x.call)) f.call = x.call; }   // the owner named the MD / manager
    else out.push(x);
  }
  return out;
}
/** "MD", "Hasnat", "01681...", "manager" -> one person (or an error naming the book). */
async function findPerson(ctx, p, who) {
  const list = await people(ctx, p), w = str(who).toLowerCase();
  const ph = one(who);
  if (ph) return list.find((x) => x.phone === ph) || { name: str(who), phone: ph, role: '', call: 'ভাই' };
  const hit = list.find((x) => str(x.name).toLowerCase() === w || str(x.role).toLowerCase() === w) ||
    list.find((x) => w && (str(x.name).toLowerCase().includes(w) || w.includes(str(x.name).toLowerCase()) || (str(x.role) && w.includes(str(x.role).toLowerCase()))));
  return hit || null;
}
const bookLine = (list) => list.map((x) => x.name + (x.role ? ' (' + x.role + ')' : '')).join(', ') || 'nobody yet';

async function alviCh(ctx, p) { return (await (await import('./mgrdesk.js')).channels(ctx, p)).ai; }
async function sendTo(ctx, p, phone, text) {
  const ch = await alviCh(ctx, p);
  if (!ch) return { ok: false, error: 'Alvi has no live WhatsApp number' };
  try { const r = await sendOut(ctx, ch, { external_id: phone }, { kind: 'text', text }); return { ok: !!r.ok, error: r.ok ? '' : str(r.error).slice(0, 120) }; } catch (e) { return { ok: false, error: str(e && e.message).slice(0, 120) }; }
}
/** A line to the owner (every owner number). */
export async function tellOwner(ctx, p, text) {
  let n = 0;
  for (const ph of ownerPhones(p)) if ((await sendTo(ctx, p, ph, text)).ok) n++;
  return n;
}

export const OWNER_TOOLS = [
  { name: 'people', description: 'The owner\'s address book for you: action list (default) | add (name, phone, role = what they are to him e.g. "partner", "accountant", call = how to address them: স্যার / ভাই / আপু) | remove (name). The MD and the manager are always in it.', parameters: { type: 'OBJECT', properties: { action: { type: 'STRING' }, name: { type: 'STRING' }, phone: { type: 'STRING' }, role: { type: 'STRING' }, call: { type: 'STRING' } } } },
  { name: 'send_message', description: 'Send a message from the owner to people on WhatsApp from your number. to = names / roles / phones (e.g. ["MD"], ["everyone"] = everybody in the book). text = the finished message in polite Bangla, written by you from his words, saying it is from him (e.g. "আবিদুর রহমান স্যার জানাতে বলেছেন: ..."). One person: sent at once. Several: prepared - tell him who gets what and ask "পাঠাব?"; sent after his yes (confirm).', parameters: { type: 'OBJECT', properties: { to: { type: 'ARRAY', items: { type: 'STRING' } }, text: { type: 'STRING' } }, required: ['to', 'text'] } },
  { name: 'followup_add', description: 'Ask a person about something for the owner and keep asking once a day until they say it is done. to = name / role / phone; about = the matter in a few words (e.g. "new partner\'s investment plan"); ask = the first message, polite Bangla, written by you, saying the owner wants to know; hour = Dhaka hour for the daily ask (default 11). The first ask goes now (between 9 and 21 Dhaka time), else at that hour.', parameters: { type: 'OBJECT', properties: { to: { type: 'STRING' }, about: { type: 'STRING' }, ask: { type: 'STRING' }, hour: { type: 'NUMBER' } }, required: ['to', 'about', 'ask'] } },
  { name: 'followup_list', description: 'The owner\'s follow-ups: who, about what, open or done, how many times asked, their latest answer.', parameters: { type: 'OBJECT', properties: { all: { type: 'BOOLEAN' } } } },
  { name: 'followup_stop', description: 'Stop one follow-up (id like F1) - the owner says it is no longer needed or it is done.', parameters: { type: 'OBJECT', properties: { id: { type: 'STRING' } }, required: ['id'] } },
];
export const OWNER_NAMES = OWNER_TOOLS.map((t) => t.name);
export const ANSWER_TOOL = { name: 'followup_answer', description: 'Their message answers one of the owner\'s follow-ups (listed in the instructions): record it. id = like F1; done = true only when they clearly say it is done / finished; answer = what they said, short, in their words. The owner is told at once.', parameters: { type: 'OBJECT', properties: { id: { type: 'STRING' }, done: { type: 'BOOLEAN' }, answer: { type: 'STRING' } }, required: ['id', 'answer'] } };

const dhakaHour = (ctx) => Number(formatDate(ctx.now, 'H'));
const today = (ctx) => formatDate(ctx.now, 'yyyy-MM-dd');

/** The owner's tools (bosschat.js calls this when the message is from the owner). propose = bosschat's yes-then-do. */
export async function runOwnerTool(ctx, p, name, a, propose) {
  if (name === 'people') {
    const act = str(a.action || 'list').toLowerCase();
    if (act === 'add') {
      const ph = one(a.phone);
      if (!str(a.name) || !ph) return { error: 'Need a name and a WhatsApp number.' };
      const list = (await readList(ctx, PEOPLE)).filter((x) => x.phone !== ph && str(x.name).toLowerCase() !== str(a.name).toLowerCase());
      list.push({ name: str(a.name).slice(0, 60), phone: ph, role: str(a.role).slice(0, 40), call: str(a.call) || 'ভাই' });
      await writeList(ctx, PEOPLE, list.slice(-200));
      return { saved: true, book: (await people(ctx, p)).map((x) => ({ name: x.name, role: x.role, phone: x.phone })) };
    }
    if (act === 'remove') {
      const list = await readList(ctx, PEOPLE), w = str(a.name).toLowerCase();
      const keep = list.filter((x) => str(x.name).toLowerCase() !== w);
      if (keep.length === list.length) return { error: 'Not in the book (the MD and the manager come from Agent Desk and stay).' };
      await writeList(ctx, PEOPLE, keep);
      return { removed: true };
    }
    return { book: (await people(ctx, p)).map((x) => ({ name: x.name, role: x.role, phone: x.phone, call: x.call })) };
  }
  if (name === 'send_message') {
    const text = str(a.text).slice(0, 2000);
    if (!text) return { error: 'What should be sent?' };
    const want = (Array.isArray(a.to) ? a.to : [a.to]).map(str).filter(Boolean);
    const book = await people(ctx, p);
    let to = [];
    for (const w of want) {
      if (/^(everyone|all|সবাই|sobai|team)$/i.test(w)) { to = to.concat(book); continue; }
      const x = await findPerson(ctx, p, w);
      if (!x) return { error: 'Who is "' + w + '"? In the book: ' + bookLine(book) + '. Ask him for the number, then add them with people.' };
      to.push(x);
    }
    to = to.filter((x, i) => to.findIndex((y) => y.phone === x.phone) === i && !ownerPhones(p).includes(x.phone));
    if (!to.length) return { error: 'Nobody to send to.' };
    if (to.length === 1) {
      const r = await sendTo(ctx, p, to[0].phone, text);
      return r.ok ? { sent: true, to: to[0].name } : { error: 'Not sent: ' + (r.error || 'WhatsApp did not take it') };
    }
    return propose({ tool: 'owner_send', args: { to: to.map((x) => ({ name: x.name, phone: x.phone })), text }, summary: 'send to ' + to.map((x) => x.name).join(', ') + ': "' + text.slice(0, 160) + (text.length > 160 ? '…' : '') + '"' });
  }
  if (name === 'followup_add') {
    const x = await findPerson(ctx, p, a.to);
    if (!x) return { error: 'Who is "' + str(a.to) + '"? In the book: ' + bookLine(await people(ctx, p)) + '.' };
    const ask = str(a.ask).slice(0, 1500), about = str(a.about).slice(0, 200);
    if (!ask || !about) return { error: 'Need what to ask about and the first message.' };
    const list = await readList(ctx, TASKS);
    if (list.some((t) => t.status === 'open' && t.phone === x.phone && str(t.about).toLowerCase() === about.toLowerCase())) return { error: 'This follow-up is already running.' };
    const n = list.reduce((m, t) => Math.max(m, num(str(t.id).slice(1))), 0) + 1;
    const hour = Math.min(21, Math.max(9, Math.round(num(a.hour) || 11)));
    const t = { id: 'F' + n, phone: x.phone, name: x.name, call: x.call || 'ভাই', about, ask, hour, status: 'open', created: ctx.now.toISOString(), asks: 0, lastAsk: '', replies: [] };
    let sent = false;
    const h = dhakaHour(ctx);
    if (h >= 9 && h <= 21) {
      const r = await sendTo(ctx, p, x.phone, ask);
      if (r.ok) { sent = true; t.asks = 1; t.lastAsk = ctx.now.toISOString(); }
    }
    list.push(t);
    await writeList(ctx, TASKS, list.slice(-100));
    return { id: t.id, to: x.name, firstAsk: sent ? 'sent now' : 'goes at ' + hour + ':00 Dhaka time', daily: 'asked again every day at ' + hour + ':00 Dhaka until they say it is done; each answer comes to the owner' };
  }
  if (name === 'followup_list') {
    const list = await readList(ctx, TASKS);
    return { followups: list.filter((t) => a.all || t.status === 'open').slice(-20).map((t) => ({ id: t.id, to: t.name, about: t.about, status: t.status, asked: t.asks,
      lastAnswer: t.replies.length ? t.replies[t.replies.length - 1].text : 'none yet' })) };
  }
  if (name === 'followup_stop') {
    const list = await readList(ctx, TASKS);
    const t = list.find((x) => x.id.toUpperCase() === str(a.id).toUpperCase().replace(/^#/, ''));
    if (!t) return { error: 'No such follow-up.' };
    t.status = 'stopped'; t.closed = ctx.now.toISOString();
    await writeList(ctx, TASKS, list);
    return { stopped: t.id, about: t.about };
  }
  return { error: 'Not available.' };
}

/** After the owner's yes (bosschat confirm). */
export async function doOwnerChange(ctx, p, c) {
  if (c.tool !== 'owner_send') return null;
  const a = c.args || {};
  const out = { sent: 0, failed: [] };
  for (const x of a.to || []) { const r = await sendTo(ctx, p, x.phone, str(a.text)); if (r.ok) out.sent++; else out.failed.push(x.name); }
  return out;
}

/** The follow-ups waiting on this phone (for the person's own chat with Alvi). */
export async function openFor(ctx, phone) { return (await readList(ctx, TASKS)).filter((t) => t.status === 'open' && t.phone === phone); }

/** Their answer to a follow-up: kept, the owner told at once, closed when done. */
export async function recordAnswer(ctx, p, phone, a) {
  const list = await readList(ctx, TASKS);
  const t = list.find((x) => x.status === 'open' && x.phone === phone && x.id.toUpperCase() === str(a.id).toUpperCase().replace(/^#/, ''));
  if (!t) return { error: 'No such open follow-up for this person.' };
  const answer = str(a.answer).slice(0, 600);
  t.replies.push({ at: ctx.now.toISOString(), text: answer, done: !!a.done });
  t.replies = t.replies.slice(-10);
  if (a.done) { t.status = 'done'; t.closed = ctx.now.toISOString(); }
  await writeList(ctx, TASKS, list);
  const told = await tellOwner(ctx, p, '📩 ' + t.name + ' উত্তর দিয়েছেন (' + t.about + '):\n"' + answer + '"\n' +
    (a.done ? '✅ কাজ শেষ বলেছেন - এই ফলো-আপ বন্ধ করলাম।' : '⏳ এখনো শেষ হয়নি - কাল ' + t.hour + 'টায় আবার জিজ্ঞেস করব।'));
  return { recorded: true, done: !!a.done, ownerTold: told > 0, next: a.done ? 'thank them in one line' : 'thank them in one line and say you will check again tomorrow' };
}

const NUDGE = [
  (t) => 'আসসালামু আলাইকুম ' + t.call + '। আবিদুর রহমান স্যারের পক্ষ থেকে আবার জানতে চাচ্ছি - ' + t.about + ' কি হয়ে গেছে? হয়ে গেলে "হয়েছে" লিখে দিন, না হলে কবে নাগাদ হবে জানালে স্যারকে জানিয়ে দেব।',
  (t) => t.call + ', ' + t.about + ' নিয়ে আজকের খোঁজ নিচ্ছি (রহমান নাজির স্যার জানতে চেয়েছেন)। কতদূর হলো জানাবেন?',
  (t) => 'শুভ দিন ' + t.call + '। ' + t.about + ' - আপডেট কী? শেষ হলে একটু জানিয়ে দিন, স্যারকে বলে দেব।',
];
/** Every minute (inbox timer): the day's ask for each open follow-up, once a day at its hour. */
export async function ownerTick(ctx, p) {
  const list = await readList(ctx, TASKS);
  const open = list.filter((t) => t.status === 'open');
  if (!open.length) return { none: true };
  const h = dhakaHour(ctx), day = today(ctx);
  let asked = 0, changed = false;
  for (const t of open) {
    if (h < t.hour || h > 21) continue;
    const last = t.lastAsk ? formatDate(new Date(t.lastAsk), 'yyyy-MM-dd') : '';
    const replied = t.replies.length ? formatDate(new Date(t.replies[t.replies.length - 1].at), 'yyyy-MM-dd') : '';
    if (last === day || replied === day) continue;
    if (t.asks >= MAX_ASKS) {
      t.status = 'stopped'; t.closed = ctx.now.toISOString(); changed = true;
      await tellOwner(ctx, p, '⚠️ ' + t.name + '-কে ' + t.about + ' নিয়ে ' + MAX_ASKS + ' দিন জিজ্ঞেস করেছি, শেষ হয়েছে বলেননি। ফলো-আপ থামালাম - চালু রাখতে আবার বলুন।');
      continue;
    }
    const text = t.asks === 0 ? t.ask : NUDGE[t.asks % NUDGE.length](t);
    const r = await sendTo(ctx, p, t.phone, text);
    t.lastAsk = ctx.now.toISOString(); changed = true;   // a failed send is not retried every minute; tomorrow again
    if (r.ok) { t.asks++; asked++; }
  }
  if (changed) await writeList(ctx, TASKS, list);
  return { asked };
}

/** A person (not the MD / manager) with an open follow-up wrote to Alvi: their answer is recorded, the owner told. */
export async function followupInbound(ctx, ch, from, text, p) {
  const open = await openFor(ctx, from);
  if (!open.length || !str(text)) return null;
  const { aiTools } = await import('../lib/ai.js');
  const t0 = open[0];
  const system = 'You are ' + (str(p.agent_name).replace(/\s*\(.*\)\s*/, '') || 'the assistant') + ', the personal assistant of the owner, Md. Abidur Rahman (call him আবিদুর রহমান স্যার, sometimes রহমান নাজির স্যার - NEVER just "রহমান"). On his behalf you asked ' + t0.name +
    ' about something; this is their reply on WhatsApp. Open matters: ' + open.map((t) => t.id + ': ' + t.about + ' (you asked: "' + t.ask.slice(0, 200) + '")').join(' | ') + '. ' +
    'If the message answers one, call followup_answer (done = true only if they clearly say it is finished). Then reply in one or two short polite Bangla lines, addressing them as ' + t0.call +
    '. If the message is about something else, say politely you will pass it to আবিদুর রহমান স্যার, and call followup_answer with done = false and their words as the answer. Never promise anything for him.';
  let did = null;
  const run = async (name, a) => {
    if (name !== 'followup_answer') return { error: 'Not available.' };
    did = await ctx.tx.savepoint(() => recordAnswer(ctx, p, from, a || {}));
    return did;
  };
  let r = null;
  try { r = await aiTools(ctx, { system, messages: [{ role: 'user', content: [{ type: 'text', text }] }], tools: [ANSWER_TOOL], run, purpose: 'chat', task: 'chat', temperature: 0.2, turns: 3, budgetMs: 45000 }); } catch (e) { r = null; }
  if (!did) did = await recordAnswer(ctx, p, from, { id: t0.id, done: false, answer: text });   // the owner still hears it
  return str(r && r.text) || ('ধন্যবাদ ' + t0.call + ', আবিদুর রহমান স্যারকে জানিয়ে দিচ্ছি।');
}

/** A voice note -> text, with the AI gateway's local Whisper. '' when it cannot be heard. */
export async function hearVoice(ctx, ch, media) {
  if (!media || media.kind !== 'audio') return '';
  let f = null;
  try { f = await mediaBytes(ctx, ch, media); } catch (_) { f = null; }
  if (!f || !f.bytes || !f.bytes.length) return '';
  const { providerKeys } = await import('../lib/ai.js');
  const k = await providerKeys(ctx);
  if (!k.custom || !k.customBase) return '';
  let bin = '';
  for (let i = 0; i < f.bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, f.bytes.subarray(i, i + 0x8000));
  try {
    const r = await (ctx.deps.fetch || fetch)(str(k.customBase).replace(/\/+$/, '') + '/audio/transcriptions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + k.custom },
      body: JSON.stringify({ audio: btoa(bin), mime: f.mime || media.mime || 'audio/ogg' }), signal: AbortSignal.timeout(150e3) });
    if (!r.ok) return '';
    return str((await r.json()).text);
  } catch (_) { return ''; }
}
