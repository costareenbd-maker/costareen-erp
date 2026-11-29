"""studiomanual-1 (owner 29 Nov 2026): the Studio's MANUAL mode on the PC engine (ERP: handlers/studiomanual.js, migration 193).

Lives in the ERP repo (tools/studio-engine) and is copied next to studio_run.py by tools/studio-engine/install.py.
Raj (Oliareen's marketer) makes every part himself: 1 his story / 4 scenes -> 2 one picture per scene FROM its text, from the
source he picks -> 3 four clips, each running into the next -> 4 the complete video. This file is the PC side, called by
studio_run.py only (light lane: light_pass; heavy lane: make_video for a 'render' job with detail.manual). A database without
migration 193 has no content_studio_manual table: light_pass returns at once (the live queue runs exactly as before).

  split / story (source claude)  Claude splits his whole text into 4 scenes, or rewrites ONE scene on his note (his words first).
  pic chatgpt                    Claude turns the scene's Bangla text into an English still prompt (cast + still rules); the
                                 picture is made on the business's OWN ChatGPT path (studio_steps.gen_pic, inside
                                 brand-bizdesk-<brand>); a usage limit -> the row fails as 'limited' and ChatGPT is blocked
                                 until tomorrow 00:05 Dhaka ("আজকের লিমিট শেষ" on his page).
  pic gemini                     made by the ERP itself (never here).
  pic / clip veo                 a request file for the Flow desk (Claude in the owner's Chrome, slow protocol, ~10 an hour):
                                 <FLOW>/<brand>/manual-requests/m<id>.json + its frame pictures; the desk drops the result as
                                 <FLOW>/<brand>/manual-results/m<id>.jpg|png|mp4 and this file uploads it. Clip continuity:
                                 start frame = picture N, end frame = picture N+1 (Flow "frames to video").
                                 A dev database writes to manual-requests-dev (the desk works only manual-requests).
  clip still                     the placed picture as a 9:16 still with a slow push (studio_run._push_clip), free, at once.
  mirror                         every picture / clip / final made in manual mode is copied to
                                 G:/oliareen-brand/raj-manual/<YYYY-MM-DD>-p<project>-<slug>/ with meta.json, and one line per
                                 file in INDEX.md (dev data goes to raj-manual/_dev). References only: nothing wires them into
                                 the automatic Studio (see raj-manual/README.md).
Env for a dev test: STUDIO_MANUAL_RAJ / STUDIO_MANUAL_FLOW / STUDIO_MANUAL_WORK move the three folders (e.g. to a scratch dir).
Text = Claude (all-Claude rule, bv.ai); pictures = the chosen source. Brand fence: Oliareen material only.
"""
import json, os, re, shutil, time
from pathlib import Path

import studio_steps as SS

FLOW = Path(os.environ.get('STUDIO_MANUAL_FLOW') or r'G:\ai-flow-inbox')
RAJ = Path(os.environ.get('STUDIO_MANUAL_RAJ') or r'G:\oliareen-brand\raj-manual')
WORK = os.environ.get('STUDIO_MANUAL_WORK') or ''
SCENES = 4

SPLIT_SYSTEM = """You help a marketer of %(brand)s (Korean skincare education for Bangladesh) turn HIS story into exactly 4 scenes of a
short vertical story reel (35-40 s, about 8-10 s and 15-20 spoken Bangla words per scene). His words come first: keep his
idea, his people, his order and as much of his wording as possible; only split, tighten and fill a missing beat.
Story-telling (teach through a story, never a lecture): scene 1 the hook (the problem already visible, who and where); scene 2
the wrong try (the common mistake, "কিন্তু"); scene 3 the turn (Rini, the calm advisor, notices the real cause and shows it);
scene 4 the fix shown + the payoff + one soft takeaway line (what the character learned) and a short follow invite.
Narrator in third person, calm advisor voice, চলিত Bangla in BENGALI SCRIPT (brand / ingredient names may stay Latin). Real
Dhaka details. No medical or drug claims, no cure words ("সারায়"), say "সাহায্য করতে পারে"; a serious problem goes to a
dermatologist. No prices, no "অর্ডার করুন", no exclamation marks. Nobody talks to the camera.
LOCKED BRAND RULES (the owner's; they win; what they do not allow goes into "dropped" in plain Bangla):
%(locked)s
JSON only: {"scenes": ["<scene 1 text>", "<scene 2>", "<scene 3>", "<scene 4>"], "dropped": ["..."]}"""

ONE_SYSTEM = """A marketer of %(brand)s asks you to change ONE scene of his 4-scene story reel. Change only what his note asks; keep his
words where you can and keep the scene fitting between the scene before and after. Calm advisor narrator, চলিত Bangla in
Bengali script, 15-20 words, no medical claims, no prices, no exclamation marks. Locked rules win:
%(locked)s
JSON only: {"text": "<the new scene text>", "dropped": ["..."]}"""

PIC_SYSTEM = """You write ONE English prompt for a photorealistic vertical still of a %(brand)s story reel, made FROM the marketer's
scene text (Bangla). Show exactly the moment the scene describes. Subject -> environment (an elegant, tidy Bangladeshi home or
real Dhaka place with concrete decor) -> camera (position, shot size, lens, height) -> light (a named source + direction) ->
mood -> realism; 60-140 words. Append: "Authentic everyday photorealism, candid and unposed, natural ambient light, realistic skin
and material texture, muted true-to-life colours, no glamour retouching, no cinematic grading. Single still image, vertical 2:3,
keep the top and bottom fifth calm. No text, letters, numbers, logos, watermarks, duplicated fingers."
Nobody looks into or talks to the camera. Never invent a product, bottle or label. Rini (the advisor) always wears a rose
kameez #ab3c50 with a pink dupatta. If a cast woman is in the scene, set "ref" to her key so her face stays the same.
THE CAST:
%(cast)s
LOCKED BRAND RULES (they win):
%(locked)s
JSON only: {"prompt": "<English prompt>", "ref": "<cast key | none>", "dropped": ["..."]}"""

JOIN_FB_SYSTEM = """The marketer watched his %(brand)s video (4 clips joined, his scene texts voiced) and wrote feedback on the EDIT only
(the clips and texts are his own and stay as they are). Return what the edit can change. JSON only:
{"text_scale": 1.0, "music": 0.55, "note": "<what really changed, short Bangla, আপনি form>", "dropped": ["<asks only a new scene / picture / clip can meet: tell him which step>"]}"""


def _rows(R, sql):
    return SS._rows(R, sql)


def has_table(R):
    return (R.q("select to_regclass('public.content_studio_manual') is not null;") or '').strip() == 't'


def claim(R, biz, where):
    """One queued manual row (oldest first), taken for this pass: state 'making'."""
    return R.jq("with j as (select id from content_studio_manual where business_id = '%s' and state = 'queued' and %s order by id limit 1 for update skip locked) "
                "update content_studio_manual m set state = 'making' from j where m.id = j.id returning row_to_json(m);" % (biz, where))


def log_msg(R, biz, pjid, body):
    R.q("insert into content_studio_msgs (business_id, project_id, body) values ('%s', %d, %s);" % (biz, int(pjid), R.lit(body)))


def fail(R, row, why, limited=False):
    R.q("update content_studio_manual set state = 'failed', error = %s, limited = %s where id = %d;" % (R.lit(why[:300]), 'true' if limited else 'false', int(row['id'])))


def block(R, biz, source, why):
    """A source said its limit is used up: off on his page until tomorrow 00:05 Dhaka."""
    R.q("insert into business_config (business_id, key, value) values ('%s', 'studio_manual_block', jsonb_build_object(%s, jsonb_build_object('until', "
        "((date_trunc('day', now() at time zone 'Asia/Dhaka') + interval '1 day 5 minutes') at time zone 'Asia/Dhaka'), 'why', %s::text))::text) "
        "on conflict (business_id, key) do update set value = (coalesce(nullif(business_config.value, ''), '{}')::jsonb || excluded.value::jsonb)::text;"
        % (biz, R.lit(source), R.lit(why)))


def locked_text(R, biz):
    return '\n'.join('- ' + x for x in R.locked_rules(biz))


def engine_files(R, brand, ids=None, upload=None):
    return SS.erp_call(R, brand, 'erpContentStudioManual', {'ids': [int(i) for i in (ids or [])], 'upload': [int(i) for i in (upload or [])]})


def work(R, pjid):
    d = (Path(WORK) if WORK else R.bv.WORK) / ('studio-manual-p%d' % int(pjid))
    d.mkdir(parents=True, exist_ok=True)
    return d


def local_file(R, brand, pjid, gid, ext):
    dst = work(R, pjid) / ('m%d.%s' % (int(gid), ext))
    if dst.exists():
        return dst
    f = (engine_files(R, brand, ids=[gid]).get('files') or [{}])[0]
    if not f.get('url'):
        raise RuntimeError('ফাইলটা পাওয়া গেল না (%s)' % gid)
    return SS.fetch(f['url'], dst)


def store(R, brand, row, data, ext):
    up = engine_files(R, brand, upload=[row['id']]).get('uploads') or {}
    u1 = up.get(str(row['id'])) or up.get(int(row['id']))
    if not u1:
        raise RuntimeError('ফাইল রাখার জায়গা পাওয়া গেল না')
    SS.put_file(u1, data)
    (work(R, row['project_id']) / ('m%d.%s' % (int(row['id']), ext))).write_bytes(data)
    R.q("update content_studio_manual set state = 'ready', file_path = %s, made_at = now(), error = null where id = %d;" % (R.lit(u1['path']), int(row['id'])))


def replace_older(R, row):
    """A newer version of the same scene (story / clip) is ready: the older ones step aside (kept, state 'replaced')."""
    R.q("update content_studio_manual set state = 'replaced', replaced_by = %d where project_id = %d and step = %s and scene = %d and id < %d and state in ('ready', 'failed');"
        % (int(row['id']), int(row['project_id']), R.lit(row['step']), int(row['scene']), int(row['id'])))


# ------------------------------------------------------------------ story (Claude, his words first)
def do_split(R, brand, biz, row):
    a = R.bv.ai(brand, SPLIT_SYSTEM % {'brand': brand.title(), 'locked': locked_text(R, biz)}, json.dumps({'his_story': row['prompt']}, ensure_ascii=False))
    sc = [str(x).strip() for x in (a.get('scenes') or []) if str(x).strip()] if not a.get('error') else []
    if len(sc) != SCENES:
        return fail(R, row, 'গল্পটা ৪ ভাগ করা গেল না, আবার চাপুন।')
    for k, text in enumerate(sc, 1):
        nid = R.q("insert into content_studio_manual (business_id, project_id, user_id, step, scene, source, prompt, text, state, made_at, detail) values "
                  "('%s', %d, '%s', 'story', %d, 'claude', %s, %s, 'ready', now(), jsonb_build_object('split', %d)) returning id;"
                  % (biz, int(row['project_id']), row['user_id'], k, R.lit(row['prompt'][:2000]), R.lit(text[:1200]), int(row['id']))).splitlines()[0]
        replace_older(R, {'id': int(nid), 'project_id': row['project_id'], 'step': 'story', 'scene': k})
    dropped = [str(x) for x in (a.get('dropped') or []) if str(x).strip()]
    R.q("update content_studio_manual set state = 'ready', made_at = now(), detail = detail || %s::jsonb where id = %d;"
        % (R.lit(json.dumps({'dropped': dropped}, ensure_ascii=False)), int(row['id'])))
    log_msg(R, biz, row['project_id'], 'গল্পটা ৪টা সিনে ভাগ করা হলো। প্রতিটা সিন নিজে দেখে ঠিক করে নিন।' + ((' · বাদ: ' + '; '.join(dropped)) if dropped else ''))


def do_story(R, brand, biz, row):
    pjid = int(row['project_id'])
    around = _rows(R, "select scene, text from content_studio_manual where project_id = %d and step = 'story' and state = 'ready' order by scene, id" % pjid)
    ctx = {int(x['scene']): x['text'] for x in around}
    a = R.bv.ai(brand, ONE_SYSTEM % {'brand': brand.title(), 'locked': locked_text(R, biz)},
                json.dumps({'scene_no': int(row['scene']), 'scene_now': row['text'], 'his_note': row['prompt'], 'all_scenes': ctx}, ensure_ascii=False))
    text = str(a.get('text') or '').strip() if not a.get('error') else ''
    if not text:
        return fail(R, row, 'AI সিনটা লিখতে পারেনি, আবার চেষ্টা করুন।')
    R.q("update content_studio_manual set state = 'ready', text = %s, made_at = now() where id = %d;" % (R.lit(text[:1200]), int(row['id'])))
    replace_older(R, row)
    log_msg(R, biz, pjid, 'সিন %s বদলানো হলো।' % SS.bn(row['scene']))


# ------------------------------------------------------------------ pictures (ChatGPT here; Gemini in the ERP; Veo through Flow)
def pic_prompt(R, brand, biz, row):
    d = row.get('detail') or {}
    cast, keys = SS.cast_text()
    a = R.bv.ai(brand, PIC_SYSTEM % {'brand': brand.title(), 'cast': cast, 'locked': locked_text(R, biz)},
                json.dumps({'scene_text': d.get('storyText') or '', 'his_note': row.get('prompt') or ''}, ensure_ascii=False))
    p = str(a.get('prompt') or '').strip() if not a.get('error') else ''
    ref = str(a.get('ref') or 'none')
    return p, (ref if ref in keys else 'none')


def do_chatgpt(R, brand, biz, row):
    prompt, ref = pic_prompt(R, brand, biz, row)
    if not prompt:
        return fail(R, row, 'ছবির বর্ণনা লেখা গেল না, আবার চাপুন।')
    R.q("update content_studio_manual set detail = detail || %s::jsonb where id = %d;" % (R.lit(json.dumps({'enPrompt': prompt, 'ref': ref})), int(row['id'])))
    img = SS.cast_image(ref) if ref != 'none' else None
    data, err = SS.gen_pic(brand, prompt, R._dataurl(img, 1024) if img else None)
    if err == 'LIMIT':
        block(R, biz, 'chatgpt', 'ChatGPT-এর আজকের ছবির সীমা শেষ।')
        return fail(R, row, 'আজকের লিমিট শেষ। ChatGPT কাল আবার ছবি বানাবে; এখন অন্য উৎস বাছুন।', limited=True)
    if not data:
        R.log('manual picture failed', row['id'], (err or '')[:200])
        return fail(R, row, 'ছবিটা বানানো গেল না, আবার চেষ্টা করুন।')
    store(R, brand, row, data, 'jpg')


def flow_dir(R, brand, what):
    return FLOW / brand / (what + ('' if R.DB == 'postgres' else '-dev'))


def flow_request(R, brand, biz, row):
    """A Veo picture / clip -> the Flow desk's queue (request json + its frame pictures). State 'waiting' with the request's place."""
    d = row.get('detail') or {}
    q = flow_dir(R, brand, 'manual-requests')
    q.mkdir(parents=True, exist_ok=True)
    base = 'm%d' % int(row['id'])
    req = {'id': int(row['id']), 'brand': brand, 'db': R.DB, 'project': int(row['project_id']), 'kind': row['step'], 'scene': int(row['scene'] or 0),
           'asked': time.strftime('%Y-%m-%d %H:%M'), 'his_note': row.get('prompt') or '', 'scene_text': d.get('storyText') or '',
           'result': str(flow_dir(R, brand, 'manual-results') / (base + ('.mp4' if row['step'] == 'clip' else '.jpg'))),
           'how': 'Google Flow, Oliareen project only, slow protocol (1-2 at a time, no page JS, ~10 an hour); save the result to "result"'}
    if row['step'] == 'pic':
        prompt, ref = pic_prompt(R, brand, biz, row)
        if not prompt:
            return fail(R, row, 'ছবির বর্ণনা লেখা গেল না, আবার চাপুন।')
        req.update({'tool': 'Flow image (Nano Banana / Imagen), 9:16', 'prompt': prompt})
        img = SS.cast_image(ref) if ref != 'none' else None
        if img:
            shutil.copyfile(img, q / (base + '-ref.jpg'))
            req['reference'] = str(q / (base + '-ref.jpg'))
    else:
        start = local_file(R, brand, row['project_id'], d['picId'], 'jpg')
        shutil.copyfile(start, q / (base + '-start.jpg'))
        req.update({'tool': 'Flow "Frames to video" (Veo), 8 s, 9:16', 'start_frame': str(q / (base + '-start.jpg'))})
        if d.get('nextPicId'):
            end = local_file(R, brand, row['project_id'], d['nextPicId'], 'jpg')
            shutil.copyfile(end, q / (base + '-end.jpg'))
            req['end_frame'] = str(q / (base + '-end.jpg'))
        req['prompt'] = ('Continue smoothly from the start frame%s. The scene (Bangla): "%s". %s Same people, same clothes, same light and '
                         'framing as the frames; one gentle camera move; nobody looks into the camera; no text on screen; no talking.'
                         % (' and end exactly on the end frame (it is the first frame of the next clip)' if d.get('nextPicId') else ', end on a calm held moment',
                            d.get('storyText') or '', ('Extra: ' + row['prompt'] + '.') if row.get('prompt') else ''))
    (q / (base + '.json')).write_text(json.dumps(req, ensure_ascii=False, indent=1), encoding='utf-8')
    place = len(list(q.glob('m*.json')))
    R.q("update content_studio_manual set state = 'waiting', detail = detail || %s::jsonb where id = %d;"
        % (R.lit(json.dumps({'flow': {'at': time.strftime('%Y-%m-%dT%H:%M:%S'), 'place': place, 'file': str(q / (base + '.json'))}})), int(row['id'])))


def flow_results(R, brand, biz):
    """Results the Flow desk dropped: uploaded, the request moved to done/. Only rows of THIS database (dev and live never mix)."""
    res = flow_dir(R, brand, 'manual-results')
    if not res.exists():
        return 0
    n = 0
    for f in sorted(res.glob('m*.*')):
        m = re.match(r'm(\d+)\.(jpg|jpeg|png|mp4)$', f.name, re.I)
        if not m:
            continue
        row = R.jq("select row_to_json(m) from content_studio_manual m where id = %d and business_id = '%s' and source = 'veo' and state = 'waiting';" % (int(m.group(1)), biz))
        if not row:
            continue
        data = f.read_bytes()
        if row['step'] == 'pic' and m.group(2).lower() == 'png':
            jpg = work(R, row['project_id']) / ('m%d.jpg' % int(row['id']))
            R._to_jpg(f, jpg)
            data = jpg.read_bytes()
        store(R, brand, row, data, 'mp4' if row['step'] == 'clip' else 'jpg')
        if row['step'] == 'clip':
            replace_older(R, row)
        done = flow_dir(R, brand, 'manual-done')
        done.mkdir(parents=True, exist_ok=True)
        for x in list(flow_dir(R, brand, 'manual-requests').glob('m%d[.-]*' % int(row['id']))) + [f]:
            try:
                shutil.move(str(x), str(done / x.name))
            except Exception:
                pass
        n += 1
    return n


# ------------------------------------------------------------------ clips
def do_still(R, brand, biz, row):
    d = row.get('detail') or {}
    jpg = local_file(R, brand, row['project_id'], d['picId'], 'jpg')
    mp4 = work(R, row['project_id']) / ('m%d.mp4' % int(row['id']))
    R._push_clip(jpg, mp4, seconds=8)
    store(R, brand, row, mp4.read_bytes(), 'mp4')
    replace_older(R, row)


# ------------------------------------------------------------------ the copy for the owner's PC (references, never automation)
def raj_root(R):
    return RAJ if R.DB == 'postgres' else RAJ / '_dev'


def mirror(R, brand, biz):
    rows = _rows(R, "select m.id, m.project_id, m.step, m.scene, m.slot, m.source, m.prompt, m.text, m.file_path, m.saved, m.detail, m.made_at, p.title, p.created_at as pat "
                    "from content_studio_manual m join content_studio_projects p on p.id = m.project_id where m.business_id = '%s' and m.state in ('ready', 'replaced') "
                    "and m.mirrored_at is null and m.step <> 'split' and (m.file_path is not null or m.step = 'story') order by m.id limit 12" % biz)
    finals = _rows(R, "select j.id, j.project_id, j.version, j.detail, j.prompt, p.title, p.created_at as pat from content_studio_jobs j join content_studio_projects p on p.id = j.project_id "
                      "where j.business_id = '%s' and j.kind = 'render' and j.state = 'done' and coalesce(j.detail->>'manual', '') = 'true' "
                      "and coalesce(j.detail->>'mirrored', '') = '' order by j.id limit 3" % biz)
    for x in rows:
        d = folder(R, x)
        meta = read_meta(R, d, x)
        name = ''
        if x['file_path']:
            ext = 'mp4' if x['step'] == 'clip' else 'jpg'
            name = '%s%d-%s-m%d.%s' % ('clip' if x['step'] == 'clip' else 'picture-scene', int(x['scene'] or 0), x['source'], int(x['id']), ext)
            src = work(R, x['project_id']) / ('m%d.%s' % (int(x['id']), ext))
            if not src.exists():
                f = (engine_files(R, brand, ids=[x['id']]).get('files') or [{}])[0]
                if not f.get('url'):
                    continue
                SS.fetch(f['url'], src)
            shutil.copyfile(src, d / name)
        det = x['detail'] or {}
        meta['items'].append({'id': int(x['id']), 'step': x['step'], 'scene': x['scene'], 'frame': x['slot'], 'source': x['source'], 'his_prompt': x['prompt'],
                              'text': x['text'], 'file': name, 'saved_to_library': x['saved'], 'en_prompt': det.get('enPrompt'), 'from_scene_text': det.get('storyText'),
                              'start_picture': det.get('picId'), 'end_picture': det.get('nextPicId'), 'his_earlier_versions': det.get('history') or [], 'made': x['made_at']})
        (d / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
        if name:
            index_line(R, d, name, x)
        R.q("update content_studio_manual set mirrored_at = now() where id = %d;" % int(x['id']))
    for j in finals:
        d = folder(R, j)
        meta = read_meta(R, d, j)
        src = R.bv.WORK / ('bz-%s-d%d%s' % (brand, R.JOB_BASE + int(j['id']), R.bv.TAG))
        mp4s = sorted(src.glob('**/*.mp4'), key=lambda p: p.stat().st_mtime) if src.exists() else []
        name = 'final-v%d.mp4' % int(j['version'] or 0)
        if mp4s:
            shutil.copyfile(mp4s[-1], d / name)
        # what was final: the frames / clips / scenes this version was joined from (his final picks)
        picks = _rows(R, "select id, step, scene, slot, source from content_studio_manual where project_id = %d and ((step = 'pic' and slot is not null) or "
                         "(step in ('story', 'clip') and state = 'ready')) order by step, scene" % int(j['project_id']))
        meta['finals'].append({'job': int(j['id']), 'version': j['version'], 'clips': (j['detail'] or {}).get('clips'), 'his_feedback': j['prompt'],
                               'file': name if mp4s else '', 'final_picks': picks})
        (d / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
        index_line(R, d, name, {'step': 'final', 'source': 'render', 'scene': ''})
        R.q("update content_studio_jobs set detail = detail || '{\"mirrored\": \"1\"}'::jsonb where id = %d;" % int(j['id']))
    return len(rows) + len(finals)


def folder(R, x):
    slug = re.sub(r'[^\w\u0980-\u09FF-]+', '-', str(x.get('title') or 'video')).strip('-')[:40] or 'video'
    day = str(x.get('pat') or '')[:10] or time.strftime('%Y-%m-%d')
    d = raj_root(R) / ('%s-p%d-%s' % (day, int(x['project_id']), slug))
    d.mkdir(parents=True, exist_ok=True)
    return d


def read_meta(R, d, x):
    try:
        return json.loads((d / 'meta.json').read_text(encoding='utf-8'))
    except Exception:
        return {'project': int(x['project_id']), 'title': x.get('title'), 'brand': 'oliareen', 'made_by': 'Raj (manual mode)',
                'database': 'live' if R.DB == 'postgres' else 'dev', 'note': 'Style reference only - read ../README.md. Never posted or copied into automation as is.',
                'items': [], 'finals': []}


def index_line(R, d, name, x):
    idx = raj_root(R) / 'INDEX.md'
    if not idx.exists():
        idx.parent.mkdir(parents=True, exist_ok=True)
        idx.write_text('# Raj manual-mode files (newest at the bottom; read README.md first)\n\n| when | project folder | file | step | scene | source |\n|---|---|---|---|---|---|\n', encoding='utf-8')
    with idx.open('a', encoding='utf-8') as f:
        f.write('| %s | %s | %s | %s | %s | %s |\n' % (time.strftime('%Y-%m-%d %H:%M'), d.name, name, x.get('step'), x.get('scene') or '', x.get('source')))


# ------------------------------------------------------------------ the light-lane pass
def light_pass(R, brand, biz):
    """Called by studio_run.light_lane every minute. Stories and pictures first, then still clips, Veo requests, Flow results, the copy."""
    try:
        if not has_table(R):
            return False
    except Exception:
        return False
    did = False
    for where, fn in (("step in ('split', 'story') and source = 'claude'", None), ("step = 'pic' and source = 'chatgpt'", do_chatgpt),
                      ("step = 'clip' and source = 'still'", do_still), ("source = 'veo'", flow_request)):
        for _ in range(4):
            row = claim(R, biz, where)
            if not row:
                break
            did = True
            R.log('manual', row['id'], row['step'], row['source'], 'project', row['project_id'])
            try:
                if fn is None:
                    (do_split if row['step'] == 'split' else do_story)(R, brand, biz, row)
                else:
                    fn(R, brand, biz, row)
            except Exception as e:
                R.log('manual FAILED', row['id'], str(e)[:600])
                why = str(e)
                fail(R, row, why if re.search(r'[\u0980-\u09FF]', why) else 'বানানো গেল না, একটু পরে আবার চেষ্টা করুন।')
    try:
        did = flow_results(R, brand, biz) > 0 or did
    except Exception as e:
        R.log('manual flow results:', str(e)[:400])
    try:
        mirror(R, brand, biz)
    except Exception as e:
        R.log('manual mirror:', str(e)[:400])
    return did


QMAX = 34   # endcard-1: characters that fit the closer card in <= 3 lines above the follow CTA (card top 380, CTA 900)
CLOSER_Q_SYSTEM = ('You write the closing question typed in a comment box at the end of a short Bangla reel for %(brand)s (skincare). '
                   'Given the last voice line, write ONE short, warm Bangla question that invites a comment about their own '
                   'experience on the same topic. At most %(qmax)d characters including spaces, no emoji, no hashtags, no English, '
                   'no product claims. JSON only: {"q": "..."}')


def closer_question(R, brand, line):
    """endcard-1: (text for the closer card, True if it is NOT the voice line itself). A short line is used as it is."""
    line = (line or '').strip()
    if len(line) <= QMAX:
        return line, False
    q = ''
    try:
        a = R.bv.ai(brand, CLOSER_Q_SYSTEM % {'brand': brand.title(), 'qmax': QMAX}, json.dumps({'last_line': line}, ensure_ascii=False))
        q = str((a or {}).get('q') or '').strip()
    except Exception:
        q = ''
    if not q or len(q) > QMAX or re.search(r'[A-Za-z]', q):
        q = 'আপনার ত্বকের যত্ন কেমন চলছে?'   # safe house question (fits the card)
    return q, True


# ------------------------------------------------------------------ the complete video (heavy lane, a 'render' job with detail.manual)
def make_video(R, brand, biz, job, ver, lane, locked):
    pjid = int(job['project_id'])
    d = job.get('detail') or {}
    ids = [int(x) for x in d.get('clips') or []]
    sids = [int(x) for x in d.get('stories') or []]
    if len(ids) != SCENES or len(sids) != SCENES:
        raise RuntimeError('৪টা ক্লিপ পাওয়া গেল না। ভিডিওর ধাপে ক্লিপগুলো দেখুন।')
    stories = {int(x['id']): x['text'] for x in _rows(R, "select id, text from content_studio_manual where id in (%s)" % ','.join(map(str, sids)))}
    proj = SS.proj_of(R, job)
    scale, music, note, dropped = 1.0, 0.55, '', []
    if (job.get('prompt') or '').strip():
        a = R.bv.ai(brand, JOIN_FB_SYSTEM % {'brand': brand.title()}, json.dumps({'feedback': job['prompt']}, ensure_ascii=False))
        if not a.get('error'):
            try:
                scale = max(0.8, min(1.5, float(a.get('text_scale') or 1.0)))
                music = max(0.2, min(0.9, float(a.get('music') or 0.55)))
            except Exception:
                pass
            note = str(a.get('note') or '').strip()
            dropped = [str(x) for x in (a.get('dropped') or []) if str(x).strip()][:6]
    texts = [str(stories.get(s) or '').strip() for s in sids]
    says = {}
    latin = [t for t in texts if re.search(r'[A-Za-z]', t)]
    if latin:
        a = R.bv.ai(brand, 'Write each Bangla voice-over line as it is SPOKEN: every English word in Bangla script, numbers as spoken Bangla words, nothing else changed. JSON only: {"say": ["..."]} in the same order.',
                    json.dumps({'lines': latin}, ensure_ascii=False))
        for t, s in zip(latin, a.get('say') or []):
            if str(s).strip():
                says[t] = str(s).strip()
    pid = 'bz-%s-d%d%s' % (brand, R.JOB_BASE + int(job['id']), R.bv.TAG)
    pdir = R.bv.WORK / pid
    pdir.mkdir(parents=True, exist_ok=True)
    om = R.bv.OM / 'projects' / pid   # a retried job: start the render project clean
    if om.exists():
        shutil.rmtree(om, ignore_errors=True)
    clips, lines, scenes, lines_caption_off = [], [], [], set()
    for i, gid in enumerate(ids):
        mp4 = local_file(R, brand, pjid, gid, 'mp4')
        cid = 'clip%d' % (i + 1)
        clips.append({'id': cid, 'src': cid, 'what': "the marketer's own clip %d" % (i + 1), 'kind': 'her picture', 'file': str(mp4), 'seconds': 8,
                      'prompt': 'manual clip made and approved by the marketer', 'checked': 'approved by the marketer'})
        lid = 's%02d' % (i + 1)
        line = texts[i]
        long_ = len(line.split()) / 2.3 > 6.5
        lines.append({'id': lid, 'text': line, 'say': says.get(line, line), 'pause': 0.5})
        sc = {'type': 'footage', 'line': lid, 'clip': {'src': cid}, 'scrim': {'top': 0.4, 'bottom': 0.45}}
        if i == SCENES - 1:   # the last clip carries the follow closer (owner's rule)
            # endcard-1 (29 Nov 2026): the card sits at a fixed top and grows with its text - a long line pushed it over the
            # follow CTA, and the same line also showed as the caption. Now a short line is typed in the card with its caption
            # hidden (said once); a long line keeps its caption and the card gets a short question of its own (<= QMAX).
            q, own = closer_question(R, brand, line)
            if not own:
                lines_caption_off.add(lid)
            closer = {'type': 'closer', 'clip': {'src': cid, 'in': 4.0 if long_ else 0.2}, 'question': q, 'typeAt': 0.2, 'typeDur': 2.0 if len(q) < 24 else 2.5,
                      'cta': 'অলিয়ারিন ফলো করুন', 'icons': ['মন্তব্য', 'সেভ', 'শেয়ার']}
            if long_:
                scenes.append(sc)
                closer['start'] = lid + '@0.5'
            else:
                closer['line'] = lid
            scenes.append(closer)
            continue
        scenes.append(sc)
        if long_:   # the house template cuts at most 8 s of a clip per scene: the second half of a long line shows the clip's end
            scenes.append({'type': 'footage', 'start': lid + '@0.5', 'clip': {'src': cid, 'in': 4.0}, 'scrim': {'top': 0.4, 'bottom': 0.45}})
    lines[-1]['pause'] = 1.0
    for ln in lines:   # endcard-1: the closer card already shows this line
        if ln['id'] in lines_caption_off:
            ln['caption'] = False
    title = str(proj.get('title') or 'ভিডিও')
    props = {'title': title, 'lang': 'bn', 'caption_size': round(1.0 * scale, 2),
             'brief': {'hook': lines[0]['text'], 'core_message': ' '.join(texts)[:300], 'cta': 'follow the page', 'duration': 36},
             'music': {'volume': music}, 'ai_chip': '', 'tail': 0.5, 'lines': lines, 'scenes': scenes, 'veo_shots': clips}
    if brand == 'oliareen':
        props['voice_style'] = R.bv.oli_style()
    dd = {'id': R.JOB_BASE + int(job['id']), 'idea_id': None, 'platform': 'tiktok', 'script': 'STUDIO MANUAL', 'body': '', 'title_working': title,
          'media_plan': None, 'series_label': None, 'topic': 'studio'}
    (pdir / 'plan.json').write_text(json.dumps(props, ensure_ascii=False, indent=1), encoding='utf-8')
    (pdir / 'shots.json').write_text(json.dumps(clips, ensure_ascii=False, indent=1), encoding='utf-8')
    (pdir / 'draft.json').write_text(json.dumps(dd, ensure_ascii=False), encoding='utf-8')
    (pdir / 'studio.json').write_text(json.dumps({'title': title, 'dropped': dropped, 'job': int(job['id']), 'db': R.DB, 'manual': True}, ensure_ascii=False), encoding='utf-8')
    return pid, ('v%d: আপনার ৪টা ক্লিপ জোড়া দেওয়া হলো' % ver) + (' · ' + note if note else ''), dropped
