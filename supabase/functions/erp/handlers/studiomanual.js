// studiomanual-1 (owner 29 Nov 2026, for Oliareen's marketer Raj; migration 193): the Studio's "ম্যানুয়াল" mode beside the
// automatic one (studio-1 one-shot and studiosteps-1 stay unchanged). Raj makes every part himself, in this order (owner's
// order change, 29 Nov):
//   1 গল্প    his story or his 4 scenes in his own words; Claude may split a long text into 4 scenes, or rewrite ONE scene on
//             his note - his text comes first and he edits each scene.
//   2 ছবি     one picture per scene, made FROM that scene's text. He picks the source each time: ChatGPT (the business's own
//             ChatGPT plan, made on the PC engine), Gemini (the business's Gemini key, made here at once) or Veo (Google Flow,
//             driven slowly by the Flow desk on the PC: a queue, ~10 an hour). Each source shows what is left today; a source
//             with nothing left says "আজকের লিমিট শেষ" and cannot be chosen. A picture is saved to his library ("লাইব্রেরিতে
//             রাখুন") and/or put in a frame slot 1-4 ("পরের ধাপে ব্যবহার করুন").
//   3 ভিডিও   4 clips, one from each placed picture (Veo through Flow: start frame = picture N, end frame = picture N+1, so each
//             clip runs into the next; or "ছবি নড়বে": the picture as a still with a slow push, made at once on the PC, free).
//   4 সম্পূর্ণ  the 4 clips joined and edited into one video by the existing render pipeline (content_studio_jobs kind 'render',
//             detail.manual) - his scene texts as the voice lines in the Studio voice; versions, save / drafts as before.
// Changing ONE part redoes only that part and what depends on it: a new scene text marks its picture "পুরনো গল্পের", a new
// picture 3 marks clip 3 to be made again, a new clip asks for a new join; everything else stays. Nothing is deleted (an
// older row stays, state 'replaced'). Every row is his learning record (sources, prompts, redos, picks) - never pushed into
// the automatic Studio as is; the PC engine copies the files to G:\oliareen-brand\raj-manual as style references.
// Owner rule: an "Only me" app ('studiomanual', labs) - open for the platform admin's businesses and their owner's 'act'
// managers (Raj), off for every other company until the provider switches it on.
//
//   erpStudioManualStart({title?})                       a new manual project (step 1)
//   erpStudioManual({id})                                one project: erpStudioProject + scenes, pictures, clips, sources, staleness
//   erpStudioManualSources()                             the 3 picture sources (+ the 2 clip sources) with what is left
//   erpStudioManualGo({projectId, step})                 which step he is looking at
//   erpStudioManualScene({projectId, scene, text})       his own words for one scene (a new version of that scene)
//   erpStudioManualSplit({projectId, story})             Claude splits his whole text into 4 scenes (a job for the PC engine)
//   erpStudioManualSceneAsk({projectId, scene, note})    Claude rewrites ONE scene on his note (a job for the PC engine)
//   erpStudioManualPic({projectId, scene, source, note?})   one picture from that scene's text, from the chosen source
//   erpStudioManualPlace({id, slot})                     put a picture in frame 1-4 (0 = take it out of its frame)
//   erpStudioManualSave({id, saved})                     his library on / off
//   erpStudioManualLibrary()                             his saved pictures (every project)
//   erpStudioManualUseSaved({projectId, picId, scene})   a library picture into this project (as a picture of that scene)
//   erpStudioManualClip({projectId, slot, source, note?})   one clip (slot = 1..4, or 0 = all frames without a fresh clip)
//   erpStudioManualJoin({projectId, feedback?})          "সম্পূর্ণ ভিডিও বানান": the render job from the 4 clips
//   erpContentStudioManual({biz, key, ids?, upload?})    the PC engine: file links + upload addresses (owner + engine key)
import { getConfig, setConfig } from '../lib/ext.js';
import { appIsOff } from './apps.js';
import { platformAdmin } from './platform.js';
import { gate, studioCtx } from './contentdesk.js';
import { erpStudioProject, studioProject } from './studio.js';
import { picDay } from './studiosteps.js';
import { aiKey } from './receivefile.js';

const str = (v) => String(v == null ? '' : v).trim();
const int = (v) => { const n = parseInt(v, 10); return n > 0 ? n : 0; };
const iso = (d) => (d ? new Date(d).toISOString() : null);
const bn = (n) => String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
export const SCENES = 4;
const MAX_OPEN = 8;                 // his gens waiting at once (a picture per scene + a couple of redos)
const MAX_TEXT = 1200;              // one scene's words (a scene is a few sentences; the whole story for a split may be long)
// sources: what each makes and its daily limit (business_config studio_manual_caps {"chatgpt": 12, ...} changes them)
export const SOURCES = {
  chatgpt: { name: 'ChatGPT', makes: ['pic'], day: 12, where: 'engine' },
  gemini: { name: 'Gemini', makes: ['pic'], day: 10, where: 'server' },
  veo: { name: 'Veo', makes: ['pic', 'clip'], day: 20, hour: 10, where: 'flow' },
  still: { name: 'ছবি নড়বে', makes: ['clip'], day: 0, where: 'engine' },   // the picture with a slow push (free, no limit)
};
const GEMINI_MODELS = ['gemini-3.1-flash-image', 'gemini-2.5-flash-image'];
const LIMIT_WORD = 'আজকের লিমিট শেষ';

// ------------------------------------------------------------------ gates
async function manualGate(ctx) {
  await gate(ctx, 'manager');
  if (await platformAdmin(ctx)) return;
  let off = true;
  try { off = await appIsOff(ctx.deps, ctx.sql, 'studiomanual', ctx); } catch (_) { off = true; }
  if (off) throw new Error('ম্যানুয়াল স্টুডিও এই ERP-তে এখনো চালু হয়নি।');
}
async function manualProject(ctx, id, write) {
  const p = await studioProject(ctx, id);
  if (str(p.mode) !== 'manual') throw new Error('এটা ম্যানুয়াল ভিডিও না।');
  if (write && p.user_id !== ctx.s.userId) throw new Error('এটা অন্য কারো ভিডিও। নিজের নামে নতুন ভিডিও বানান।');
  return p;
}
async function logMsg(ctx, pid, body) {
  await ctx.tx`insert into content_studio_msgs (business_id, project_id, user_id, body) values (${ctx.biz}, ${pid}, ${ctx.s.userId}, ${body})`;
  await ctx.tx`update content_studio_projects set updated_at = now() where id = ${pid}`;
}
async function openGens(ctx) {
  const n = Number((await ctx.tx`select count(*)::int n from content_studio_manual where business_id = ${ctx.biz} and user_id = ${ctx.s.userId}
                                  and state in ('queued', 'making')`)[0].n);
  if (n >= MAX_OPEN) throw new Error('আপনার ' + bn(MAX_OPEN) + 'টা কাজ এখন লাইনে আছে। কয়েকটা শেষ হলে আরো চান।');
}
const sceneNo = (v) => { const n = int(v); if (n < 1 || n > SCENES) throw new Error('কোন সিন? ১ থেকে ৪।'); return n; };

// ------------------------------------------------------------------ the sources and what is left
const dhakaToday = (ctx) => ctx.tx`select (now() at time zone 'Asia/Dhaka')::date as d`;
async function caps(ctx) {
  let o = {};
  try { o = JSON.parse((await getConfig(ctx, 'studio_manual_caps', '')) || '{}') || {}; } catch (_) { o = {}; }
  const out = {};
  for (const k of Object.keys(SOURCES)) { const v = parseInt(o[k], 10); out[k] = v >= 0 ? v : SOURCES[k].day; }
  const h = parseInt(o.veoHour, 10); out.veoHour = h > 0 ? h : SOURCES.veo.hour;
  return out;
}
/** {source: {until, why}} - a source that told us its limit is used up (server for Gemini, the PC engine for ChatGPT / Veo). */
async function blocks(ctx) {
  let o = {};
  try { o = JSON.parse((await getConfig(ctx, 'studio_manual_block', '')) || '{}') || {}; } catch (_) { o = {}; }
  const now = Date.now(), out = {};
  for (const k of Object.keys(o)) if (o[k] && o[k].until && new Date(o[k].until).getTime() > now) out[k] = o[k];
  return out;
}
async function block(ctx, source, why) {
  let o = {};
  try { o = JSON.parse((await getConfig(ctx, 'studio_manual_block', '')) || '{}') || {}; } catch (_) { o = {}; }
  const t = (await ctx.tx`select ((date_trunc('day', now() at time zone 'Asia/Dhaka') + interval '1 day 5 minutes') at time zone 'Asia/Dhaka') as t`)[0].t;
  o[source] = { until: new Date(t).toISOString(), why: str(why).slice(0, 200) };
  await setConfig(ctx, 'studio_manual_block', JSON.stringify(o));
}
export async function sourcesOf(ctx) {
  const c = await caps(ctx), b = await blocks(ctx);
  const used = {};
  for (const r of await ctx.tx`select source, count(*)::int n from content_studio_manual where business_id = ${ctx.biz} and step in ('pic', 'clip')
                               and not limited and state <> 'failed' and (created_at at time zone 'Asia/Dhaka')::date = (now() at time zone 'Asia/Dhaka')::date
                               group by source`) used[r.source] = Number(r.n);
  const veoQ = Number((await ctx.tx`select count(*)::int n from content_studio_manual where business_id = ${ctx.biz} and source = 'veo' and state in ('queued', 'waiting', 'making')`)[0].n);
  const veoHour = Number((await ctx.tx`select count(*)::int n from content_studio_manual where business_id = ${ctx.biz} and source = 'veo' and created_at > now() - interval '1 hour'`)[0].n);
  let steps = null;
  try { steps = await picDay(ctx); } catch (_) { steps = null; }   // the automatic Studio's pictures use the same ChatGPT plan
  let gemKey = '';
  try { gemKey = (await aiKey(ctx)).key; } catch (_) { gemKey = ''; }
  const out = [];
  for (const k of Object.keys(SOURCES)) {
    const s = SOURCES[k], cap = c[k], u = used[k] || 0;
    let left = s.day === 0 && k === 'still' ? null : Math.max(0, cap - u);
    if (k === 'chatgpt' && steps && left != null) left = Math.min(left, steps.left);
    let why = b[k] ? b[k].why : '';
    let off = !!b[k] || (left != null && left <= 0), note = off ? LIMIT_WORD : '';
    if (k === 'gemini' && !gemKey) { off = true; note = 'চালু নেই'; why = 'এই ব্যবসায় Gemini-র চাবি দেওয়া নেই।'; }   // not a limit: said as it is
    const o = { key: k, name: s.name, makes: s.makes, cap: left == null ? null : cap, used: u, left, off, note, why };
    if (k === 'veo') Object.assign(o, { queue: veoQ, hourLeft: Math.max(0, c.veoHour - veoHour), waitMin: Math.ceil((veoQ + 1) / c.veoHour * 60) });
    out.push(o);
  }
  return out;
}
export async function erpStudioManualSources(ctx) {
  await manualGate(ctx);
  return { sources: await sourcesOf(ctx) };
}

// ------------------------------------------------------------------ the project
export async function erpStudioManualStart(ctx, payload) {
  await manualGate(ctx);
  const title = str(payload && payload.title).replace(/\s+/g, ' ').slice(0, 70) || 'ম্যানুয়াল ভিডিও';
  const n = Number((await ctx.tx`select count(*)::int n from content_studio_projects where business_id = ${ctx.biz} and user_id = ${ctx.s.userId}
                                 and mode = 'manual' and created_at > now() - interval '1 minute'`)[0].n);
  if (n >= 3) throw new Error('একটু থামুন: এক মিনিটে ৩টার বেশি নতুন ভিডিও খোলা যায় না।');
  const p = (await ctx.tx`insert into content_studio_projects (business_id, user_id, title, mode, step) values
                          (${ctx.biz}, ${ctx.s.userId}, ${title}, 'manual', 1) returning *`)[0];
  await logMsg(ctx, p.id, 'ম্যানুয়াল ভিডিও শুরু: ' + title);
  return { projectId: Number(p.id) };
}

async function fileUrl(ctx, x) {
  if (!x.file_path || x.state !== 'ready') return '';
  const s = ctx.deps && ctx.deps.storage;
  try { return s && s.url ? (await s.url(ctx.biz, 'content', str(x.file_path).replace(/^content\//, ''), 3600)) || '' : ''; } catch (_) { return ''; }
}
const D = (x) => (x.detail && typeof x.detail === 'object' ? x.detail : {});
async function genOut(ctx, x) {
  const d = D(x);
  return { id: Number(x.id), step: str(x.step), scene: x.scene == null ? null : Number(x.scene), slot: x.slot == null ? null : Number(x.slot),
    source: str(x.source), prompt: str(x.prompt), text: str(x.text), state: str(x.state), saved: !!x.saved, error: str(x.error), limited: !!x.limited,
    url: await fileUrl(ctx, x), storyId: d.storyId == null ? null : Number(d.storyId), picId: d.picId == null ? null : Number(d.picId),
    nextPicId: d.nextPicId == null ? null : Number(d.nextPicId), edited: !!d.edited, flow: d.flow ? { at: str(d.flow.at), place: Number(d.flow.place) || 0 } : null,
    createdAt: iso(x.created_at), madeAt: iso(x.made_at) };
}
// the newest version of each scene (a story row not replaced), the picture in each frame, the newest clip of each frame
async function state(ctx, pid) {
  const rows = await ctx.tx`select * from content_studio_manual where project_id = ${pid} order by id`;
  const scenes = {}, frames = {}, clips = {}, pics = [], splits = [], failed = { story: {}, clip: {} };
  // the newest version wins - but a failed redo never hides the version before it (its error is shown on top of it)
  const take = (map, x) => {
    if (x.state === 'failed') { failed[x.step][x.scene] = x; if (!map[x.scene] || map[x.scene].state === 'failed') map[x.scene] = x; return; }
    map[x.scene] = x; delete failed[x.step][x.scene];
  };
  for (const x of rows) {
    if (x.step === 'split') splits.push(x);
    else if (x.step === 'story' && x.state !== 'replaced') take(scenes, x);
    else if (x.step === 'pic' && x.state !== 'replaced') { pics.push(x); if (x.slot != null && x.state === 'ready') frames[x.slot] = x; }
    else if (x.step === 'clip' && x.state !== 'replaced') take(clips, x);
  }
  return { rows, scenes, frames, clips, pics, failed, split: splits[splits.length - 1] || null };
}
const readyStory = (st, k) => { const s = st.scenes[k]; return s && s.state === 'ready' && str(s.text) ? s : null; };

export async function erpStudioManual(ctx, payload) {
  await manualGate(ctx);
  const p = await manualProject(ctx, payload && payload.id, false);
  const base = await erpStudioProject(ctx, { id: p.id });
  const st = await state(ctx, p.id);
  const scenes = [], frames = [], clips = [];
  const lastJoin = (await ctx.tx`select * from content_studio_jobs where project_id = ${p.id} and kind = 'render' order by id desc limit 1`)[0];
  const joinOpen = lastJoin && (lastJoin.state === 'queued' || lastJoin.state === 'running') ? lastJoin : null;
  const joinedClips = lastJoin && lastJoin.state === 'done' && lastJoin.detail && Array.isArray(lastJoin.detail.clips) ? lastJoin.detail.clips.map(Number) : [];
  for (let k = 1; k <= SCENES; k++) {
    const s = st.scenes[k];
    const so = s ? await genOut(ctx, s) : { scene: k, state: 'empty', text: '' };
    const sf = st.failed.story[k];
    if (sf && s && Number(sf.id) !== Number(s.id)) so.redoError = str(sf.error) || 'AI সিনটা লিখতে পারেনি, আবার চেষ্টা করুন।';
    scenes.push(so);
    const f = st.frames[k];
    const fo = f ? await genOut(ctx, f) : null;
    // the picture was made from an older version of its scene's text
    if (fo) fo.oldStory = !!(s && fo.storyId && fo.storyId !== Number(s.id) && Number(f.scene) === k);
    frames.push(fo);
    const c = st.clips[k];
    const co = c ? await genOut(ctx, c) : null;
    const cf = st.failed.clip[k];
    if (co && cf && Number(cf.id) !== co.id) co.redoError = str(cf.error) || 'নতুন ক্লিপটা বানানো যায়নি।';
    if (co) {
      co.stale = !f || co.picId !== Number(f.id);                                       // its picture changed: make clip k again
      const nf = st.frames[k + 1];
      co.seam = !co.stale && k < SCENES && !!nf && co.nextPicId != null && co.nextPicId !== Number(nf.id);   // the next picture changed
    }
    clips.push(co);
  }
  const pics = [];
  for (const x of st.pics) pics.push(await genOut(ctx, x));
  const allClips = clips.every((c) => c && c.state === 'ready' && !c.stale);
  const cur = clips.map((c) => (c ? c.id : null));
  return {
    ...base,
    manual: {
      step: Number(p.step) || 1, scenes, pics, frames, clips,
      split: st.split ? { id: Number(st.split.id), state: str(st.split.state), error: str(st.split.error) } : null,
      sources: await sourcesOf(ctx),
      join: { open: joinOpen ? { id: Number(joinOpen.id), state: str(joinOpen.state) } : null, ready: allClips,
        changed: !!joinedClips.length && cur.some((id, i) => id !== joinedClips[i]),
        failed: lastJoin && lastJoin.state === 'failed' ? str(lastJoin.note) : '' },
    },
  };
}

export async function erpStudioManualGo(ctx, payload) {
  await manualGate(ctx);
  const p = await manualProject(ctx, payload && payload.projectId, true);
  const step = int(payload && payload.step);
  if (step < 1 || step > 4) throw new Error('কোন ধাপ?');
  await ctx.tx`update content_studio_projects set step = ${step} where id = ${p.id}`;
  return { step };
}

// ------------------------------------------------------------------ step 1: the story (his words first)
export async function erpStudioManualScene(ctx, payload) {
  await manualGate(ctx);
  const q = payload || {};
  const p = await manualProject(ctx, q.projectId, true);
  const k = sceneNo(q.scene);
  const text = str(q.text);
  if (text.length < 3) throw new Error('সিন ' + bn(k) + '-এ কী হবে, একটু লিখুন।');
  if (text.length > MAX_TEXT) throw new Error('একটা সিনে ' + bn(MAX_TEXT) + ' অক্ষরের বেশি না। বড় গল্প হলে "৪ ভাগ করে দিন" চাপুন।');
  const st = await state(ctx, p.id);
  const old = st.scenes[k];
  if (old && (old.state === 'queued' || old.state === 'making')) throw new Error('AI এখন সিন ' + bn(k) + ' লিখছে। একটু পরে বদলান।');
  if (old && str(old.text) === text) return { id: Number(old.id), same: true };
  const hist = old ? [{ id: Number(old.id), by: old.source, text: str(old.text) }] : [];
  const nu = (await ctx.tx`insert into content_studio_manual (business_id, project_id, user_id, step, scene, source, prompt, text, state, made_at, detail)
                           values (${ctx.biz}, ${p.id}, ${ctx.s.userId}, 'story', ${k}, 'him', '', ${text}, 'ready', now(),
                                   ${ctx.tx.json({ edited: !!old, from: old ? Number(old.id) : null, history: hist })}) returning id`)[0];
  if (old) await ctx.tx`update content_studio_manual set state = 'replaced', replaced_by = ${nu.id} where id = ${old.id}`;
  await logMsg(ctx, p.id, 'সিন ' + bn(k) + (old ? ' বদলেছেন' : ' লিখেছেন') + ': ' + text.slice(0, 120));
  return { id: Number(nu.id) };
}
export async function erpStudioManualSplit(ctx, payload) {
  await manualGate(ctx);
  const q = payload || {};
  const p = await manualProject(ctx, q.projectId, true);
  const story = str(q.story);
  if (story.length < 10) throw new Error('পুরো গল্পটা বা কী চান, একটু লিখুন। তারপর ৪ ভাগ করে দেওয়া হবে।');
  const st = await state(ctx, p.id);
  if (st.split && (st.split.state === 'queued' || st.split.state === 'making')) throw new Error('আগের লেখাটা এখনো ভাগ করা হচ্ছে।');
  if (Object.values(st.scenes).some((s) => s.state === 'queued' || s.state === 'making')) throw new Error('AI এখন একটা সিন লিখছে। শেষ হলে আবার চাপুন।');
  await openGens(ctx);
  const r = (await ctx.tx`insert into content_studio_manual (business_id, project_id, user_id, step, source, prompt, state)
                          values (${ctx.biz}, ${p.id}, ${ctx.s.userId}, 'split', 'claude', ${story}, 'queued') returning id`)[0];
  if (str(p.title) === 'ম্যানুয়াল ভিডিও') await ctx.tx`update content_studio_projects set title = ${story.replace(/\s+/g, ' ').slice(0, 70)} where id = ${p.id}`;
  await logMsg(ctx, p.id, 'গল্পটা ৪টা সিনে ভাগ করে দিন: ' + story.slice(0, 160));
  return { id: Number(r.id) };
}
export async function erpStudioManualSceneAsk(ctx, payload) {
  await manualGate(ctx);
  const q = payload || {};
  const p = await manualProject(ctx, q.projectId, true);
  const k = sceneNo(q.scene);
  const note = str(q.note);
  if (note.length < 3) throw new Error('সিন ' + bn(k) + '-এ AI কী বদলাবে, লিখুন।');
  const st = await state(ctx, p.id);
  const old = st.scenes[k];
  if (old && (old.state === 'queued' || old.state === 'making')) throw new Error('AI এখন সিন ' + bn(k) + ' লিখছে।');
  if (st.split && (st.split.state === 'queued' || st.split.state === 'making')) throw new Error('গল্পটা এখনো ৪ ভাগ করা হচ্ছে।');
  await openGens(ctx);
  // the old text stays readable until the new one is written (the engine replaces it then)
  const r = (await ctx.tx`insert into content_studio_manual (business_id, project_id, user_id, step, scene, source, prompt, text, state, detail)
                          values (${ctx.biz}, ${p.id}, ${ctx.s.userId}, 'story', ${k}, 'claude', ${note}, ${old ? str(old.text) : ''}, 'queued',
                                  ${ctx.tx.json({ from: old ? Number(old.id) : null })}) returning id`)[0];
  await logMsg(ctx, p.id, 'সিন ' + bn(k) + ' AI দিয়ে বদলান: ' + note.slice(0, 160));
  return { id: Number(r.id) };
}

// ------------------------------------------------------------------ step 2: pictures from the scenes
function b64bytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export const picPrompt = (sceneText, note) => 'A photorealistic vertical 9:16 still for an Oliareen (Korean skincare, Bangladesh) story reel. The scene, in Bangla: "' +
  str(sceneText) + '"' + (str(note) ? ' Extra wish (Bangla): "' + str(note) + '".' : '') +
  ' Elegant tidy Bangladeshi rooms, calm natural light, real people with natural skin texture; Rini (the advisor) always wears a rose kameez with a pink dupatta.' +
  ' Nobody looks into the camera. No text, letters, logos or watermarks in the picture. No invented product labels.';
/** Gemini's picture models with the business's key. -> {bytes, mime, model} | {limit: true, why} | {error} */
async function geminiPic(ctx, prompt) {
  const key = (await aiKey(ctx)).key;
  if (!key) return { error: 'Gemini-র চাবি এই ব্যবসায় দেওয়া নেই।' };
  const f = (ctx.deps && ctx.deps.fetch) || fetch;
  let last = '', limit = false;
  for (const model of GEMINI_MODELS) {
    let res, txt;
    try {
      res = await f('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key), { method: 'POST',
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } }) });
      txt = await res.text();
    } catch (_) { last = 'timeout'; continue; }
    if (res.status === 429) { limit = true; last = 'quota'; continue; }
    if (!res.ok) { last = model + ' ' + res.status; continue; }
    let j; try { j = JSON.parse(txt); } catch (_) { last = 'not json'; continue; }
    const part = ((((j.candidates || [])[0] || {}).content || {}).parts || []).find((x) => x.inlineData || x.inline_data);
    if (!part) { last = 'no picture'; continue; }
    const inl = part.inlineData || part.inline_data;
    return { bytes: b64bytes(inl.data), mime: str(inl.mimeType || inl.mime_type) || 'image/png', model };
  }
  if (limit) return { limit: true, why: 'Gemini: এই চাবিতে আজ আর ছবি বানানোর কোটা নেই (Google ছবি দেয় শুধু বিলিং চালু থাকা চাবিতে)।' };
  return { error: 'Gemini ছবি দিল না (' + last + ')। আবার চেষ্টা করুন বা অন্য উৎস বাছুন।' };
}
async function sourceOk(ctx, source, step) {
  const s = SOURCES[source];
  if (!s || !s.makes.includes(step)) throw new Error(step === 'pic' ? 'ছবির উৎস বাছুন: ChatGPT, Gemini বা Veo।' : 'ক্লিপের উৎস বাছুন: Veo বা "ছবি নড়বে"।');
  const row = (await sourcesOf(ctx)).find((x) => x.key === source);
  if (row && row.off) throw new Error(s.name + ': ' + (row.note || LIMIT_WORD) + '।' + (row.why ? ' ' + row.why : '') + ' অন্য উৎস বাছুন।');
}
export async function erpStudioManualPic(ctx, payload) {
  await manualGate(ctx);
  const q = payload || {};
  const p = await manualProject(ctx, q.projectId, true);
  const k = sceneNo(q.scene);
  const source = str(q.source);
  const note = str(q.note).slice(0, 600);
  const st = await state(ctx, p.id);
  const story = readyStory(st, k);
  if (!story) throw new Error('আগে সিন ' + bn(k) + '-এর গল্প লিখুন: ছবি বানানো হয় সেই লেখা থেকে।');
  await sourceOk(ctx, source, 'pic');
  await openGens(ctx);
  const detail = { storyId: Number(story.id), storyText: str(story.text) };
  const g = (await ctx.tx`insert into content_studio_manual (business_id, project_id, user_id, step, scene, source, prompt, state, detail)
                          values (${ctx.biz}, ${p.id}, ${ctx.s.userId}, 'pic', ${k}, ${source}, ${note}, ${source === 'gemini' ? 'making' : 'queued'},
                                  ${ctx.tx.json(detail)}) returning *`)[0];
  await logMsg(ctx, p.id, 'সিন ' + bn(k) + '-এর ছবি (' + SOURCES[source].name + ')' + (note ? ': ' + note.slice(0, 120) : ''));
  if (source !== 'gemini') return { id: Number(g.id), state: 'queued' };
  // Gemini: made here at once; a used-up quota blocks Gemini for today and says so (the row stays as a record)
  const r = await geminiPic(ctx, picPrompt(story.text, note));
  if (r.bytes) {
    const ext = r.mime === 'image/jpeg' ? 'jpg' : 'png';
    const name = 'studio-manual/' + crypto.randomUUID() + '.' + ext;
    await ctx.deps.storage.save(ctx.biz, 'content', name, r.bytes, r.mime);
    await ctx.tx`update content_studio_manual set state = 'ready', file_path = ${'content/' + name}, made_at = now(),
                 detail = detail || ${ctx.tx.json({ model: r.model })} where id = ${g.id}`;
    return { id: Number(g.id), state: 'ready' };
  }
  if (r.limit) await block(ctx, 'gemini', r.why);
  await ctx.tx`update content_studio_manual set state = 'failed', limited = ${!!r.limit}, error = ${r.limit ? LIMIT_WORD + '। ' + r.why : r.error} where id = ${g.id}`;
  return { id: Number(g.id), state: 'failed', limit: !!r.limit, error: r.limit ? 'Gemini: ' + LIMIT_WORD + '। অন্য উৎস বাছুন।' : r.error };
}
async function myPic(ctx, id) {
  const x = (await ctx.tx`select * from content_studio_manual where business_id = ${ctx.biz} and id = ${int(id)} and step = 'pic'`)[0];
  if (!x) throw new Error('ছবিটা পাওয়া গেল না। পাতাটা নতুন করে আনুন।');
  if (x.user_id !== ctx.s.userId) throw new Error('এটা অন্য কারো ছবি।');
  return x;
}
export async function erpStudioManualPlace(ctx, payload) {
  await manualGate(ctx);
  const x = await myPic(ctx, payload && payload.id);
  const p = await manualProject(ctx, x.project_id, true);
  const slot = parseInt(payload && payload.slot, 10) || 0;
  if (slot < 0 || slot > SCENES) throw new Error('কোন ঘরে? ১ থেকে ৪।');
  if (x.state !== 'ready') throw new Error('ছবিটা এখনো তৈরি হয়নি।');
  // one picture per frame: the one there before goes back to the pictures (still in the project, still in his library)
  if (slot) await ctx.tx`update content_studio_manual set slot = null where project_id = ${p.id} and step = 'pic' and slot = ${slot} and id <> ${x.id}`;
  await ctx.tx`update content_studio_manual set slot = ${slot || null} where id = ${x.id}`;
  if (slot) await logMsg(ctx, p.id, bn(x.scene) + ' নম্বর সিনের একটা ছবি ' + bn(slot) + ' নম্বর ঘরে দিয়েছেন (' + (SOURCES[x.source] ? SOURCES[x.source].name : 'লাইব্রেরি') + ')');
  return { id: Number(x.id), slot: slot || null };
}
export async function erpStudioManualSave(ctx, payload) {
  await manualGate(ctx);
  const x = await myPic(ctx, payload && payload.id);
  if (x.state !== 'ready') throw new Error('ছবিটা এখনো তৈরি হয়নি।');
  const on = !!(payload && payload.saved);
  await ctx.tx`update content_studio_manual set saved = ${on} where id = ${x.id}`;
  return { id: Number(x.id), saved: on };
}
export async function erpStudioManualLibrary(ctx) {
  await manualGate(ctx);
  const rows = await ctx.tx`select m.*, p.title from content_studio_manual m join content_studio_projects p on p.id = m.project_id
                            where m.business_id = ${ctx.biz} and m.user_id = ${ctx.s.userId} and m.step = 'pic' and m.saved and m.state = 'ready'
                            order by m.id desc limit 60`;
  const out = [];
  for (const x of rows) out.push({ ...(await genOut(ctx, x)), projectId: Number(x.project_id), title: str(x.title) });
  return { pics: out };
}
export async function erpStudioManualUseSaved(ctx, payload) {
  await manualGate(ctx);
  const q = payload || {};
  const p = await manualProject(ctx, q.projectId, true);
  const k = sceneNo(q.scene);
  const x = await myPic(ctx, q.picId);
  if (!x.saved || x.state !== 'ready') throw new Error('এই ছবিটা আপনার লাইব্রেরিতে নেই।');
  const st = await state(ctx, p.id);
  const story = st.scenes[k];
  const r = (await ctx.tx`insert into content_studio_manual (business_id, project_id, user_id, step, scene, source, prompt, state, file_path, made_at, detail)
                          values (${ctx.biz}, ${p.id}, ${ctx.s.userId}, 'pic', ${k}, 'library', ${str(x.prompt)}, 'ready', ${x.file_path}, now(),
                                  ${ctx.tx.json({ from: Number(x.id), storyId: story ? Number(story.id) : null, was: str(x.source) })}) returning id`)[0];
  await logMsg(ctx, p.id, 'লাইব্রেরির একটা ছবি সিন ' + bn(k) + '-এ নিয়েছেন');
  return { id: Number(r.id) };
}

// ------------------------------------------------------------------ step 3: clips, each running into the next
export async function erpStudioManualClip(ctx, payload) {
  await manualGate(ctx);
  const q = payload || {};
  const p = await manualProject(ctx, q.projectId, true);
  const source = str(q.source);
  const note = str(q.note).slice(0, 600);
  const all = int(q.slot) === 0;
  const st = await state(ctx, p.id);
  for (let k = 1; k <= SCENES; k++) {
    if (!st.frames[k]) throw new Error(bn(k) + ' নম্বর ঘরে এখনো ছবি নেই। ছবির ধাপে "পরের ধাপে ব্যবহার করুন" দিয়ে ৪টা ঘর ভরুন।');
    if (!readyStory(st, k)) throw new Error('সিন ' + bn(k) + '-এর গল্প নেই।');
  }
  if ((await ctx.tx`select 1 from content_studio_jobs where project_id = ${p.id} and kind = 'render' and state in ('queued', 'running')`).length)
    throw new Error('এই ক্লিপগুলো দিয়ে এখন সম্পূর্ণ ভিডিও তৈরি হচ্ছে। শেষ হলে বদলান।');
  await sourceOk(ctx, source, 'clip');
  // all = every frame whose clip is missing, failed or made from an older picture; one = only that frame
  const want = [];
  for (let k = 1; k <= SCENES; k++) {
    if (!all && k !== sceneNo(q.slot)) continue;
    const c = st.clips[k];
    const busy = c && (c.state === 'queued' || c.state === 'making' || c.state === 'waiting');
    if (busy) { if (!all) throw new Error('ক্লিপ ' + bn(k) + ' এখনো বানানো হচ্ছে।'); continue; }
    if (all && c && c.state === 'ready' && Number(D(c).picId) === Number(st.frames[k].id)) continue;
    want.push(k);
  }
  if (!want.length) throw new Error('৪টা ক্লিপই তৈরি আছে। একটা বদলাতে সেই ক্লিপের নিচে "আবার বানান" চাপুন।');
  const row = SOURCES[source].day ? (await sourcesOf(ctx)).find((x) => x.key === source) : null;
  if (row && row.left != null && row.left < want.length) throw new Error(SOURCES[source].name + ': আজ আর ' + bn(row.left) + 'টা বানানো যাবে, ' + bn(want.length) + 'টা চেয়েছেন।');
  const ids = [];
  for (const k of want) {
    const f = st.frames[k], nf = st.frames[k + 1] || null, s = readyStory(st, k), ns = readyStory(st, k + 1);
    const detail = { picId: Number(f.id), nextPicId: nf ? Number(nf.id) : null, storyId: Number(s.id), storyText: str(s.text), nextText: ns ? str(ns.text) : '',
      first: k === 1, last: k === SCENES };
    const r = (await ctx.tx`insert into content_studio_manual (business_id, project_id, user_id, step, scene, source, prompt, state, detail)
                            values (${ctx.biz}, ${p.id}, ${ctx.s.userId}, 'clip', ${k}, ${source}, ${note}, 'queued', ${ctx.tx.json(detail)}) returning id`)[0];
    ids.push(Number(r.id));
  }
  await ctx.tx`update content_studio_projects set step = 3 where id = ${p.id}`;
  await logMsg(ctx, p.id, (want.length === 1 ? 'ক্লিপ ' + bn(want[0]) : bn(want.length) + 'টা ক্লিপ') + ' (' + SOURCES[source].name + ')' + (note ? ': ' + note.slice(0, 120) : ''));
  return { ids, slots: want };
}

// ------------------------------------------------------------------ step 4: the complete video (the existing render pipeline)
export async function erpStudioManualJoin(ctx, payload) {
  await manualGate(ctx);
  const q = payload || {};
  const p = await manualProject(ctx, q.projectId, true);
  const fb = str(q.feedback);
  const st = await state(ctx, p.id);
  const clips = [], stories = [];
  for (let k = 1; k <= SCENES; k++) {
    const c = st.clips[k], f = st.frames[k];
    if (!c || c.state !== 'ready' || !f || Number(D(c).picId) !== Number(f.id)) throw new Error('ক্লিপ ' + bn(k) + ' এখনো তৈরি নেই (বা তার ছবি বদলেছে)। ভিডিওর ধাপে ' + bn(k) + ' নম্বর ক্লিপ বানান।');
    const s = readyStory(st, k);
    if (!s) throw new Error('সিন ' + bn(k) + '-এর গল্প নেই।');
    clips.push(Number(c.id)); stories.push(Number(s.id));
  }
  if ((await ctx.tx`select 1 from content_studio_jobs where project_id = ${p.id} and state in ('queued', 'running')`).length) throw new Error('এই ভিডিওর আগের কাজটা এখনো চলছে।');
  if (fb && fb.length < 3) throw new Error('কী বদলাতে চান, একটু লিখুন।');
  const open = Number((await ctx.tx`select count(*)::int n from content_studio_jobs where business_id = ${ctx.biz} and user_id = ${ctx.s.userId} and state in ('queued', 'running')`)[0].n);
  if (open >= 5) throw new Error('আপনার ৫টা ভিডিও এখন লাইনে আছে। এগুলো শেষ হলে আরো পাঠান।');
  const body = fb || (Number(p.version) ? '৪টা ক্লিপ দিয়ে নতুন করে সম্পূর্ণ ভিডিও বানান' : '৪টা ক্লিপ জোড়া দিয়ে সম্পূর্ণ ভিডিও বানান');
  const m = (await ctx.tx`insert into content_studio_msgs (business_id, project_id, user_id, body) values (${ctx.biz}, ${p.id}, ${ctx.s.userId}, ${body}) returning id`)[0];
  const j = (await ctx.tx`insert into content_studio_jobs (business_id, project_id, user_id, kind, prompt, detail) values
                          (${ctx.biz}, ${p.id}, ${ctx.s.userId}, 'render', ${fb}, ${ctx.tx.json({ manual: true, clips, stories, msg: Number(m.id) })}) returning id`)[0];
  await ctx.tx`update content_studio_projects set step = 4, updated_at = now() where id = ${p.id}`;
  return { jobId: Number(j.id) };
}

// ------------------------------------------------------------------ the PC engine
export async function erpContentStudioManual(ctx, payload) {
  const c2 = await studioCtx(ctx, payload);
  const q = payload || {};
  const s = c2.deps && c2.deps.storage;
  const uploads = {};
  for (const id of (Array.isArray(q.upload) ? q.upload : []).map(int).filter(Boolean).slice(0, 20)) {
    const x = (await c2.tx`select id, step from content_studio_manual where business_id = ${c2.biz} and id = ${id} and step in ('pic', 'clip') and state in ('queued', 'making', 'waiting')`)[0];
    if (!x) continue;
    if (!s || !s.signUpload) throw new Error('No file store on this server.');
    const ext = x.step === 'clip' ? 'mp4' : 'jpg';
    const name = 'studio-manual/' + crypto.randomUUID() + '.' + ext;
    const up = await s.signUpload(c2.biz, 'content', name);
    uploads[id] = { url: up.url, token: up.token, path: 'content/' + name, contentType: ext === 'mp4' ? 'video/mp4' : 'image/jpeg' };
  }
  const want = (Array.isArray(q.ids) ? q.ids : []).map(int).filter(Boolean).slice(0, 40);
  const rows = want.length ? await c2.tx`select * from content_studio_manual where business_id = ${c2.biz} and id in ${c2.tx(want)}` : [];
  const files = [];
  for (const x of rows) files.push({ ...(await genOut(c2, x)), path: str(x.file_path) });
  return { files, uploads };
}

export const HANDLERS = { erpStudioManualStart, erpStudioManual, erpStudioManualSources, erpStudioManualGo, erpStudioManualScene, erpStudioManualSplit,
  erpStudioManualSceneAsk, erpStudioManualPic, erpStudioManualPlace, erpStudioManualSave, erpStudioManualLibrary, erpStudioManualUseSaved,
  erpStudioManualClip, erpStudioManualJoin, erpContentStudioManual };
