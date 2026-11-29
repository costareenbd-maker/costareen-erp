// studiomanual-1 (29 Nov 2026): the Studio's manual mode (migration 193, handlers/studiomanual.js).
// story (his own words / a Claude split / one scene rewritten) -> one picture per scene from the source he picks (limits,
// "আজকের লিমিট শেষ", Gemini made here at once, ChatGPT and Veo queued for the PC) -> library + frame slots 1-4 -> 4 clips
// (start = picture N, end = picture N+1) -> the complete video (a render job) -> redo ONE part: only it and what depends on
// it changes. The app flag gates it; a salesperson, another person and the other business are refused / untouched.
import { sql, FIX, owner as owner0, mgr as mgr0, sales as sales0, web, check, done } from './harness.mjs';

const un = (x) => (x && x.ok && 'result' in x ? x.result : x);
const owner = async (n, a) => un(await owner0(n, a)), mgr = async (n, a) => un(await mgr0(n, a)), sales = async (n, a) => un(await sales0(n, a));
const B = FIX.B, B2 = FIX.B2;
await sql`insert into erp_app_flags (key, enabled) values ('contentdesk', true) on conflict (key) do update set enabled = true`;
const ready = (id, path) => sql`update content_studio_manual set state = 'ready', file_path = ${path || 'content/studio-manual/x' + id + '.jpg'}, made_at = now() where id = ${id}`;
const row = async (id) => (await sql`select * from content_studio_manual where id = ${id}`)[0];

// the app flag ("Only me"): off for a manager of a company the provider has not opened it for
let r = await mgr('erpStudioManualStart', [{}]);
check('the manual mode is off until the app is switched on', r && r.error && /চালু হয়নি/.test(r.error), r);
await sql`insert into erp_app_flags (key, enabled) values ('studiomanual', true) on conflict (key) do update set enabled = true`;
r = await sales('erpStudioManualStart', [{}]);
check('a salesperson cannot start a manual video', r && r.error, r);
check('nothing written by the refusals', (await sql`select count(*)::int n from content_studio_projects`)[0].n === 0);

// step 1: the project and his own scenes
r = await mgr('erpStudioManualStart', [{ title: 'রুমকির স্ক্রাব' }]);
check('a manual project starts on step 1', r && r.projectId > 0, r);
const P = r.projectId;
let p = (await sql`select * from content_studio_projects where id = ${P}`)[0];
check('the project is in manual mode, step 1, his title', p.mode === 'manual' && p.step === 1 && p.title === 'রুমকির স্ক্রাব', p);
r = await mgr('erpStudioManual', [{ id: P }]);
check('the view: 4 empty scenes, no pictures, the sources with their limits', r && r.manual.scenes.length === 4 && r.manual.scenes.every((s) => s.state === 'empty') &&
  r.manual.frames.every((f) => f === null) && r.manual.sources.map((s) => s.key).join() === 'chatgpt,gemini,veo,still' &&
  r.manual.sources[0].left === 12 && r.manual.sources[1].left === 10 && r.manual.sources[2].left === 20 && r.manual.sources[3].left === null && r.project.mode === 'manual', r && r.manual);
check('without a Gemini key Gemini is off and says so (not a limit)', r.manual.sources[1].off && r.manual.sources[1].note === 'চালু নেই', r.manual.sources[1]);
r = await mgr('erpStudioManualScene', [{ projectId: P, scene: 5, text: 'কিছু' }]);
check('only scenes 1-4', r && r.error, r);
r = await mgr('erpStudioManualScene', [{ projectId: P, scene: 1, text: 'ab' }]);
check('a scene needs a few words', r && r.error, r);
const TXT = ['রুমকি দিনে তিনবার স্ক্রাব করে, তবু মুখ জ্বালাপোড়া করে।', 'আরো ঘষতেই মুখটা লাল হয়ে গেল।', 'রিনি একটা ছবি এঁকে দেখাল ত্বকের দেয়ালে ফাঁক।', 'এবার রুমকি দিনে দুবার নরম ক্লিনজার আর ময়েশ্চারাইজার দেয়।'];
const S = [];
for (let k = 1; k <= 4; k++) { r = await mgr('erpStudioManualScene', [{ projectId: P, scene: k, text: TXT[k - 1] }]); S.push(r.id); }
check('his 4 scenes are kept, written by him', (await sql`select count(*)::int n from content_studio_manual where project_id = ${P} and step = 'story' and source = 'him' and state = 'ready'`)[0].n === 4);

// a Claude split and a one-scene rewrite are jobs for the PC engine; his text stays until the new one is written
r = await mgr('erpStudioManualSplit', [{ projectId: P, story: 'ছোট' }]);
check('a split needs the story', r && r.error, r);
r = await mgr('erpStudioManualSplit', [{ projectId: P, story: 'রুমকি বেশি স্ক্রাব করে মুখ লাল করে ফেলে, রিনি তাকে নরম যত্ন শেখায়।' }]);
check('a split is queued for the engine (Claude)', r && r.id > 0 && (await row(r.id)).state === 'queued' && (await row(r.id)).source === 'claude', r);
const SPLIT = r.id;
r = await mgr('erpStudioManualSplit', [{ projectId: P, story: 'আবার একই গল্প ভাগ করুন দয়া করে আরেকবার' }]);
check('one split at a time', r && r.error, r);
await sql`update content_studio_manual set state = 'ready' where id = ${SPLIT}`;
r = await mgr('erpStudioManualSceneAsk', [{ projectId: P, scene: 3, note: 'আরো ছোট করুন' }]);
check('asking the AI to rewrite scene 3 queues one story row', r && r.id > 0, r);
const ASK3 = r.id;
r = await mgr('erpStudioManual', [{ id: P }]);
check('scene 3 shows "being written" with the old text kept; the other 3 untouched', r.manual.scenes[2].state === 'queued' && r.manual.scenes[2].text === TXT[2] &&
  [0, 1, 3].every((i) => r.manual.scenes[i].state === 'ready' && r.manual.scenes[i].id === S[i]), r.manual.scenes);
r = await mgr('erpStudioManualScene', [{ projectId: P, scene: 3, text: 'অন্য লেখা এখানে' }]);
check('scene 3 cannot be changed by hand while the AI writes it', r && r.error, r);
// the engine fails the rewrite: the old scene 3 comes back with the error on top
await sql`update content_studio_manual set state = 'failed', error = 'AI লিখতে পারেনি' where id = ${ASK3}`;
r = await mgr('erpStudioManual', [{ id: P }]);
check('a failed rewrite never hides the scene before it', r.manual.scenes[2].id === S[2] && r.manual.scenes[2].state === 'ready' && /AI লিখতে পারেনি/.test(r.manual.scenes[2].redoError), r.manual.scenes[2]);

// step 2: pictures from the scenes, the source he picks
r = await mgr('erpStudioManualPic', [{ projectId: P, scene: 1, source: 'still' }]);
check('"ছবি নড়বে" is not a picture source', r && r.error, r);
r = await mgr('erpStudioManualPic', [{ projectId: P, scene: 1, source: 'chatgpt', note: 'আলো উষ্ণ' }]);
check('a ChatGPT picture is queued for the PC engine with the scene text', r && r.state === 'queued', r);
const C1 = r.id;
let g = await row(C1);
check('the picture row keeps the scene it was made from and his note', g.step === 'pic' && g.scene === 1 && g.source === 'chatgpt' && g.prompt === 'আলো উষ্ণ' &&
  Number(g.detail.storyId) === S[0] && g.detail.storyText === TXT[0] && g.slot === null, g);
// Gemini: made here; first with no quota (429) -> blocked for today, said plainly
await sql`insert into erp_provider_secrets (key, value_enc) values ('GEMINI_KEY', 'v0.test-gemini') on conflict (key) do update set value_enc = excluded.value_enc`;
web.on(/generativelanguage\.googleapis\.com/, () => ({ status: 429, body: { error: { code: 429, message: 'quota' } } }));
r = await mgr('erpStudioManualPic', [{ projectId: P, scene: 2, source: 'gemini' }]);
check('Gemini with no quota: the row fails as "limit used up", not counted', r && r.state === 'failed' && r.limit && /আজকের লিমিট শেষ/.test(r.error), r);
check('the failed Gemini row is a limit row (a record, not a use)', (await row(r.id)).limited === true);
r = await mgr('erpStudioManualSources', []);
const gem = r.sources.find((s) => s.key === 'gemini');
check('Gemini now shows "আজকের লিমিট শেষ" and is off for today', gem.off && gem.note === 'আজকের লিমিট শেষ' && /কোটা/.test(gem.why), gem);
r = await mgr('erpStudioManualPic', [{ projectId: P, scene: 2, source: 'gemini' }]);
check('an off source cannot be chosen', r && r.error && /আজকের লিমিট শেষ/.test(r.error), r);
// the block lifts (next day) and Google answers with a picture: stored at once
await sql`delete from business_config where business_id = ${B} and key = 'studio_manual_block'`;
const png = Buffer.from('fake-png-bytes').toString('base64');
web.on(/generativelanguage\.googleapis\.com/, () => ({ body: { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: png } }] } }] } }));
r = await mgr('erpStudioManualPic', [{ projectId: P, scene: 2, source: 'gemini' }]);
check('a Gemini picture is made at once and stored', r && r.state === 'ready', r);
const G2 = r.id;
g = await row(G2);
check('the Gemini file is in the business file store', /^content\/studio-manual\/.+\.png$/.test(g.file_path) && g.made_at, g);
check('the Gemini prompt carried the scene text', web.calls.some((c) => /generativelanguage/.test(c.url) && String(c.opts.body).includes('আরো ঘষতেই')));
r = await mgr('erpStudioManualPic', [{ projectId: P, scene: 3, source: 'veo' }]);
check('a Veo picture is queued (the Flow desk makes it)', r && r.state === 'queued', r);
const V3 = r.id;
r = await mgr('erpStudioManualSources', []);
const veo = r.sources.find((s) => s.key === 'veo'), gpt = r.sources.find((s) => s.key === 'chatgpt');
check('the Veo queue and wait are shown; ChatGPT counts the queued one', veo.queue === 1 && veo.waitMin > 0 && veo.left === 19 && gpt.left === 11 && !gpt.off, [veo, gpt]);
// a limit set lower by the owner (business_config) turns ChatGPT off when used up
await sql`insert into business_config (business_id, key, value) values (${B}, 'studio_manual_caps', '{"chatgpt": 1}') on conflict (business_id, key) do update set value = excluded.value`;
r = await mgr('erpStudioManualPic', [{ projectId: P, scene: 4, source: 'chatgpt' }]);
check('ChatGPT with today\'s limit used: refused with "আজকের লিমিট শেষ"', r && r.error && /আজকের লিমিট শেষ/.test(r.error), r);
await sql`delete from business_config where business_id = ${B} and key = 'studio_manual_caps'`;
r = await mgr('erpStudioManualPic', [{ projectId: P, scene: 4, source: 'chatgpt' }]);
const C4 = r.id;
// placing and the library
r = await mgr('erpStudioManualPlace', [{ id: C1, slot: 1 }]);
check('a picture not made yet cannot go in a frame', r && r.error, r);
await ready(C1); await ready(V3); await ready(C4);
for (const [id, slot] of [[C1, 1], [G2, 2], [V3, 3], [C4, 4]]) await mgr('erpStudioManualPlace', [{ id, slot }]);
r = await mgr('erpStudioManual', [{ id: P }]);
check('the 4 frames hold the 4 pictures with links', r.manual.frames.map((f) => f && f.id).join() === [C1, G2, V3, C4].join() && r.manual.frames.every((f) => /files\.test/.test(f.url)), r.manual.frames);
r = await mgr('erpStudioManualSave', [{ id: G2, saved: true }]);
check('a picture goes to his library', r && r.saved === true, r);
r = await mgr('erpStudioManualLibrary', []);
check('his library lists it with its project', r.pics.length === 1 && r.pics[0].id === G2 && r.pics[0].projectId === P, r);

// step 3: clips, each running into the next
r = await mgr('erpStudioManualClip', [{ projectId: P, slot: 0, source: 'chatgpt' }]);
check('ChatGPT does not make clips', r && r.error, r);
r = await mgr('erpStudioManualClip', [{ projectId: P, slot: 0, source: 'veo', note: 'ধীরে ক্যামেরা' }]);
check('all 4 clips are queued at once', r && r.ids && r.ids.length === 4 && r.slots.join() === '1,2,3,4', r);
const K = r.ids;
const k1 = await row(K[0]), k4 = await row(K[3]);
check('clip 1 starts on picture 1 and ends on picture 2 (continuity), with both scene texts', Number(k1.detail.picId) === C1 && Number(k1.detail.nextPicId) === G2 &&
  k1.detail.storyText === TXT[0] && k1.detail.nextText === TXT[1] && k1.detail.first === true, k1.detail);
check('clip 4 is the last (no next picture)', k4.detail.nextPicId === null && k4.detail.last === true, k4.detail);
r = await mgr('erpStudioManualClip', [{ projectId: P, slot: 2, source: 'still' }]);
check('a clip being made cannot be asked for again', r && r.error, r);
r = await mgr('erpStudioManualJoin', [{ projectId: P }]);
check('no complete video before the 4 clips are made', r && r.error && /ক্লিপ ১/.test(r.error), r);
for (const id of K) await ready(id, 'content/studio-manual/c' + id + '.mp4');
r = await mgr('erpStudioManual', [{ id: P }]);
check('4 clips ready, none stale: the join is ready', r.manual.clips.every((c) => c.state === 'ready' && !c.stale && !c.seam) && r.manual.join.ready && !r.manual.join.changed, r.manual.join);

// step 4: the complete video = a render job for the PC engine (the existing pipeline)
r = await mgr('erpStudioManualJoin', [{ projectId: P }]);
check('the join makes one render job marked manual, with the 4 clips and scenes', r && r.jobId > 0, r);
const J = (await sql`select * from content_studio_jobs where id = ${r.jobId}`)[0];
check('the render job carries clips and scene ids in order', J.kind === 'render' && J.state === 'queued' && J.detail.manual === true && J.detail.clips.join() === K.join() &&
  J.detail.stories.join() === [S[0], S[1], S[2], S[3]].join(), J.detail);
r = await mgr('erpStudioManualClip', [{ projectId: P, slot: 3, source: 'still' }]);
check('the clips cannot change while the join runs', r && r.error, r);
await sql`update content_studio_jobs set state = 'done', version = 1, finished_at = now() where id = ${J.id}`;
await sql`update content_studio_projects set version = 1 where id = ${P}`;
r = await mgr('erpStudioAsk', [{ projectId: P, prompt: 'আরো ভালো করুন একটু' }]);
check('the one-shot feedback refuses a manual project', r && r.error, r);

// redo ONE part: a new picture 3 -> only clip 3 needs making again -> a new join
r = await mgr('erpStudioManualPic', [{ projectId: P, scene: 3, source: 'chatgpt', note: 'রিনি জানালার পাশে' }]);
const C3b = r.id; await ready(C3b);
await mgr('erpStudioManualPlace', [{ id: C3b, slot: 3 }]);
r = await mgr('erpStudioManual', [{ id: P }]);
check('only clip 3 is stale; clip 2 sees its end picture changed (a seam); 1 and 4 untouched', r.manual.clips[2].stale && !r.manual.clips[0].stale && !r.manual.clips[3].stale &&
  r.manual.clips[1].seam && !r.manual.join.ready, r.manual.clips.map((c) => [c.stale, c.seam]));
check('the old picture 3 left its frame but stays in the project', r.manual.pics.some((x) => x.id === V3 && x.slot === null) && r.manual.frames[2].id === C3b);
r = await mgr('erpStudioManualClip', [{ projectId: P, slot: 0, source: 'still' }]);
check('"all clips" now makes only clip 3', r && r.slots.join() === '3', r);
await ready(r.ids[0], 'content/studio-manual/c3b.mp4');
r = await mgr('erpStudioManual', [{ id: P }]);
check('with the new clip 3 the join is ready again and says the clips changed', r.manual.join.ready && r.manual.join.changed && r.manual.clips[2].picId === C3b, r.manual.join);
r = await mgr('erpStudioManualJoin', [{ projectId: P, feedback: 'শেষ সিনের লেখা বড় করুন' }]);
const J2 = (await sql`select * from content_studio_jobs where id = ${r.jobId}`)[0];
check('the new join uses clips 1, 2, 4 as they were and the new clip 3', J2.detail.clips[0] === K[0] && J2.detail.clips[1] === K[1] && J2.detail.clips[3] === K[3] && J2.detail.clips[2] !== K[2] && J2.prompt === 'শেষ সিনের লেখা বড় করুন', J2.detail);
// a changed scene text marks its picture "from an older story"
await mgr('erpStudioManualScene', [{ projectId: P, scene: 1, text: 'রুমকি আয়নার সামনে, মুখ লাল, হাতে স্ক্রাবার।' }]);
r = await mgr('erpStudioManual', [{ id: P }]);
check('picture 1 now says it was made from the older scene 1; others not', r.manual.frames[0].oldStory && !r.manual.frames[1].oldStory, r.manual.frames.map((f) => f.oldStory));
check('the old scene 1 is kept (replaced, with his history)', (await row(S[0])).state === 'replaced');
check('every step is in the work log', (await sql`select count(*)::int n from content_studio_msgs where project_id = ${P}`)[0].n >= 15);

// a library picture into a new project
r = await mgr('erpStudioManualStart', [{}]);
const P2 = r.projectId;
r = await mgr('erpStudioManualUseSaved', [{ projectId: P2, picId: G2, scene: 2 }]);
check('a library picture goes into another project (same file)', r && r.id > 0 && (await row(r.id)).file_path === g.file_path && (await row(r.id)).source === 'library', r);
r = await mgr('erpStudioManualUseSaved', [{ projectId: P2, picId: V3, scene: 1 }]);
check('a picture not in the library cannot be taken', r && r.error, r);

// the PC engine: owner + the business's engine key
await sql`insert into business_secrets (business_id, key, value) values (${B}, 'BRAND_BRIDGE_KEY', 'eng-key-7') on conflict (business_id, key) do update set value = excluded.value`;
r = await mgr('erpContentStudioManual', [{ biz: B, key: 'eng-key-7', ids: [C1] }]);
check('the engine call needs the owner', r && r.error, r);
r = await owner('erpContentStudioManual', [{ biz: B, key: 'nope', ids: [C1] }]);
check('the engine call needs the right key', r && r.error, r);
await mgr('erpStudioManualScene', [{ projectId: P2, scene: 2, text: 'তানিয়া অফিস থেকে ফিরে মেকআপ তোলে।' }]);
r = await mgr('erpStudioManualPic', [{ projectId: P2, scene: 2, source: 'veo' }]);
check('a Veo picture in the second project is queued', r && r.state === 'queued', r);
const VQ = Number((await sql`select max(id) id from content_studio_manual where project_id = ${P2} and source = 'veo'`)[0].id);
r = await owner('erpContentStudioManual', [{ biz: B, key: 'eng-key-7', ids: [C1, VQ], upload: [VQ, C1] }]);
check('the engine gets links for files and an upload address only for a row still being made', r && r.files.length === 2 && r.files.find((f) => f.id === C1).url &&
  Object.keys(r.uploads).join() === String(VQ) && /\.jpg$/.test(r.uploads[VQ].path), r);

// another person and the other business
r = await owner('erpStudioManualScene', [{ projectId: P, scene: 1, text: 'মালিক অন্যের সিন বদলাতে পারেন না' }]);
check('nobody else changes his project (even the owner)', r && r.error, r);
r = await owner('erpStudioManual', [{ id: P }]);
check('the owner can read his project', r && r.manual && r.mine === false, r && r.error);
check('the other business has no manual rows', (await sql`select count(*)::int n from content_studio_manual where business_id = ${B2}`)[0].n === 0);
check('the automatic Studio is untouched: no picture or card rows', (await sql`select count(*)::int n from content_studio_pics`)[0].n === 0 && (await sql`select count(*)::int n from content_studio_cards`)[0].n === 0);

await done();
