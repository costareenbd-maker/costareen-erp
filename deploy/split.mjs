// perf-1 (15 Dec 2026): the published page is split so the first paint does not wait for 6 MB of HTML.
// web/app.html stays one hand-written file; only the published copy changes, after minify.mjs:
//   - the head and the first small blocks of the body stay inline (theme, splash, boot: they must run before the first paint);
//   - every long run of <script>/<style> blocks in the body (blocks with only white space between them) becomes one
//     stylesheet + one script file under /a/, named by their content hash, so browsers keep them for a year and only the
//     small page is fetched on each open (_headers: /a/* immutable).
// Order is kept: each run's CSS keeps its place in the cascade; its scripts run in the same order, still synchronously,
// at the same point of the page. A run's scripts now share one file, so the file is compiled once here first (a clash
// between two blocks' top-level let/const would stop the deploy instead of breaking the page).
//   node deploy/split.mjs <dir>/index.html            (in place; writes <dir>/a/*)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import path from 'node:path';

const MIN_RUN = 20000;   // runs smaller than this stay inline (the early theme / boot blocks)
const file = process.argv[2];
const s = readFileSync(file, 'utf8');
const body = s.search(/<body[\s>]/i);
if (body < 0) { console.error('split: no <body> in', file); process.exit(1); }
const dir = path.join(path.dirname(file), 'a');
mkdirSync(dir, { recursive: true });

// relative url(...) in CSS was relative to the page (/); from /a/x.css it must say so
const absUrls = (css) => css.replace(/url\(\s*(['"]?)(?!data:|https?:|\/|#|blob:|about:)([^'")]+)\1\s*\)/gi, (m, q, u) => 'url(' + q + '/' + u.replace(/^\.\//, '') + q + ')');
const hash = (t) => createHash('sha256').update(t).digest('hex').slice(0, 12);

const re = /<(script|style)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
re.lastIndex = body;
const runs = []; let cur = null;
for (let m; (m = re.exec(s));) {
  const [all, tag, attrs, text] = m;
  const plain = !attrs || !attrs.trim();     // a src=, id=, type= block stays where it is, as it is
  const gapOk = cur && !s.slice(cur.end, m.index).replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!plain) { cur = null; continue; }
  if (!gapOk) { cur = { start: m.index, end: 0, blocks: [] }; runs.push(cur); }
  cur.blocks.push({ tag: tag.toLowerCase(), text });
  cur.end = m.index + all.length;
}

let out = '', pos = 0, n = 0, files = [];
for (const r of runs) {
  const size = r.blocks.reduce((a, b) => a + b.text.length, 0);
  if (size < MIN_RUN) continue;
  n++;
  const css = r.blocks.filter((b) => b.tag === 'style').map((b) => absUrls(b.text)).join('\n');
  // ';' first: no block may turn the whole file strict, and no block can run into the next one
  const js = ';' + r.blocks.filter((b) => b.tag === 'script').map((b) => b.text).join('\n;\n') + '\n';
  try { new vm.Script(js, { filename: 'run' + n + '.js' }); } catch (e) { console.error('split: run ' + n + ' does not compile as one file:', e.message); process.exit(1); }
  let tags = '';
  if (css.trim()) { const f = 'r' + n + '.' + hash(css) + '.css'; writeFileSync(path.join(dir, f), css); files.push([f, css.length]); tags += '<link rel="stylesheet" href="/a/' + f + '">'; }
  if (js.trim() !== ';') { const f = 'r' + n + '.' + hash(js) + '.js'; writeFileSync(path.join(dir, f), js); files.push([f, js.length]); tags += '<script src="/a/' + f + '"></script>'; }
  out += s.slice(pos, r.start) + tags;
  pos = r.end;
}
out += s.slice(pos);
// start the big files while the head is still being read
const pre = files.map(([f]) => '<link rel="preload" href="/a/' + f + '" as="' + (f.endsWith('.css') ? 'style' : 'script') + '">').join('');
out = /<meta charset="utf-8">/i.test(out) ? out.replace(/<meta charset="utf-8">/i, (m) => m + pre) : out.replace(/<head>/i, '<head>' + pre);
writeFileSync(file, out);
console.log('split', file, s.length, '->', out.length, 'bytes;', files.map(([f, l]) => f + ' ' + l).join(', '));
