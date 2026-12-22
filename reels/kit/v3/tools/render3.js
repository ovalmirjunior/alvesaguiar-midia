// Offline render for desk kit v3 pages. Serves <pageDir>, this kit (/kit/v3/), and the shared three.js (/vendor/) and assets (/assets/), all read-only, with no network.
// usage: NODE_PATH=<dir with playwright> node render3.js <pageDir> <newOutDir> (--times 0,2.5 | --all | --range a:b | --order | --boxes) [--shared <dir>] [--query k=v&k2=v2] [--limit 900]
//   --range a:b  frames a to b-1 as jpg with their absolute numbers, no clip
//   --boxes      window.HERO with scene.boxes(t) for each hero time
// Page contract: index.html sets window.DUR (s), window.READY = true, window.setT(t) (may return a Promise that resolves when the frame is final).
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawnSync } = require('child_process');
const V3 = path.resolve(__dirname, '..');
const a = process.argv.slice(2);
const opt = k => { const i = a.indexOf('--' + k); return i < 0 ? null : (a[i + 1] || ''); };
const pageDir = path.resolve(a[0] || ''), out = path.resolve(a[1] || '');
const MODES = ['times', 'all', 'range', 'order', 'boxes'], KNOWN = [...MODES, 'shared', 'query', 'limit'];
const stop = (code, msg) => { console.log(JSON.stringify({ ok: false, error: msg })); process.exit(code); };
process.on('uncaughtException', e => stop(1, e.message.split('\n')[0]));      // no Playwright, a folder that cannot be made: still one JSON line
const { chromium } = require('playwright');
if (!a[0] || !a[1] || a[0].startsWith('--') || a[1].startsWith('--') || !fs.existsSync(path.join(pageDir, 'index.html'))) stop(2, 'need <pageDir> with index.html and <newOutDir>');
{ const given = a.slice(2).filter(x => x.startsWith('--')).map(x => x.slice(2)), bad = given.find((k, i) => !KNOWN.includes(k) || given.indexOf(k) !== i);
  if (bad !== undefined) stop(2, `unknown or repeated option --${bad}`);
  if (given.filter(k => MODES.includes(k)).length !== 1) stop(2, 'give exactly one of --times, --all, --range, --order, --boxes');
  for (const k of ['times', 'range', 'shared', 'query', 'limit']) if (given.includes(k) && (!opt(k) || opt(k).startsWith('--'))) stop(2, `--${k} needs a value`);
  const flat = a.slice(2).filter((x, i, l) => !x.startsWith('--') && !(i > 0 && ['--times', '--range', '--shared', '--query', '--limit'].includes(l[i - 1]))); if (flat.length) stop(2, `"${flat[0]}" belongs to no option`); }
const times = (opt('times') || '').split(',').map(x => x.trim() === '' ? NaN : Number(x));
if (a.includes('--times') && (!times.every(t => Number.isFinite(t) && t >= 0) || new Set(times.map(t => t.toFixed(3))).size !== times.length)) stop(2, '--times needs seconds, 0 or more, at least .001 apart, such as 0,2.5');
if (fs.existsSync(out) && (!fs.statSync(out).isDirectory() || fs.readdirSync(out).length)) stop(3, 'outDir is a file or not empty: use a new folder, never overwrite');
const shared = path.resolve(opt('shared') || path.dirname(V3));
for (const d of ['vendor', 'assets']) if (!fs.existsSync(path.join(shared, d))) stop(2, `no ${d}/ in ${shared}: pass --shared <dir>`);
let range = null;
if (a.includes('--range')) { const m = /^(\d+):(\d+)$/.exec(opt('range')); if (!m || +m[1] >= +m[2]) stop(2, '--range needs a:b with 0 <= a < b'); range = [+m[1], +m[2]]; }
fs.mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };
const roots = [['/vendor/', path.join(shared, 'vendor')], ['/assets/', path.join(shared, 'assets')], ['/kit/v3/', V3], ['/', pageDir]];
const srv = http.createServer((q, r) => {
  let u; try { u = path.posix.normalize(decodeURIComponent(q.url.split('?')[0])); } catch (e) { r.writeHead(400); return r.end(); }
  const [pre, root] = roots.find(([p]) => u.startsWith(p)) || roots[roots.length - 1];
  const f = path.join(root, u.slice(pre.length));
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
const limit = +(opt('limit') || 900) * 1000, started = Date.now();
if (!(limit > 0 && limit <= 2147483647)) stop(2, '--limit needs seconds, above 0 and at most 2147483');
const timer = setTimeout(() => stop(4, 'time limit reached'), limit);
srv.listen(0, '127.0.0.1', async () => {
  const origin = `http://127.0.0.1:${srv.address().port}`, errs = [];
  let code = 0, b = null, line;
  try {
    b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
    const open = async () => {
      const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
      let broke; const broken = new Promise((_, no) => { broke = no; }); broken.catch(() => {});      // an error before READY ends the run at once
      await p.route('**/*', rt => rt.request().url().startsWith(origin) || /^(data|blob):/.test(rt.request().url()) ? rt.continue() : (errs.push('blocked: ' + rt.request().url()), rt.abort()));
      p.on('pageerror', e => { errs.push('pageerror: ' + e.message); broke(new Error('the scene stopped: ' + e.message)); });
      p.on('console', m => { if (m.type() === 'error') { errs.push('console: ' + m.text()); broke(new Error('the scene stopped: ' + m.text().split('\n')[0])); } });
      await p.goto(`${origin}/index.html${opt('query') ? '?' + opt('query') : ''}`);
      await Promise.race([p.waitForFunction('window.READY === true', null, { timeout: 0 }), broken]);      // no limit of its own: --limit holds
      return p;
    };
    const shot = async (p, t, file, type) => { await p.evaluate(async t => { await window.setT(t); }, t); return p.screenshot({ path: file, type, ...(type === 'jpeg' ? { quality: 95 } : {}) }); };
    const p = await open(), dur = await p.evaluate('window.DUR'), n = Math.round(dur * 24), t0 = Date.now(); if (!(n > 0)) throw new Error('the page sets no window.DUR');
    const res = { ok: true, dur };
    if (a.includes('--boxes')) {
      res.hero = await p.evaluate(() => (window.HERO || []).map(h => ({ t: h.t, names: h.names, boxes: window.boxes(h.t).filter(b => h.names.includes(b.name)).map(b => ({ name: b.name, x0: +b.x0.toFixed(1), y0: +b.y0.toFixed(1), x1: +b.x1.toFixed(1), y1: +b.y1.toFixed(1), capPx: +b.capPx.toFixed(1) })) })));
      if (!res.hero.length) { res.ok = false; res.error = 'the page sets no window.HERO'; code = 1; }
      const lost = res.hero.flatMap(h => h.names.filter(x => !h.boxes.some(b => b.name === x)).map(x => `${x} at ${h.t}`));
      if (lost.length) { res.ok = false; res.error = 'no box for: ' + lost.join(', '); code = 1; }
    } else if (range) {
      if (range[1] > n) throw new Error(`--range ends at ${range[1]}, the page has ${n} frames`);
      for (let i = range[0]; i < range[1]; i++) await shot(p, i / 24, path.join(out, String(i).padStart(5, '0') + '.jpg'), 'jpeg');
      res.range = range; res.frames = range[1] - range[0];
    } else if (a.includes('--order')) {
      const ts = [0, .25, .5, .95].map(k => Math.floor(k * n) / 24), sha = x => crypto.createHash('sha256').update(x).digest('hex');
      const run = async (pg, list, tag) => { const m = {}; for (const t of list) m[t] = sha(await shot(pg, t, path.join(out, `${tag}-${t.toFixed(3)}.png`), 'png')); return m; };
      const f = await run(p, ts, 'fwd'), r = await run(p, [...ts].reverse(), 'rev'), x = await run(await open(), [ts[2], ts[0], ts[3], ts[1]], 'new');
      res.order_equal = ts.every(t => f[t] === r[t] && f[t] === x[t]); if (!res.order_equal) { res.ok = false; code = 1; }
    } else if (a.includes('--all')) {
      for (let i = 0; i < n; i++) await shot(p, i / 24, path.join(out, String(i).padStart(5, '0') + '.jpg'), 'jpeg');
      const mp4 = path.join(out, 'clip.mp4');
      const e = spawnSync('/opt/homebrew/bin/ffmpeg', ['-v', 'error', '-framerate', '24', '-i', path.join(out, '%05d.jpg'), '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], { timeout: Math.max(1, limit - (Date.now() - started)), killSignal: 'SIGKILL' });
      res.frames = n; res.mp4 = mp4;
      if (e.error || e.status !== 0) { res.ok = false; res.mp4 = null; res.error = 'ffmpeg failed: ' + (e.error ? e.error.message : e.signal || `exit ${e.status} ${e.stderr}`); code = 1; }
    } else {
      res.stills = [];
      for (const t of times) { const f = path.join(out, `t${t.toFixed(3)}.png`); await shot(p, t, f, 'png'); res.stills.push(f); }
    }
    res.seconds = +((Date.now() - t0) / 1000).toFixed(1); res.errors = errs; if (errs.length) { res.ok = false; code = code || 1; }
    line = res;
  } catch (e) { line = { ok: false, error: e.message, errors: errs }; code = 1; }
  // the limit holds until the browser is closed; the result is the last thing the tool prints
  try { if (b) await b.close(); } catch (e) { line.ok = false; line.error = line.error || 'the browser did not close: ' + e.message; code = 1; }
  clearTimeout(timer); srv.close(); process.exitCode = code; console.log(JSON.stringify(line));
});
