// brand-1 (3 Nov 2026): the brand desk. The PC checks in with the bridge key and its tunnel address; the desk is open
// for 3 minutes after the last check-in; posts go to the PC's bridge with the key; a wrong key, a business that is not
// the owner's, a manager and a closed PC are refused; the key never comes back in an answer.
import { sql, FIX, owner, mgr, check, done, web } from './harness.mjs';

const B = FIX.B, B2 = FIX.B2, KEY = 'k'.repeat(40), URL = 'https://desk-test.trycloudflare.com';
await sql`insert into erp_app_flags (key, enabled) values ('branddesk', true) on conflict (key) do update set enabled = true`;

const seen = [];
web.on(/^https:\/\/desk-test\.trycloudflare\.com\//, (url, opts) => {
  seen.push({ url, key: opts.headers && opts.headers['X-Bridge-Key'], body: opts.body ? JSON.parse(opts.body) : null });
  if (opts.headers['X-Bridge-Key'] !== KEY) return { status: 401, body: { error: 'wrong key' } };
  // brand-30: the personal inbox lives in the bridge
  if (/\/inbox\?/.test(url)) return { body: { threads: [{ id: 7, kind: 'message', name: 'Kim', channel: 'email', last: 'Hello', unread: 1 }], more: false, counts: { all: 1, email: 1 }, f: (url.match(/[?&]f=([a-z]+)/) || [])[1] } };
  if (url.endsWith('/inbox/thread') || url.endsWith('/inbox/reply')) return { body: { thread: { id: 7, channel: 'email', can_reply: true }, messages: [{ id: 1, direction: 'in', text: 'Hello' }], counts: { all: 0 } } };
  if (url.endsWith('/inbox/draft')) return { body: { reply: 'Thank you, Kim.', check: 'দাম দেখুন' } };
  if (url.endsWith('/inbox/done')) return { body: { ok: true, counts: { all: 0 } } };
  // brand-31
  if (url.endsWith('/inbox/summary')) return { body: { summary: 'দাম জানতে চেয়েছেন।', next: '' } };
  if (url.endsWith('/inbox/contact')) return { body: { thread: { id: 7, channel: 'email', name: 'Kim Lee', note: 'Seoul shop' }, messages: [], counts: {} } };
  if (url.endsWith('/inbox/saved')) return { body: { saved: [{ id: 1, title: 'Price', body: 'Our price list…' }] } };
  if (url.endsWith('/inbox/audio')) return { body: { id: 3, src: 'data:audio/ogg;base64,T2dn' } };
  if (url.endsWith('/inbox/channels') || url.endsWith('/inbox/channel')) { const b = opts.body ? JSON.parse(opts.body) : {}; if (b.kind === 'email' && b.password === 'wrong-pass') return { status: 400, body: { error: 'ইমেইল সার্ভার পাসওয়ার্ড নিল না।' } }; return { body: { channels: [{ id: 2, kind: 'email', address: 'me@example.com', state: 'ok' }], no_api: [], ready: { key: true } } }; }
  if (url.endsWith('/inbox/channel/test')) return { body: { ok: false, line: 'সার্ভার পাওয়া গেল না।', channels: [] } };
  if (url.endsWith('/inbox/wa/qr')) return { body: { state: 'qr', qr: 'data:image/png;base64,AAAA' } };
  if (url.endsWith('/inbox/fb/connect')) return { body: { url: 'https://www.facebook.com/v21.0/dialog/oauth?client_id=1&state=n', redirect: 'https://social.example.com/__brand-bridge/inbox/meta/callback' } };
  if (url.endsWith('/today')) return { body: { pacer: { lines: { linkedin: { waiting: 1 } } }, posts: { posts: [] }, networks: [{ id: 'n1', platform: 'linkedin', name: 'Rahman' }] } };
  if (url.endsWith('/post')) return { body: { queued: ['a', 'b'] } };
  if (/\/media\/library(\?q=.*)?$/.test(url)) return { body: { items: [{ id: '5d23777f-eda4-40ef-9b8d-8065d7a9a896', type: 'image', name: 'a.jpg', thumb: 'data:image/webp;base64,AAAA' }], q: '' } };
  if (/\/news(\/(run|make))?$/.test(url)) return { body: { news: [{ id: 4, title: 'Korea cuts cosmetics export fees', region: 'KR', picked: true, state: 'made', analysis: { kind: 'opportunity', facts: [{ text: '5%', n: 1 }] } }], jobs: {}, last_run: null, job: url.endsWith('/run') ? 'n1' : undefined } };
  if (url.endsWith('/styles/add') || url.endsWith('/styles/set') || url.endsWith('/styles')) return { body: { profiles: [], examples: [], off: false } };
  if (url.endsWith('/li/add') || url.endsWith('/li/mark') || url.endsWith('/li/kill') || url.endsWith('/li')) return { body: { tasks: [], lane: { caps: {} } } };
  if (url.endsWith('/drafts/repick')) return { body: { job: 'mp1', waiting: [], ideas: [], jobs: {}, mjobs: {} } };
  if (url.endsWith('/media/keep')) return { body: { keep_days: 60 } };
  if (url.includes('/reels')) return { body: { reels: [], jobs: {} } };
  if (url.includes('/results?days=')) return { body: { days: Number(url.split('days=')[1]), channels: [{ platform: 'facebook', integration: 'n1', metrics: { views: { value: 12, prev: null, kind: 'flow' } }, why: null }, { platform: 'linkedin', integration: 'n2', metrics: {}, why: 'not measured' }], posts: [{ id: 1, platform: 'facebook', views: null, likes: 2 }], totals: { posts: 1, measured: 1, views: null, likes: 2 }, best: [1], by_pillar: [], not_measured: [], last_run: null } };
  // brand-plan-1 / brand-fit-1/3: plan report, plan fit, 60-day cycles, rewrite to keep the plan
  if (url.endsWith('/plan')) return { body: { window: JSON.parse(opts.body), week: [], nets: [], checks: [], held: [], cycle: { n: 1 } } };
  if (url.endsWith('/fit')) { const b = JSON.parse(opts.body); return b.id === 404 ? { status: 400, body: { error: 'ড্রাফটটা আর নেই।' } } : { body: { id: b.id, score: [4, 5], rules: [], steps: [] } }; }
  if (url.endsWith('/series')) return { body: { season: 1, series: [{ series: 'B1', name: 'পাইকারি ম্যাপ', next: 2, done: 1, eps: [{ ep: 1, state: 'gone', drafts: [] }, { ep: 2, state: 'none', drafts: [] }] }] } };
  if (url.endsWith('/ideas/voice/list')) return { body: { ideas: [{ id: 71, title: 'কোরিয়ান সানস্ক্রিন আসল-নকল', about: 'আমি একটা ভিডিও বানাতে চেয়েছিলাম', transcript: 'raw', done: false, drafts: [] }] } };
  if (url.endsWith('/ideas/voice/tick')) { const b = JSON.parse(opts.body); return { body: { ideas: [{ id: b.id, done: !!b.on, done_by: b.on ? 'owner' : null, drafts: [] }] } }; }
  if (url.endsWith('/cycles')) return { body: { cycle: { n: 1, day: 0 }, plans: { facebook: { head: ['সপ্তাহ'], rows: [] } }, next: { n: 2 } } };
  if (url.endsWith('/drafts/fix')) return { body: { job: 'fx1', fixing: ['ভাষা'] } };
  if (url.endsWith('/doc')) { const b = JSON.parse(opts.body); return b.name === 'skills/ai-video-director/SKILL.md' ? { body: { name: b.name, title: 'AI Video Director', html: '<p>x</p>' } } : { status: 400, body: { error: 'এই ফাইলটা দেখানো যায় না।' } }; }
  if (url.includes('/routine')) return { body: { slots: [], status: { level: 2, effective: 2 }, fills: {} } };
  if (url.endsWith('/media/upload')) return { body: { id: 'up9', path: 'https://social.example.com/uploads/p.jpg', type: 'image', asset: '5d23777f-eda4-40ef-9b8d-8065d7a9a896' } };
  if (url.endsWith('/drafts/idea')) return { body: { job: 'i1', waiting: [], ideas: [], jobs: {} } };
  if (url.endsWith('/media/attach')) return { body: { id: 'up1abc', path: 'https://social.example.com/uploads/a.jpg', type: 'image', name: 'a.jpg' } };
  // brand-7: the claim check and the settings in the brand core database
  if (/\/listen(\/(pull|paste|ideas|channel|handed))?$/.test(url)) return { body: { comments: [{ id: 9, platform: 'youtube_ext', author_name: 'Test Shop BD', text: 'Wholesale price for 50 pcs?', summary: 'Asks wholesale price', intent: 'wholesale_interest', lead_kind: 'wholesale_buyer', channel_title: 'Some Channel', source_ref: 'abc123' }], counts: [], channels: [], clusters: [], jobs: {}, made: 2 } };
  if (url.endsWith('/cards/make')) return { body: { job: 'c1', draft: 5, state: 'making' } };
  if (/\/cards\/\d+$/.test(url)) return { body: { draft: 5, pictures: [{ name: 'slide-01.png', src: 'data:image/png;base64,AAAA' }], hits: [], job: { state: 'done' } } };
  if (url.endsWith('/drafts/decide') && JSON.parse(opts.body).action === 'save') return { body: { saved: 5 } };   // auto-post-1
  if (url.endsWith('/drafts') || url.endsWith('/drafts/make') || url.endsWith('/drafts/decide')) return { body: { waiting: [{ id: 5, platform: 'linkedin', lang: 'en', body: 'Draft', legal_flags: [] }], ideas: [{ id: 3, title_working: 'How to tell a genuine product' }], jobs: {}, networks: [], queued: url.endsWith('/decide') ? ['q1'] : undefined } };
  if (url.endsWith('/lint')) { const t = (opts.body && JSON.parse(opts.body).text) || ''; return { body: { hits: /treats acne/i.test(t) ? [{ rule_id: 3, severity: 'block', reason: 'Health claim', match: 'treats' }] : (/#a #b #c #d/.test(t) ? [{ rule_id: 15, severity: 'warn', reason: 'More than 3 hashtags', match: '#a' }] : []) } }; }
  if (url.endsWith('/settings') || url.endsWith('/settings/weights') || url.endsWith('/settings/cadence')) return { body: { topics: [{ key: 'beauty_wholesale', label_en: 'Wholesale' }, { key: 'printing_3d', label_en: '3D' }], weights: { linkedin: { beauty_wholesale: 100 } }, cadence: [], settings: { cadence_level: 'start', public_name: 'Me', viral_ledger: [1, 2, 3], viral_prev_7: 'x', pc_media_manifest: { sha1: {} }, media_mac_deleted: ['a'] }, connectors: [] } };
  if (url.endsWith('/decide') && !url.endsWith('/drafts/decide') && ['cancel', 'back'].includes(JSON.parse(opts.body).action)) return JSON.parse(opts.body).id === 'gone-1' ? { status: 409, body: { error: 'পোস্টটা চলে গেছে, আর ফেরানো যাবে না।' } } : { body: { ok: true, draft: 5, action: JSON.parse(opts.body).action } };   // auto-post-1
  if (url.endsWith('/decide')) return { body: { ok: true } };
  if (url.endsWith('/shorts')) return { body: { jobs: { '18181596-5276-4153-9412-2f441efac82b': { state: 'making' } } } };
  if (/\/videos(\?q=.*)?$/.test(url)) return { body: { videos: [{ id: 'v1', name: 'clip01.mp4', duration: 2800, thumb: 'data:image/webp;base64,AAAA' }], q: decodeURIComponent((url.split('q=')[1] || '')) } };
  if (url.endsWith('/people')) return { body: { people: [{ id: 'p1', name: 'Kim Supplier', email: 'kim@example.com', phone: '', job: 'Export manager', audience: 'supplier', about: 'k-beauty', source: 'LinkedIn post' }] } };
  if (/\/notes\?/.test(url)) return { body: { notes: [{ id: 'n1', kind: 'call', at: '2026-11-11T03:00:00Z', tags: ['journal', 'call'], text: 'Kim will ship 500 tubes on Wednesday' }], more: 0, openTasks: [{ id: 3, title: 'Send price list', due: 0 }], q: decodeURIComponent(url.split('q=')[1] || '') } };
  if (url.endsWith('/ideas') || url.endsWith('/ideas/board')) return { body: { ideas: [{ id: 'abcd1234', content: 'Why I started', at: '2026-11-03T00:00:00Z', tags: [] }] } };
  if (/\/board(\/(card|move|done))?$/.test(url)) return { body: { columns: [{ id: 1, title: 'Idea', cards: [{ id: 7, title: 'Why I started', tags: ['story'] }] }, { id: 2, title: 'Script', cards: [] }] } };
  if (/\/(critiques|critique|critique\/apply|lessons\/set|lessons\/study)$/.test(url)) return { body: { critiques: [{ id: 1, target: 'draft', target_id: '5', critique: 'Too long', state: 'writing' }], lessons: [{ id: 2, lesson_bn: 'ছোট লিখুন', active: true, n: 1 }], unstudied: 1, total: 1, jobs: {}, items: [{ id: 1, state: 'writing' }], drafts: url.endsWith('/apply') ? { waiting: [{ id: 5, body: 'New' }] } : undefined } };
  // brand-29: websites and business links live on the bridge only
  if (/\/(sites|sites\/run|businesses)$/.test(url)) return { body: { sites: [{ id: 1, name: 'Costareen', url: 'https://costareen.com', up: true, ms: 500, ssl_days: 38, speed: null, speed_why: 'quota', broken: 0, visitors: { state: 'no_login' } }], businesses: [{ id: 1, name: 'Costareen', erp_url: 'https://erp.costareen.com', note: '' }], job: { state: url.endsWith('/run') ? 'running' : 'idle' }, umami: { state: 'no_login' } } };
  return { status: 404, body: {} };
});

// 1. before set-up: closed, no key
let r = await owner('erpBrandDesk', []);
check('desk starts closed without a key', r.ok && r.result.online === false && r.result.keySet === false, r);
r = await mgr('erpBrandDesk', []);
check('a manager is refused', !r.ok, r);
r = await owner('erpBrandDeskSetup', [{ key: 'short' }]);
check('a short key is refused', !r.ok, r);
r = await owner('erpBrandDeskSetup', [{ key: KEY }]);
check('the key is saved and never returned', r.ok && r.result.keySet === true && !JSON.stringify(r.result).includes(KEY), r);
r = await owner('erpBusinesses', []);
check('set-up marks the business as a brand desk', r.ok && r.result.businesses.find((b) => b.id === B).kind === 'brand', r.result && r.result.businesses);
check('the other business keeps no kind', r.ok && !(r.result.businesses.find((b) => b.id === B2) || {}).kind, r.result && r.result.businesses);

// 2. the PC checks in
r = await owner('erpBrandDeskHello', [{ biz: B, url: URL, key: 'wrong'.repeat(5) }]);
check('a wrong bridge key cannot check in', !r.ok && /Wrong bridge key/.test(r.error), r);
r = await owner('erpBrandDeskHello', [{ biz: B, url: 'http://plain.test', key: KEY }]);
check('a plain http address is refused', !r.ok, r);
r = await owner('erpBrandDeskHello', [{ biz: '00000000-0000-0000-0000-000000000000', url: URL, key: KEY }]);
check('a business that is not his is refused', !r.ok && /not yours/.test(r.error), r);
r = await owner('erpBrandDeskHello', [{ biz: B, url: URL + '/', key: KEY }]);
check('the PC checks in', r.ok, r);

// 3. open: today's lines come from the PC
r = await owner('erpBrandDesk', []);
check('the desk is open with the PC\'s day', r.ok && r.result.online && r.result.today && r.result.today.networks[0].id === 'n1', r);
check('the bridge got the key in the header', seen.length && seen[seen.length - 1].key === KEY, seen);

// 4. a post goes to the bridge
r = await owner('erpBrandDeskPost', [{ networks: [], content: 'x' }]);
check('no network is refused', !r.ok, r);
r = await owner('erpBrandDeskPost', [{ networks: [{ id: 'n1', platform: 'linkedin' }], content: '  ' }]);
check('an empty post is refused', !r.ok, r);
r = await owner('erpBrandDeskPost', [{ networks: [{ id: 'n1', platform: 'linkedin' }, { id: 'n2', platform: 'x' }], content: 'Hello', urgent: true }]);
const sent = seen.filter((s) => s.url.endsWith('/post')).pop();
check('the post is queued on the PC', r.ok && r.result.queued === 2 && sent.body.networks.length === 2 && sent.body.urgent === true, r);
// 4a. brand-7: the claim check stops a blocked post before it is queued; warnings do not stop it
const before = seen.filter((x) => x.url.endsWith('/post')).length;
r = await owner('erpBrandDeskPost', [{ networks: [{ id: 'n1', platform: 'linkedin' }], content: 'This serum treats acne fast' }]);
check('a post the claim check blocks is refused and not queued', !r.ok && /দাবি-যাচাই/.test(r.error) && seen.filter((x) => x.url.endsWith('/post')).length === before, r);
r = await owner('erpBrandDeskPost', [{ networks: [{ id: 'n1', platform: 'linkedin' }], content: 'Sourcing day #a #b #c #d' }]);
check('a warning alone does not stop the post', r.ok && r.result.queued === 2, r);
r = await owner('erpBrandDeskLint', [{ text: 'treats acne' }]);
check('the claim check answers on its own', r.ok && r.result.hits[0].severity === 'block', r);
r = await owner('erpBrandDeskLint', [{ text: '' }]);
check('an empty text has nothing to check', r.ok && r.result.hits.length === 0, r);
r = await owner('erpBrandDeskSettings', []);
check('the rules come from the brand database', r.ok && r.result.weights.linkedin.beauty_wholesale === 100, r);
// perf-1: the Mac's own working ledgers stay on the Mac; what the screens read still comes
check('the Mac-only ledgers are not sent to the page', r.ok && r.result.settings.cadence_level === 'start' && r.result.settings.public_name === 'Me' &&
  !('viral_ledger' in r.result.settings) && !('viral_prev_7' in r.result.settings) && !('pc_media_manifest' in r.result.settings) && !('media_mac_deleted' in r.result.settings), r);
r = await owner('erpBrandDeskWeights', [{ platform: 'facebook', weights: { beauty_wholesale: 70, printing_3d: 20 } }]);
check('a mix that does not add up to 100 is refused', !r.ok && /মিলে ৯০ হলো/.test(r.error), r);
r = await owner('erpBrandDeskWeights', [{ platform: 'facebook', weights: { beauty_wholesale: 75.5, printing_3d: 24.5 } }]);
check('shares must be whole numbers', !r.ok, r);
r = await owner('erpBrandDeskWeights', [{ platform: 'facebook', weights: { 'bad key!': 100 } }]);
check('a strange topic name is refused', !r.ok, r);
r = await owner('erpBrandDeskWeights', [{ platform: 'facebook', weights: { beauty_wholesale: 75, printing_3d: 25 } }]);
const wsent = seen.filter((x) => x.url.endsWith('/settings/weights')).pop();
check('a good mix goes to the brand database', r.ok && wsent && wsent.body.platform === 'facebook' && wsent.body.weights.printing_3d === 25, wsent);
r = await owner('erpBrandDeskCadence', [{ level: 'max' }]);
check('only start or scale', !r.ok, r);
r = await owner('erpBrandDeskCadence', [{ level: 'scale' }]);
check('the posting level changes', r.ok && seen.filter((x) => x.url.endsWith('/settings/cadence')).pop().body.level === 'scale', r);
r = await mgr('erpBrandDeskSettings', []);
check('a manager does not see the rules', !r.ok, r);
r = await mgr('erpBrandDeskWeights', [{ platform: 'facebook', weights: { beauty_wholesale: 100 } }]);
check('a manager cannot change the mix', !r.ok, r);

// 4a2. brand-8: drafts from the idea bank; nothing goes out without an approval naming the account
r = await owner('erpBrandDeskDrafts', []);
check('drafts waiting come from the brand database', r.ok && r.result.waiting[0].id === 5, r);
r = await owner('erpBrandDeskMakeDrafts', [{}]);
check('no idea and no text is refused', !r.ok, r);
r = await owner('erpBrandDeskMakeDrafts', [{ idea_id: 3, platforms: ['LinkedIn', 'facebook', 'myspace', 'facebook'] }]);
const mk = seen.filter((x) => x.url.endsWith('/drafts/make')).pop();
check('drafts are asked for known platforms only, once each', r.ok && mk.body.idea_id === 3 && mk.body.platforms.join() === 'linkedin,facebook', mk && mk.body);
r = await owner('erpBrandDeskMakeDrafts', [{ text: 'Why I ask for the purchase invoice', topic: 'beauty_proof' }]);
check('a new idea in words goes with its topic', r.ok && seen.filter((x) => x.url.endsWith('/drafts/make')).pop().body.topic === 'beauty_proof', r);
r = await owner('erpBrandDeskMakeDrafts', [{ idea_id: 3, platforms: ['facebook'], answers: 'Gangnam shop, a cream with no batch code' }]);
check('answers without the draft to rewrite are refused', !r.ok && /ড্রাফট/.test(r.error), r);
r = await owner('erpBrandDeskMakeDrafts', [{ idea_id: 3, platforms: ['facebook'], answers: 'Gangnam shop, a cream with no batch code', redo: 15 }]);
const mk2 = seen.filter((x) => x.url.endsWith('/drafts/make')).pop();
check('his answers go to the writer with the draft to rewrite', r.ok && mk2.body.redo === 15 && /Gangnam/.test(mk2.body.answers), mk2 && mk2.body);
r = await owner('erpBrandDeskDraftDecide', [{ id: 5, action: 'approve', networks: [] }]);
check('approve without an account is refused', !r.ok && /অ্যাকাউন্ট/.test(r.error), r);
r = await owner('erpBrandDeskDraftDecide', [{ id: 5, action: 'publish' }]);
check('only approve or reject', !r.ok, r);
r = await owner('erpBrandDeskDraftDecide', [{ id: 5, action: 'approve', networks: [{ id: 'n1', platform: 'linkedin' }], body: 'Edited text' }]);
const dc = seen.filter((x) => x.url.endsWith('/drafts/decide')).pop();
check('an approval carries the account and the edited text', r.ok && dc.body.networks[0].id === 'n1' && dc.body.body === 'Edited text', dc && dc.body);
r = await owner('erpBrandDeskDraftDecide', [{ id: 5, action: 'manual', url: 'ftp://x' }]);
check('posted by hand: a strange link is refused', !r.ok && /https/.test(r.error), r);
r = await owner('erpBrandDeskDraftDecide', [{ id: 5, action: 'manual', url: 'https://facebook.com/rahman/posts/1', body: 'As posted' }]);
const man = seen.filter((x) => x.url.endsWith('/drafts/decide')).pop();
check('posted by hand needs no account and keeps the link', r.ok && man.body.action === 'manual' && !man.body.networks && man.body.url.includes('facebook.com'), man && man.body);
r = await owner('erpBrandDeskMakeCards', [{ draft_id: 'x' }]);
check('pictures need a draft', !r.ok, r);
r = await owner('erpBrandDeskMakeCards', [{ draft_id: 5 }]);
check('pictures are asked for a draft', r.ok && seen.filter((x) => x.url.endsWith('/cards/make')).pop().body.draft_id === 5, r);
r = await owner('erpBrandDeskCards', [{ draft_id: 5 }]);
check('the pictures come back', r.ok && r.result.pictures[0].name === 'slide-01.png' && /\/cards\/5$/.test(seen[seen.length - 1].url), r);
r = await mgr('erpBrandDeskMakeCards', [{ draft_id: 5 }]);
check('a manager cannot make pictures', !r.ok, r);
r = await mgr('erpBrandDeskMakeDrafts', [{ idea_id: 3 }]);
check('a manager cannot ask for drafts', !r.ok, r);

r = await owner('erpBrandDeskDecide', [{ id: 'a', action: 'fire' }]);
check('a strange answer is refused', !r.ok, r);
r = await owner('erpBrandDeskDecide', [{ id: 'a', action: 'drop' }]);
check('a late post can be dropped', r.ok, r);
// auto-post-1: posts go without an approval; one that has not gone yet can be rejected or brought back
r = await owner('erpBrandDeskDecide', [{ id: 'q-1', action: 'cancel' }]);
check('a post still in the line can be rejected, with its draft number for undo', r.ok && r.result.out.draft === 5, r);
r = await owner('erpBrandDeskDecide', [{ id: 'q-1', action: 'back' }]);
check('a post still in the line comes back for a change', r.ok && r.result.out.draft === 5 && seen.filter((x) => x.url.endsWith('/decide')).pop().body.action === 'back', r);
r = await owner('erpBrandDeskDecide', [{ id: 'gone-1', action: 'cancel' }]);
check('a post that already went says so', !r.ok && /চলে গেছে/.test(r.error), r);
r = await mgr('erpBrandDeskDecide', [{ id: 'q-1', action: 'cancel' }]);
check('a manager cannot take the owner\'s post out', !r.ok, r);
r = await owner('erpBrandDeskDraftDecide', [{ id: 5, action: 'save', body: 'Changed words', media: [{ id: 'm1', path: 'https://x.example/a.png', type: 'image' }, { id: 'bad', path: 'http://no' }], at: '2027-01-02T07:30:00Z' }]);
const sv = seen.filter((x) => x.url.endsWith('/drafts/decide')).pop();
check('a change is kept without an approval', r.ok && sv.body.action === 'save' && sv.body.body === 'Changed words' && sv.body.media.length === 1 && sv.body.at === '2027-01-02T07:30:00.000Z', { r, sv });
r = await owner('erpBrandDeskDraftDecide', [{ id: 5, action: 'save' }]);
check('an empty change is refused', !r.ok, r);

// 4b. the content board (brand-2)
r = await owner('erpBrandDeskBoard', []);
check('the board comes from the PC', r.ok && r.result.board.columns[0].cards[0].id === 7 && r.result.pillars.length === 5, r);
r = await owner('erpBrandDeskCard', [{ title: '' }]);
check('a card without a title is refused', !r.ok, r);
r = await owner('erpBrandDeskCard', [{ title: 'Why I started Costareen', tags: ['Story', 'customer', ''], column: 1 }]);
const card = seen.filter((x) => x.url.endsWith('/board/card')).pop();
check('a card goes to the PC with clean tags', r.ok && card.body.tags.join() === 'story,customer' && card.body.column === 1, card && card.body);
r = await owner('erpBrandDeskMove', [{ id: 'x', column: 2 }]);
check('a move without a card is refused', !r.ok, r);
r = await owner('erpBrandDeskMove', [{ id: 7, column: 2 }]);
check('a card moves', r.ok && seen.filter((x) => x.url.endsWith('/board/move')).pop().body.column === 2, r);
r = await mgr('erpBrandDeskBoard', []);
check('a manager does not see the board', !r.ok, r);

// 4c. the idea bank (brand-3)
r = await owner('erpBrandDeskIdeas', []);
check('the ideas come from the PC', r.ok && r.result.ideas[0].id === 'abcd1234', r);
// 4c2. journal + call notes for the AI (notes-1)
r = await owner('erpBrandDeskNotes', [{ q: 'Kim ship', kind: 'call', days: 9999 }]);
const nu = seen.filter((x) => /\/notes\?/.test(x.url)).pop();
check('notes come from the PC, days capped at 365, words passed', r.ok && r.result.notes[0].text.includes('500 tubes') && /days=365/.test(nu.url) && /kind=call/.test(nu.url) && /q=Kim%20ship/.test(nu.url), { r, nu });
r = await owner('erpBrandDeskNotes', [{ kind: 'weird' }]);
check('an unknown kind reads all notes', r.ok && /kind=all/.test(seen.filter((x) => /\/notes\?/.test(x.url)).pop().url), r);
r = await mgr('erpBrandDeskNotes', [{}]);
check('a manager cannot read the owner notes', !r.ok, r);
r = await owner('erpBrandDeskIdea', [{ content: ' ' }]);
check('an empty idea is refused', !r.ok, r);
r = await owner('erpBrandDeskIdea', [{ content: 'Show the warehouse' }]);
check('an idea goes to the PC', r.ok && seen.filter((x) => x.url.endsWith('/ideas') && x.body).pop().body.content === 'Show the warehouse', r);
r = await owner('erpBrandDeskIdeaToBoard', [{ id: '../../x' }]);
check('a strange idea id is refused', !r.ok, r);
r = await owner('erpBrandDeskIdeaToBoard', [{ id: 'abcd1234' }]);
check('an idea becomes a card', r.ok && seen.filter((x) => x.url.endsWith('/ideas/board')).pop().body.id === 'abcd1234', r);

// 4d. people (brand-4) - B is the brand desk now, so the owner gets a shop to hand people to
r = await owner('erpCreateBusiness', [{ name: 'Brand Test Shop' }]);
check('the owner has a shop beside the brand desk', r.ok, r);
await owner('erpSetBusiness', [B]);
r = await owner('erpBrandDeskPeople', []);
check('the people come from the PC with the businesses to hand them to', r.ok && r.result.people[0].id === 'p1' && r.result.businesses.length >= 1, r);
const targets = r.ok ? r.result.businesses : [];
r = await owner('erpBrandDeskPerson', [{ name: '' }]);
check('a person without a name is refused', !r.ok, r);
r = await owner('erpBrandDeskPerson', [{ name: 'Lee', email: 'not-mail' }]);
check('a broken e-mail is refused', !r.ok, r);
r = await owner('erpBrandDeskPerson', [{ name: 'Lee Brand', audience: 'brand', source: 'YouTube video' }]);
check('a person goes to the PC', r.ok && seen.filter((x) => x.url.endsWith('/people') && x.body).pop().body.audience === 'brand', r);
r = await owner('erpBrandDeskToLeads', [{ id: 'p1', business: '00000000-0000-0000-0000-000000000000' }]);
check('a business that is not his is refused', !r.ok, r);
const tgt = targets.find((b) => b.name === 'Brand Test Shop');
check('the brand desk itself is not a place for leads', !targets.some((b) => b.id === B), targets);
r = await owner('erpBrandDeskToLeads', [{ id: 'p1', business: tgt.id }]);
const lead = await sql`select kind, name, email, note from inbox_leads where business_id = ${tgt.id} and source_ref = 'branddesk:p1'`;
check('the person becomes a supplier lead of that business', r.ok && r.result.added && lead.length === 1 && lead[0].kind === 'supplier' && /LinkedIn post/.test(lead[0].note), lead);
r = await owner('erpBrandDeskToLeads', [{ id: 'p1', business: tgt.id }]);
check('handing the same person twice adds nothing', r.ok && r.result.added === false, r);
// brand-21: pictures
r = await owner('erpBrandDeskDraftRepick', [{ id: 0 }]);
check('another picture without a draft is refused', !r.ok, r);
r = await owner('erpBrandDeskDraftRepick', [{ id: 7, exclude: ['5d23777f-eda4-40ef-9b8d-8065d7a9a896', '../etc/passwd', 12] }]);
const rpk = seen.filter((x) => x.url.endsWith('/drafts/repick')).pop();
check('only real album ids are passed as pictures to skip', r.ok && rpk.body.exclude.length === 1 && rpk.body.id === 7, rpk && rpk.body);
r = await owner('erpBrandDeskMediaKeep', [{ days: 7 }]);
check('a keep time that is not on the list is refused', !r.ok, r);
r = await owner('erpBrandDeskMediaKeep', [{ days: 60 }]);
check('the keep time can be changed', r.ok && r.result.keep_days === 60, r);
// brand-20: news Reels
r = await owner('erpBrandDeskReelScript', [{ news_id: 0 }]);
check('a Reel script without a news story is refused', !r.ok, r);
r = await owner('erpBrandDeskReelVoice', [{ id: 1, type: 'image/png', data: 'AAAA' }]);
check('a voice upload that is not audio is refused', !r.ok, r);
r = await owner('erpBrandDeskReelVoice', [{ id: 1, type: 'audio/mp4', data: 'not base64!' }]);
check('a broken voice recording is refused', !r.ok, r);
r = await owner('erpBrandDeskReelVoice', [{ id: 1, type: 'audio/mp4; codecs=mp4a', data: 'AAAA' }]);
const rv = seen.filter((x) => x.url.endsWith('/reels/voice')).pop();
check('his voice goes to the bridge', r.ok && rv.body.type === 'audio/mp4' && rv.body.id === 1, rv && rv.body);
r = await owner('erpBrandDeskReelDrafts', [{ id: 1, platforms: ['linkedin', 'myspace'] }]);
check('a Reel cannot go to a network that takes no Reels', !r.ok, r);
r = await owner('erpBrandDeskReelDrafts', [{ id: 1, platforms: ['facebook', 'tiktok', 'myspace'] }]);
const rdr = seen.filter((x) => x.url.endsWith('/reels/drafts')).pop();
check('a Reel goes to the drafts of the networks picked', r.ok && rdr.body.platforms.join() === 'facebook,tiktok', rdr && rdr.body);
r = await mgr('erpBrandDeskReelRender', [{ id: 1 }]);
check('staff cannot make a Reel', !r.ok, r);
// brand-19: the routine
r = await owner('erpBrandDeskRoutineSlot', [{ dow: 7, at: '09:30', platform: 'facebook', format: 'text' }]);
check('a routine slot on a day that does not exist is refused', !r.ok, r);
r = await owner('erpBrandDeskRoutineSlot', [{ dow: 1, at: '9.30', platform: 'facebook', format: 'text' }]);
check('a routine time that is not HH:MM is refused', !r.ok, r);
r = await owner('erpBrandDeskRoutineSlot', [{ dow: 1, at: '09:30', platform: 'myspace', format: 'text' }]);
check('a routine slot on an unknown network is refused', !r.ok, r);
r = await owner('erpBrandDeskRoutineSlot', [{ dow: 1, at: '09:30', platform: 'facebook', format: 'text', pillar: 'teach', face: false, level: 2 }]);
const rs = seen.filter((x) => x.url.endsWith('/routine/slot')).pop();
check('a new routine slot goes to the bridge', r.ok && rs.body.dow === 1 && rs.body.at === '09:30' && rs.body.pillar === 'teach' && rs.body.id === undefined, rs && rs.body);
r = await owner('erpBrandDeskRoutineLevel', [{ level: 5 }]);
check('a plan that is not light, medium or full is refused', !r.ok, r);
r = await owner('erpBrandDeskRoutineLevel', [{ level: 3 }]);
check('the plan can be raised', r.ok, r);
r = await mgr('erpBrandDeskRoutineSlot', [{ dow: 1, at: '09:30', platform: 'facebook', format: 'text' }]);
check('staff cannot change the routine', !r.ok, r);
// brand-25: waiting drafts take their slots; the fill button; the results dashboard
r = await owner('erpBrandDeskRoutinePlace', []);
check('placing the waiting drafts goes to the bridge', r.ok && seen.some((x) => x.url.endsWith('/routine/place')), r);
r = await owner('erpBrandDeskRoutineFill', []);
check('filling the empty slots goes to the bridge as a write', r.ok && seen.some((x) => x.url.endsWith('/routine/fill') && x.body), r);
r = await mgr('erpBrandDeskRoutineFill', []);
check('staff cannot fill the routine', !r.ok, r);
r = await owner('erpBrandDeskResults', [{ days: 14 }]);
check('a results period that is not 7, 30 or 90 days is refused', !r.ok, r);
r = await owner('erpBrandDeskResults', [{ days: 90 }]);
const rr = seen.filter((x) => x.url.includes('/results?days=')).pop();
check('the results of 90 days are read from the bridge', r.ok && rr.url.endsWith('days=90') && !rr.body && r.result.days === 90, r);
check('a missing number stays empty, never 0', r.ok && r.result.posts[0].views === null && r.result.totals.views === null, r.result);
r = await owner('erpBrandDeskResults', []);
check('results default to 30 days', r.ok && r.result.days === 30, r);
r = await mgr('erpBrandDeskResults', [{ days: 7 }]);
check('staff cannot read the results', !r.ok, r);
// brand-17: Train + LinkedIn lane
r = await owner('erpBrandDeskStyleAdd', [{ text: 'too short' }]);
check('a too-short style piece is refused', !r.ok, r);
r = await owner('erpBrandDeskStyleAdd', [{ text: 'x'.repeat(120), reactions: 'many' }]);
check('a non-number reaction count is refused', !r.ok, r);
r = await owner('erpBrandDeskStyleAdd', [{ text: 'x'.repeat(120), reactions: '4100', platform: 'facebook', url: 'https://facebook.com/p/1' }]);
const sa = seen.filter((x) => x.url.endsWith('/styles/add')).pop();
check('a style piece with its numbers goes to the bridge', r.ok && sa.body.reactions === 4100 && sa.body.platform === 'facebook', sa && sa.body);
r = await owner('erpBrandDeskStyleSet', [{ id: 3, platform: 'myspace', on: true }]);
check('a style on an unknown network is refused', !r.ok, r);
r = await owner('erpBrandDeskStyleSet', [{ off: true }]);
check('the all-off switch goes through', r.ok, r);
r = await owner('erpBrandDeskStyleCreator', [{ url: 'https://evil.example.com/x', platform: 'facebook' }]);
check('a creator link that is not Facebook/LinkedIn is refused', !r.ok, r);
r = await owner('erpBrandDeskLiAdd', [{ kind: 'like', context: 'x' }]);
check('an unknown LinkedIn kind is refused', !r.ok, r);
r = await owner('erpBrandDeskLiAdd', [{ kind: 'comment', url: 'https://evil.example.com/p', context: 'x' }]);
check('a non-LinkedIn link is refused', !r.ok, r);
r = await owner('erpBrandDeskLiAdd', [{ kind: 'comment', url: 'https://www.linkedin.com/feed/update/urn:li:activity:1', context: 'Their post text' }]);
check('a LinkedIn comment request goes to the bridge', r.ok, r);
r = await owner('erpBrandDeskLiMark', [{ id: 4, state: 'posted-everywhere' }]);
check('an unknown LinkedIn step is refused', !r.ok, r);
r = await owner('erpBrandDeskLiKill', [{ on: true }]);
const lk = seen.filter((x) => x.url.endsWith('/li/kill')).pop();
check('the LinkedIn kill switch goes to the bridge', r.ok && lk.body.on === true, lk && lk.body);
// brand-27: his critiques and the lessons learned from them
r = await owner('erpBrandDeskCritiques', []);
const crr = seen.filter((x) => x.url.endsWith('/critiques')).pop();
check('the critiques and lessons are read from the bridge', r.ok && crr && !crr.body && r.result.lessons[0].id === 2, r);
r = await owner('erpBrandDeskCritique', [{ target: 'tweet', id: 5, text: 'Too long' }]);
check('a critique on an unknown kind of writing is refused', !r.ok, r);
r = await owner('erpBrandDeskCritique', [{ target: 'draft', id: '../5', text: 'Too long' }]);
check('a critique with a strange id is refused', !r.ok, r);
r = await owner('erpBrandDeskCritique', [{ target: 'draft', id: 5, text: ' ' }]);
check('an empty critique is refused', !r.ok, r);
r = await owner('erpBrandDeskCritique', [{ target: 'draft', id: 5, text: 'x'.repeat(2001) }]);
check('a very long critique is refused', !r.ok, r);
r = await owner('erpBrandDeskCritique', [{ target: 'li', id: 4, text: 'Too polite', media: { id: 'up1abc', path: 'https://social.example.com/uploads/a.jpg' } }]);
check('a LinkedIn comment cannot carry a photo', !r.ok, r);
r = await owner('erpBrandDeskCritique', [{ target: 'draft', id: 5, text: 'This photo fits better', media: { id: 'up1abc', path: 'http://evil.example.com/a.jpg' } }]);
check('a comment photo that is not a Postiz upload is refused', !r.ok, r);
r = await owner('erpBrandDeskCritique', [{ target: 'draft', id: 5, text: 'This photo fits better', media: { id: 'up1abc', path: 'https://social.example.com/uploads/a.jpg', type: 'image', asset: 'not-an-asset!' } }]);
check('a comment photo with a strange album id is refused', !r.ok, r);
r = await owner('erpBrandDeskCritique', [{ target: 'draft', id: 5, text: 'This photo fits better', media: { id: 'up1abc', path: 'https://social.example.com/uploads/a.jpg', type: 'image', name: 'a.jpg', asset: '5d23777f-eda4-40ef-9b8d-8065d7a9a896' } }]);
const crm = seen.filter((x) => x.url.endsWith('/critique')).pop();
check('a comment with his photo goes to the bridge and the thread comes back', r.ok && crm.body.media.path === 'https://social.example.com/uploads/a.jpg' && crm.body.media.asset.length === 36 && r.result.items[0].state === 'writing', crm && crm.body);
r = await owner('erpBrandDeskCritique', [{ retry: 'x' }]);
check('a retry without a comment id is refused', !r.ok, r);
r = await owner('erpBrandDeskCritique', [{ retry: 1 }]);
check('a retry of a failed reply goes to the bridge', r.ok && seen.filter((x) => x.url.endsWith('/critique')).pop().body.retry === 1, r);
r = await owner('erpBrandDeskCritique', [{ target: 'idea', id: 'photo', text: 'Use my own words more' }]);
check('a general note on the photo card is accepted', r.ok, r);
r = await owner('erpBrandDeskCritique', [{ target: 'draft', id: 5, text: 'Start with the shop, not Seoul' }]);
const cr = seen.filter((x) => x.url.endsWith('/critique')).pop();
check('a draft comment goes to the bridge without a photo', r.ok && cr.body.target === 'draft' && cr.body.id === '5' && !cr.body.media && !('rewrite' in cr.body), cr && cr.body);
r = await owner('erpBrandDeskCritiqueApply', [{ id: 'x' }]);
check('keeping a rewrite needs a comment id', !r.ok, r);
r = await owner('erpBrandDeskCritiqueApply', [{ id: 1 }]);
check('keeping a rewrite goes to the bridge and the drafts come back', r.ok && seen.filter((x) => x.url.endsWith('/critique/apply')).pop().body.id === 1 && r.result.drafts.waiting[0].body === 'New', r);
r = await mgr('erpBrandDeskCritiqueApply', [{ id: 1 }]);
check('staff cannot keep a rewrite', !r.ok, r);
r = await owner('erpBrandDeskLessonSet', [{ id: 2, text: 'ছোট' }]);
check('a too-short reworded lesson is refused', !r.ok, r);
r = await owner('erpBrandDeskLessonSet', [{ id: 2, text: 'ছবির জিনিস না লিখে গল্পটা লিখুন' }]);
check('a lesson can be reworded in his words', r.ok && seen.filter((x) => x.url.endsWith('/lessons/set')).pop().body.text.length > 4, r);
r = await owner('erpBrandDeskLessonSet', [{ id: 'x', active: false }]);
check('a lesson switch without an id is refused', !r.ok, r);
r = await owner('erpBrandDeskLessonSet', [{ id: 2, active: false }]);
const ls = seen.filter((x) => x.url.endsWith('/lessons/set')).pop();
check('a lesson is switched off on the bridge', r.ok && ls.body.id === 2 && ls.body.active === false, ls && ls.body);
r = await owner('erpBrandDeskStudy', []);
check('learning now goes to the bridge as a write', r.ok && seen.some((x) => x.url.endsWith('/lessons/study') && x.body), r);
r = await mgr('erpBrandDeskCritique', [{ target: 'draft', id: 5, text: 'Too long' }]);
check('staff cannot write a critique', !r.ok, r);
r = await mgr('erpBrandDeskCritiques', []);
check('staff cannot read the critiques', !r.ok, r);
// brand-16: the two universal idea cards
r = await owner('erpBrandDeskUpload', [{ name: 'a.mp4', type: 'video/mp4', data: 'AAAA' }]);
check('a video upload is refused (videos go through the Immich app)', !r.ok, r);
r = await owner('erpBrandDeskUpload', [{ name: 'a.jpg', type: 'image/jpeg', data: 'not base64!' }]);
check('a broken photo is refused', !r.ok, r);
r = await owner('erpBrandDeskUpload', [{ name: 'a.jpg', type: 'image/jpeg', data: 'AAAA' }]);
check('a photo goes to the Brand album and Postiz', r.ok && r.result.id === 'up9', r);
r = await owner('erpBrandDeskIdeaPost', [{ text: '', platforms: ['facebook'] }]);
check('an empty idea is refused', !r.ok, r);
r = await owner('erpBrandDeskIdeaPost', [{ text: 'Went to Olive Young HQ', platforms: [] }]);
check('an idea without networks is refused', !r.ok, r);
r = await owner('erpBrandDeskIdeaPost', [{ text: 'Went to Olive Young HQ', platforms: ['facebook', 'tiktok', 'myspace'], at: '2020-01-01T00:00:00Z' }]);
check('a time in the past is refused', !r.ok && /সামনের/.test(r.error), r);
r = await owner('erpBrandDeskIdeaPost', [{ text: 'Went to Olive Young HQ', platforms: ['facebook', 'tiktok', 'myspace'], media: { id: 'up1abc', path: 'https://social.example.com/uploads/p.jpg', type: 'image', asset: '5d23777f-eda4-40ef-9b8d-8065d7a9a896' }, deep: true }]);
const ip = seen.filter((x) => x.url.endsWith('/drafts/idea')).pop();
check('the idea, its photo and the known networks go to the writer', r.ok && ip.body.platforms.join() === 'facebook,tiktok' && ip.body.media.path.startsWith('https://') && ip.body.deep === true, ip && ip.body);
r = await owner('erpBrandDeskIdeaPost', [{ text: 'x', platforms: ['facebook'], media: { id: 'up9', path: 'http://bad' } }]);
check('a photo link that is not https is refused', !r.ok, r);
// brand-15: trade news -> posts
r = await owner('erpBrandDeskNews', [{}]);
check('the trade news comes from the bridge', r.ok && r.result.news[0].region === 'KR', r);
r = await owner('erpBrandDeskNewsRun', [{}]);
check('reading the news now is passed on', r.ok && r.result.job === 'n1', r);
r = await owner('erpBrandDeskNewsMake', [{ id: 'x' }]);
check('a news story without an id is refused', !r.ok, r);
r = await owner('erpBrandDeskNewsMake', [{ id: 4 }]);
check('posts for one story are asked for by id', r.ok && seen.filter((x) => x.url.endsWith('/news/make')).pop().body.id === 4, r);
r = await mgr('erpBrandDeskNews', [{}]);
check('a manager cannot read the brand desk news', !r.ok, r);
// brand-13: a photo/video from the Brand album rides on a post
r = await owner('erpBrandDeskMedia', [{}]);
check('the Brand album comes from the PC', r.ok && r.result.items[0].type === 'image', r);
r = await owner('erpBrandDeskAttach', [{ asset_id: '../../etc' }]);
check('a strange asset id is refused', !r.ok, r);
r = await owner('erpBrandDeskAttach', [{ asset_id: '5d23777f-eda4-40ef-9b8d-8065d7a9a896' }]);
check('an asset is sent on to Postiz', r.ok && r.result.id === 'up1abc', r);
r = await owner('erpBrandDeskPost', [{ networks: [{ id: 'n1', platform: 'linkedin' }], content: 'With a picture', media: [{ id: 'up1abc', path: 'http://not-https/a.jpg' }] }]);
check('a media link that is not https is refused', !r.ok, r);
r = await owner('erpBrandDeskPost', [{ networks: [{ id: 'n1', platform: 'linkedin' }], content: 'With a picture', media: [{ id: 'up1abc', path: 'https://social.example.com/uploads/a.jpg', extra: 'x' }] }]);
const pm = seen.filter((x) => x.url.endsWith('/post')).pop();
check('the media goes to the PC, cleaned', r.ok && pm.body.media.length === 1 && pm.body.media[0].path.startsWith('https://') && pm.body.media[0].extra === undefined, pm && pm.body);
r = await mgr('erpBrandDeskAttach', [{ asset_id: '5d23777f-eda4-40ef-9b8d-8065d7a9a896' }]);
check('a manager cannot attach media', !r.ok, r);
r = await owner('erpBrandDeskAddLead', [{ business: tgt.id, name: '' }]);
check('a lead without a name is refused', !r.ok, r);
r = await owner('erpBrandDeskAddLead', [{ business: B, name: 'Shop X' }]);
check('the brand desk itself cannot take a typed lead', !r.ok, r);
r = await owner('erpBrandDeskAddLead', [{ business: tgt.id, name: 'Shop X Dhaka', phone: '01711000111', kind: 'customer', want: '50 sunscreens', source: 'Facebook comment' }]);
const typed = await sql`select kind, want, note from inbox_leads where business_id = ${tgt.id} and name = 'Shop X Dhaka'`;
check('a typed person becomes a customer lead of that business', r.ok && r.result.added && typed.length === 1 && typed[0].kind === 'customer' && /Facebook comment/.test(typed[0].note), typed);
r = await mgr('erpBrandDeskAddLead', [{ business: tgt.id, name: 'Shop Y' }]);
check('a manager cannot add a brand desk lead', !r.ok, r);

// 4a3. brand-11: Listen
r = await owner('erpBrandDeskListen', []);
check('listen shows the sorted comments and his businesses', r.ok && r.result.comments[0].id === 9 && Array.isArray(r.result.businesses), r);
r = await owner('erpBrandDeskListenPaste', [{ text: 'short' }]);
check('an empty paste is refused', !r.ok, r);
r = await owner('erpBrandDeskListenPaste', [{ text: 'Shop A: price for 20 pcs?\nShop B: is it original?', source: 'https://facebook.com/x' }]);
check('pasted comments go to the bridge', r.ok && seen.filter((x) => x.url.endsWith('/listen/paste')).pop().body.source.includes('facebook'), r);
r = await owner('erpBrandDeskListenChannel', [{ id: 'not-a-channel', active: false }]);
check('a strange channel id is refused', !r.ok, r);
r = await owner('erpBrandDeskListenToLead', [{ id: 9, business: B }]);
check('a brand desk business cannot receive leads', !r.ok, r);
r = await owner('erpBrandDeskListenToLead', [{ id: 9, business: tgt.id }]);
const ld = r.ok ? await sql`select * from inbox_leads where business_id = ${tgt.id} and source_ref = 'listen:9'` : [];
check('a commenter becomes a lead of the other business, once', r.ok && ld.length === 1, { r, ld });
r = await owner('erpBrandDeskListenToLead', [{ id: 9, business: tgt.id }]);
check('handing the same commenter again does not double it', r.ok && r.result.added === false, r);
r = await mgr('erpBrandDeskListen', []);
check('a manager cannot listen', !r.ok, r);
// 4e. videos (brand-5)
r = await owner('erpBrandDeskVideos', [{}]);
check('the newest videos come from the PC', r.ok && r.result.videos[0].id === 'v1' && r.result.q === '', r);
r = await owner('erpBrandDeskVideos', [{ q: 'me talking & shop' }]);
check('a search goes to the PC, safely encoded', r.ok && r.result.q === 'me talking & shop' && seen.some((x) => /q=me%20talking%20%26%20shop$/.test(x.url)), seen.map((x) => x.url).slice(-2));

// 4f. shorts (brand-6)
r = await owner('erpBrandDeskMakeShorts', [{ id: 'not a video' }]);
check('a strange video id is refused', !r.ok, r);
r = await owner('erpBrandDeskMakeShorts', [{ id: '18181596-5276-4153-9412-2f441efac82b' }]);
check('shorts are asked of the PC', r.ok && r.result.jobs['18181596-5276-4153-9412-2f441efac82b'].state === 'making', r);
r = await owner('erpBrandDeskShorts', []);
check('the shorts state comes back', r.ok && !!r.result.jobs, r);

// 4g. brand-29: websites and business links (no ERP data read or written)
const salesBefore = await sql`select count(*)::int as n from invoices`;
r = await owner('erpBrandDeskSites', []);
const sg = seen.filter((x) => x.url.endsWith('/sites')).pop();
check('the websites summary is read from the bridge', r.ok && sg && !sg.body && r.result.sites[0].name === 'Costareen' && r.result.sites[0].speed === null, r);
r = await owner('erpBrandDeskSitesRun', []);
check('check now goes to the bridge as a write', r.ok && seen.some((x) => x.url.endsWith('/sites/run') && x.body), r);
r = await owner('erpBrandDeskSiteSave', [{ name: 'Test', url: 'http://plain.example.com' }]);
check('a site without https is refused', !r.ok && /https/.test(r.error), r);
r = await owner('erpBrandDeskSiteSave', [{ name: '', url: 'https://x.example.com' }]);
check('a site without a name is refused', !r.ok, r);
r = await owner('erpBrandDeskSiteSave', [{ name: 'Test shop', url: 'https://shop.example.com/' }]);
const ss = seen.filter((x) => x.url.endsWith('/sites') && x.body).pop();
check('a new site goes to the bridge, trailing slash dropped', r.ok && ss.body.action === 'save' && ss.body.url === 'https://shop.example.com' && ss.body.name === 'Test shop', ss);
r = await owner('erpBrandDeskSiteSave', [{ action: 'move', id: 2, dir: 'sideways' }]);
check('a strange move is refused', !r.ok, r);
r = await owner('erpBrandDeskSiteSave', [{ action: 'remove' }]);
check('removing needs an id', !r.ok, r);
r = await owner('erpBrandDeskSiteSave', [{ action: 'drop', id: 2 }]);
check('an unknown action is refused', !r.ok, r);
r = await owner('erpBrandDeskBizSave', [{ name: 'Oliareen', erp_url: 'https://erp.oliareen.com', note: 'বিউটি' }]);
const bs = seen.filter((x) => x.url.endsWith('/businesses')).pop();
check('a business card goes to the bridge with its ERP address', r.ok && bs.body.erp_url === 'https://erp.oliareen.com' && bs.body.note === 'বিউটি', bs);
r = await owner('erpBrandDeskBizSave', [{ name: 'X', erp_url: 'javascript:alert(1)' }]);
check('a business link that is not https is refused', !r.ok, r);
r = await owner('erpBrandDeskBizSave', [{ action: 'move', id: 1, dir: 'up' }]);
check('a business card moves up', r.ok && seen.filter((x) => x.url.endsWith('/businesses')).pop().body.dir === 'up', r);
for (const n of ['erpBrandDeskSites', 'erpBrandDeskSitesRun', 'erpBrandDeskSiteSave', 'erpBrandDeskBizSave']) {
  r = await mgr(n, [{ name: 'X', url: 'https://x.example.com', erp_url: 'https://x.example.com' }]);
  check('staff cannot use ' + n, !r.ok, r);
}
const salesAfter = await sql`select count(*)::int as n from invoices`;
check('the websites page touches no ERP data', salesAfter[0].n === salesBefore[0].n, { salesBefore, salesAfter });

// 4h. brand-30: the personal inbox (bridge only; nothing written to the ERP but the activity word; secrets pass through)
const sysBefore = await sql`select (select count(*)::int from business_config) as c`;
r = await owner('erpBrandDeskInbox', [{ f: 'email' }]);
check('the inbox list is read from the bridge with its filter', r.ok && r.result.threads[0].name === 'Kim' && r.result.f === 'email', r);
r = await owner('erpBrandDeskInbox', [{ f: 'spam' }]);
check('an unknown filter is refused', !r.ok, r);
r = await owner('erpBrandDeskInbox', [{ f: 'comments', p: 'tiktok' }]);
check('an unknown comment platform is refused', !r.ok, r);
r = await owner('erpBrandDeskInbox', [{ f: 'email', p: '12' }]);
check('brand-acc-1: one account of a channel is passed to the bridge', r.ok && /[?&]p=12(&|$)/.test(seen.filter((x) => x.url.indexOf('/inbox?') >= 0).pop().url), r);
r = await owner('erpBrandDeskInbox', [{ f: 'email', p: '12; drop' }]);
check('brand-acc-1: a strange account id is refused', !r.ok, r);
r = await owner('erpBrandDeskThread', [{ id: 7 }]);
check('a thread opens through the bridge', r.ok && r.result.messages.length === 1 && seen.filter((x) => x.url.endsWith('/inbox/thread')).pop().body.id === 7, r);
r = await owner('erpBrandDeskThread', [{ id: '7; drop' }]);
check('a strange thread id is refused', !r.ok, r);
r = await owner('erpBrandDeskReply', [{ thread: 7, text: '' }]);
check('an empty reply is refused', !r.ok, r);
r = await owner('erpBrandDeskReply', [{ thread: 7, text: 'Thanks', photo: { type: 'image/gif', data: 'AAAA' } }]);
check('a GIF photo is refused', !r.ok, r);
r = await owner('erpBrandDeskReply', [{ thread: 7, text: 'Thanks', photo: { type: 'image/jpeg', data: 'AAAA', name: 'a.jpg', thumb: 'javascript:x' } }]);
const rp = seen.filter((x) => x.url.endsWith('/inbox/reply')).pop();
check('a reply with a photo goes to the bridge, a bad thumb is dropped', r.ok && rp.body.photo.data === 'AAAA' && rp.body.photo.thumb === '' && rp.body.text === 'Thanks', rp);
const repliesBefore = seen.filter((x) => x.url.endsWith('/inbox/reply')).length;
r = await owner('erpBrandDeskReplyDraft', [{ thread: 7 }]);
check('the AI draft comes back to the box, nothing is sent', r.ok && r.result.reply === 'Thank you, Kim.' && seen.filter((x) => x.url.endsWith('/inbox/reply')).length === repliesBefore, r);
// brand-31: Unread/Done with a channel, search, older page, fingerprint, summary, contact card, saved replies, voice
r = await owner('erpBrandDeskInbox', [{ f: 'whatsapp', s: 'unread', q: 'kim' }]);
const il = seen.filter((x) => /\/inbox\?/.test(x.url)).pop().url;
check('Unread works with a channel and a search', r.ok && /f=whatsapp/.test(il) && /s=unread/.test(il) && /q=kim/.test(il), il);
r = await owner('erpBrandDeskInbox', [{ f: 'all', s: 'spam' }]);
check('an unknown state filter is refused', !r.ok, r);
r = await owner('erpBrandDeskThread', [{ id: 7, before: 40, sig: '0123456789abcdef' }]);
const tb = seen.filter((x) => x.url.endsWith('/inbox/thread')).pop().body;
check('older messages and the fingerprint go to the bridge', r.ok && tb.before === 40 && tb.sig === '0123456789abcdef', tb);
r = await owner('erpBrandDeskThread', [{ id: 7, sig: '<script>' }]);
check('a strange fingerprint is dropped', r.ok && !('sig' in seen.filter((x) => x.url.endsWith('/inbox/thread')).pop().body), r);
r = await owner('erpBrandDeskThread', [{ id: 7, before: 'x' }]);
check('a strange older-page id is refused', !r.ok, r);
r = await owner('erpBrandDeskThreadSummary', [{ thread: 7 }]);
check('the summary comes from the bridge, nothing is sent', r.ok && r.result.summary === 'দাম জানতে চেয়েছেন।' && seen.filter((x) => x.url.endsWith('/inbox/reply')).length === repliesBefore, r);
r = await owner('erpBrandDeskContact', [{ thread: 7, name: 'Kim Lee', note: 'Seoul shop' }]);
const cb = seen.filter((x) => x.url.endsWith('/inbox/contact')).pop().body;
check('the contact name and note go to the bridge', r.ok && cb.name === 'Kim Lee' && cb.note === 'Seoul shop' && cb.thread === 7, cb);
r = await owner('erpBrandDeskSaved', []);
check('saved replies are read from the bridge', r.ok && r.result.saved[0].title === 'Price', r);
r = await owner('erpBrandDeskSavedSave', [{ title: 'Price', body: '' }]);
check('an empty saved reply is refused', !r.ok, r);
r = await owner('erpBrandDeskSavedSave', [{ action: 'remove' }]);
check('removing needs which one', !r.ok, r);
r = await owner('erpBrandDeskSavedSave', [{ title: 'Price', body: 'Our price list…' }]);
check('a saved reply goes to the bridge', r.ok && seen.filter((x) => x.url.endsWith('/inbox/saved')).pop().body.body === 'Our price list…', r);
r = await owner('erpBrandDeskReplyDraft', [{ thread: 7, base: 'Our price list…', ask: 'short' }]);
const db = seen.filter((x) => x.url.endsWith('/inbox/draft')).pop().body;
check('the AI fits a saved reply with his instruction', r.ok && db.base === 'Our price list…' && db.ask === 'short', db);
r = await owner('erpBrandDeskAudio', [{ id: 3 }]);
check('a voice note is fetched through the bridge', r.ok && /^data:audio\//.test(r.result.src), r);
r = await owner('erpBrandDeskThreadDone', [{ thread: 7 }]);
check('mark done goes to the bridge', r.ok && seen.filter((x) => x.url.endsWith('/inbox/done')).pop().body.done === true, r);
r = await owner('erpBrandDeskChannels', []);
check('the channels list comes back', r.ok && r.result.channels[0].kind === 'email', r);
r = await owner('erpBrandDeskChannelSave', [{ kind: 'email', address: 'not-an-email', password: 'x' }]);
check('a wrong email address is refused', !r.ok, r);
r = await owner('erpBrandDeskChannelSave', [{ kind: 'email', address: 'me@example.com', preset: 'custom', imap_host: 'bad host', smtp_host: 'smtp.example.com', imap_port: 993, smtp_port: 465, password: 'x' }]);
check('a custom host that is not a host name is refused', !r.ok, r);
r = await owner('erpBrandDeskChannelSave', [{ kind: 'email', address: 'me@example.com', preset: 'gmail', password: 'wrong-pass' }]);
check('a password the mail server refuses comes back as a plain Bangla line', !r.ok && /পাসওয়ার্ড/.test(r.error), r);
r = await owner('erpBrandDeskChannelSave', [{ kind: 'email', address: 'Me@Example.com', preset: 'gmail', password: 'abcd efgh ijkl mnop' }]);
const cs = seen.filter((x) => x.url.endsWith('/inbox/channel')).pop();
check('an email channel goes to the bridge with its password once', r.ok && cs.body.address === 'me@example.com' && cs.body.password === 'abcd efgh ijkl mnop' && !JSON.stringify(r.result).includes('abcd efgh'), cs);
const act = await sql`select action, detail from erp_activity where action = 'erpBrandDeskChannelSave' order by at desc limit 3`;
check('the activity log never holds the password', act.length > 0 && act.every((x) => !String(x.detail || '').includes('abcd')), act);
r = await owner('erpBrandDeskChannelSave', [{ kind: 'telegram', token: 'POSTIZ_TOKEN' }]);
check('a token that is not a bot token is refused', !r.ok, r);
r = await owner('erpBrandDeskChannelSave', [{ kind: 'telegram', token: '1234567:' + 'A'.repeat(35) }]);
check('a Telegram bot token goes to the bridge', r.ok && seen.filter((x) => x.url.endsWith('/inbox/channel')).pop().body.kind === 'telegram', r);
r = await owner('erpBrandDeskChannelSave', [{ kind: 'whatsapp' }]);
check('WhatsApp is not added by a form (it is the QR)', !r.ok, r);
r = await owner('erpBrandDeskChannelSave', [{ action: 'remove', id: 2 }]);
check('a channel is removed by id', r.ok && seen.filter((x) => x.url.endsWith('/inbox/channel')).pop().body.action === 'remove', r);
r = await owner('erpBrandDeskChannelTest', [{ id: 2 }]);
check('a channel test answers with its plain line', r.ok && r.result.ok === false && !!r.result.line, r);
r = await owner('erpBrandDeskWaQr', []);
check('the WhatsApp QR comes from the bridge', r.ok && r.result.qr.indexOf('data:image/png') === 0, r);
r = await owner('erpBrandDeskFbConnect', []);
check('Facebook connect gives the Facebook login address', r.ok && /^https:\/\/www\.facebook\.com\//.test(r.result.url), r);
for (const n of ['erpBrandDeskThreadSummary', 'erpBrandDeskContact', 'erpBrandDeskSaved', 'erpBrandDeskSavedSave', 'erpBrandDeskAudio', 'erpBrandDeskInbox', 'erpBrandDeskThread', 'erpBrandDeskReply', 'erpBrandDeskReplyDraft', 'erpBrandDeskThreadDone', 'erpBrandDeskChannels', 'erpBrandDeskChannelSave', 'erpBrandDeskChannelTest', 'erpBrandDeskWaQr', 'erpBrandDeskFbConnect']) {
  r = await mgr(n, [{ id: 7, thread: 7, text: 'x', kind: 'telegram', token: '1234567:' + 'A'.repeat(35) }]);
  check('staff cannot use ' + n, !r.ok, r);
}
const sysAfter = await sql`select (select count(*)::int from business_config) as c`;
check('the inbox keeps nothing in the ERP settings', sysAfter[0].c === sysBefore[0].c, { sysBefore, sysAfter });

// brand-plan-1 / brand-fit-1/3 (17 Nov 2026): plan report window, plan fit, cycles, rewrite
r = await owner('erpBrandDeskPlan', []);
check('the plan asks for 7 days back to 60 ahead by default', r.ok && r.result.window.days === 68 && r.result.window.start === -7, r);
r = await owner('erpBrandDeskPlan', [{ days: 500, start: -99 }]);
check('the plan window is clamped', r.ok && r.result.window.days === 68 && r.result.window.start === -7, r);
r = await owner('erpBrandDeskPlan', [{ days: 1, start: 3 }]);
check('one day from day 3', r.ok && r.result.window.days === 1 && r.result.window.start === 3, r);
r = await owner('erpBrandDeskFit', [{ id: 12 }]);
check('plan fit comes from the bridge', r.ok && r.result.id === 12 && r.result.score[0] === 4, r);
r = await owner('erpBrandDeskFit', [{ id: 'x' }]);
check('plan fit needs a draft id', !r.ok, r);
r = await owner('erpBrandDeskFit', [{ id: 404 }]);
check('a missing draft says so', !r.ok && /ড্রাফট/.test(r.error), r);
r = await owner('erpBrandDeskCycles', []);
check('the 60-day plans come from the bridge', r.ok && r.result.next.n === 2 && !!r.result.plans.facebook, r);
r = await owner('erpBrandDeskSeries', []);
check('brand-series-1: the numbered series come from the bridge', r.ok && r.result.series[0].next === 2, r);
r = await owner('erpBrandDeskVoiceIdeas', []);
check('voice-idea-1: voice-note ideas come from the bridge', r.ok && r.result.ideas[0].id === 71 && r.result.ideas[0].transcript === 'raw', r);
r = await owner('erpBrandDeskVoiceAct', [{ act: 'tick', id: 71 }]);
check('voice-idea-1: he ticks a voice idea done', r.ok && r.result.ideas[0].done === true && seen.filter((x) => x.url.endsWith('/ideas/voice/tick')).pop().body.on === true, r);
r = await owner('erpBrandDeskVoiceAct', [{ act: 'zap', id: 71 }]);
check('voice-idea-1: an unknown act is refused', !r.ok, r);
r = await owner('erpBrandDeskVoiceAct', [{ act: 'untick', id: 'x' }]);
check('voice-idea-1: a voice tick needs an id', !r.ok, r);
r = await owner('erpBrandDeskDraftFix', [{ id: 12 }]);
check('rewrite to keep the plan goes to the bridge', r.ok && r.result.job === 'fx1' && seen.filter((x) => x.url.endsWith('/drafts/fix')).pop().body.id === 12, r);
r = await owner('erpBrandDeskDraftFix', [{ id: -3 }]);
check('rewrite needs a real draft id', !r.ok, r);
r = await owner('erpBrandDeskDoc', [{ name: 'skills/ai-video-director/SKILL.md' }]);
check('a skill file opens in the desk', r.ok && r.result.title === 'AI Video Director', r);
r = await owner('erpBrandDeskDoc', [{ name: '../bridge.py' }]);
check('a path outside the voice folder is refused before the bridge', !r.ok && !seen.some((x) => x.url.endsWith('/doc') && x.body && x.body.name === '../bridge.py'), r);
r = await owner('erpBrandDeskDoc', [{ name: 'reports/nope.md' }]);
check('an unknown file is refused by the bridge', !r.ok, r);
for (const n of ['erpBrandDeskPlan', 'erpBrandDeskFit', 'erpBrandDeskCycles', 'erpBrandDeskSeries', 'erpBrandDeskVoiceIdeas', 'erpBrandDeskVoiceAct', 'erpBrandDeskDraftFix', 'erpBrandDeskDoc']) {
  r = await mgr(n, [{ id: 12 }]);
  check('staff cannot use ' + n, !r.ok, r);
}

// 5. the PC goes quiet: closed after 3 minutes
await sql`update business_config set value = ${JSON.stringify({ url: URL, seen: new Date(Date.now() - 4 * 60e3).toISOString() })} where business_id = ${B} and key = 'brand_bridge'`;
r = await owner('erpBrandDesk', []);
check('4 minutes without a check-in: closed', r.ok && r.result.online === false && r.result.today === null, r);
r = await owner('erpBrandDeskPost', [{ networks: [{ id: 'n1', platform: 'linkedin' }], content: 'Hello' }]);
check('posting while the PC is off says so', !r.ok && /Mac বন্ধ/.test(r.error), r);

// 6. the other business is untouched
const other = await sql`select count(*)::int as n from business_config where business_id = ${B2} and key = 'brand_bridge'`;
check('the other business has nothing', other[0].n === 0, other);
await done();
