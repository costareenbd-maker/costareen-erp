"""flowpic-1 (1 Dec 2026): the PC side of ERP pictures made in Flow (no ChatGPT plan; Gemini API has no picture quota).

The ERP queues a picture (ad photo of the day, Content > AI photo) as status 'rendering', job 'flow' when ChatGPT and
Gemini cannot draw it. A Claude desk on this PC then:
  1. python -I tools/flowpic.py fetch            -> G:/flow-pics/<target>/<id>/ job.json, prompt.txt, ref.jpg (product photo)
  2. makes the picture in Flow (Nano Banana, with ref.jpg as the ingredient, prompt.txt as the words), slowly, by hand
     rules of the Reelovio hold, and saves it as G:/flow-pics/<target>/<id>/out.jpg (or .png)
  3. python -I tools/flowpic.py send <id>        -> uploads out.* to the ERP; the picture shows under Content
     python -I tools/flowpic.py fail <id> "why"  -> tells the ERP it could not be made
  python -I tools/flowpic.py list                 -> what is waiting (no files written)

--biz costareen  = work in that business (the owner key steps in for the call and back to its active business after).
Target: live by default (erp-api.costareen.com, ERP_OWNER_KEY); --dev = the shared dev project (ERP_DEV_OWNER_KEY).
Keys come from the environment or deploy/secrets.env; they are never printed.
"""
import base64, json, os, re, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIVE = 'https://erp-api.costareen.com/functions/v1/erp'
DEV = 'https://zukqxkcpmxcogbhkdpyw.costareen.com/functions/v1/erp'
OUT = os.environ.get('FLOWPIC_DIR', 'G:/flow-pics')


def secret(name):
    v = os.environ.get(name, '')
    if v:
        return v
    p = os.path.join(ROOT, 'deploy', 'secrets.env')
    if os.path.exists(p):
        for line in open(p, encoding='utf-8'):
            m = re.match(r'\s*(?:export\s+)?' + re.escape(name) + r'\s*=\s*(.*)$', line)
            if m:
                return m.group(1).strip().strip('"').strip("'")
    sys.exit('No ' + name + ' (environment or deploy/secrets.env).')


def call(dev, name, args):
    url, key = (DEV, secret('ERP_DEV_OWNER_KEY')) if dev else (LIVE, secret('ERP_OWNER_KEY'))
    body = json.dumps({'name': name, 'args': args, 'token': {'key': key, 'device': 'flowpic-pc'}}).encode()
    req = urllib.request.Request(url, data=body, method='POST', headers={'content-type': 'application/json', 'x-region': 'ap-southeast-1', 'user-agent': 'flowpic/1'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            j = json.loads(r.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        sys.exit('ERP answered ' + str(e.code) + ': ' + e.read().decode('utf-8', 'replace')[:300])
    if not j.get('ok', True) or j.get('error'):
        sys.exit('ERP refused: ' + str(j.get('error'))[:300])
    return j.get('result', j)


def folder(dev, jid=''):
    return os.path.join(OUT, 'dev' if dev else 'live', jid)


def cmd_fetch(dev, limit):
    r = call(dev, 'erpSocialFlowJobs', [{'limit': limit}])
    jobs = r.get('jobs', [])
    for j in jobs:
        d = folder(dev, j['id'])
        os.makedirs(d, exist_ok=True)
        photo = j.pop('photo', '') or ''
        if photo.startswith('data:'):
            ext = '.png' if 'image/png' in photo[:30] else '.jpg'
            open(os.path.join(d, 'ref' + ext), 'wb').write(base64.b64decode(photo.split(',', 1)[1]))
            j['ref'] = 'ref' + ext
        open(os.path.join(d, 'prompt.txt'), 'w', encoding='utf-8').write(j.get('prompt', ''))
        json.dump({**j, 'shop': r.get('shop', '')}, open(os.path.join(d, 'job.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(json.dumps({'waiting': len(jobs), 'folders': [folder(dev, j['id']) for j in jobs], 'titles': [j.get('title') for j in jobs]}, ensure_ascii=False))


def cmd_list(dev):
    r = call(dev, 'erpSocialFlowJobs', [{'limit': 5}])
    print(json.dumps([{k: j.get(k) for k in ('id', 'title', 'scene', 'created')} for j in r.get('jobs', [])], ensure_ascii=False, indent=1))


def cmd_send(dev, jid, path=''):
    d = folder(dev, jid)
    if not path:
        for n in ('out.jpg', 'out.jpeg', 'out.png', 'out.webp'):
            if os.path.exists(os.path.join(d, n)):
                path = os.path.join(d, n); break
    if not path or not os.path.exists(path):
        sys.exit('No finished picture: save it as ' + os.path.join(d, 'out.jpg'))
    ext = os.path.splitext(path)[1].lower()
    mime = {'.png': 'image/png', '.webp': 'image/webp'}.get(ext, 'image/jpeg')
    data = 'data:' + mime + ';base64,' + base64.b64encode(open(path, 'rb').read()).decode()
    r = call(dev, 'erpSocialFlowDone', [{'id': jid, 'data': data, 'model': os.environ.get('FLOWPIC_MODEL', 'flow-nano-banana')}])
    open(os.path.join(d, 'sent.txt'), 'w').write(json.dumps(r.get('asset', r), ensure_ascii=False)[:2000])
    print('sent', jid, (r.get('asset') or {}).get('status', r.get('already', '')))


def cmd_fail(dev, jid, why):
    call(dev, 'erpSocialFlowDone', [{'id': jid, 'failed': why[:200]}])
    print('marked failed', jid)


def run(dev, a):
    if a[0] == 'fetch':
        cmd_fetch(dev, int(a[1]) if len(a) > 1 else 2)
    elif a[0] == 'list':
        cmd_list(dev)
    elif a[0] == 'send' and len(a) >= 2:
        cmd_send(dev, a[1], a[2] if len(a) > 2 else '')
    elif a[0] == 'fail' and len(a) >= 3:
        cmd_fail(dev, a[1], ' '.join(a[2:]))
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    a = sys.argv[1:]
    dev = '--dev' in a
    a = [x for x in a if x != '--dev']
    biz = ''
    if '--biz' in a:
        i = a.index('--biz'); biz = (a[i + 1] if i + 1 < len(a) else '').lower(); del a[i:i + 2]
    if not a:
        sys.exit(__doc__)
    if not biz:
        run(dev, a)
    else:
        # the owner key works in its active business; step into the named one for this call only, then step back
        bz = call(dev, 'erpBusinesses', [])
        hit = [b for b in bz.get('businesses', []) if biz in str(b.get('name', '')).lower()]
        if len(hit) != 1:
            sys.exit('--biz ' + biz + ' matches ' + str(len(hit)) + ' businesses: ' + ', '.join(str(b.get('name')) for b in hit))
        start = bz.get('active')
        if start == hit[0]['id']:
            run(dev, a)
        else:
            call(dev, 'erpSetBusiness', [hit[0]['id']])
            try:
                run(dev, a)
            finally:
                call(dev, 'erpSetBusiness', [start])
