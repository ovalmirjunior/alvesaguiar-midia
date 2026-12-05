// Render a spike page to JPEG frames at 30 fps: <outdir>/00000.jpg ... (quality 92, viewport 1080x1920, deviceScaleFactor 1), in time order.
// File names carry the true frame number (with --step 10: 00000, 00010, ...). Also writes <outdir>/render.json:
//   frames written, total seconds, seconds per frame, the WebGL renderer string, the peak resident memory (MB) of the browser process tree (ps every 0.5 s),
//   and the mouth values per frame (window.MOUTH).
// usage: NODE_PATH=/Users/valmirjunior/dev/vjmecha/node_modules node render.js <page a.html|b.html> <outdir> [--step n] [--from s] [--to s] [--query q] [--build dir]
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { chromium } = require('playwright');
const S = require('./serve.js');
const { pos: [page, out], opt } = S.args(process.argv.slice(2));
if (!page || !out) { console.error('usage: render.js <page> <outdir> [--step n] [--from s] [--to s] [--query q] [--build dir]'); process.exit(2); }
const FPS = 30, step = Math.max(1, Number(opt.step || 1));

// resident memory (MB) of the Chromium processes that descend from this node process
function browserRssMB() {
  return new Promise(res => cp.execFile('ps', ['-A', '-o', 'pid=,ppid=,rss=,command='], { maxBuffer: 1 << 24 }, (e, so) => {
    if (e) return res(0);
    const rows = so.split('\n').map(l => l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map(m => ({ pid: +m[1], ppid: +m[2], rss: +m[3], cmd: m[4] }));
    const kids = new Map(); for (const r of rows) { if (!kids.has(r.ppid)) kids.set(r.ppid, []); kids.get(r.ppid).push(r); }
    let sum = 0; const stack = [...(kids.get(process.pid) || [])];
    while (stack.length) { const r = stack.pop(); if (/chrom|headless_shell/i.test(r.cmd)) sum += r.rss; stack.push(...(kids.get(r.pid) || [])); }
    res(sum / 1024);
  }));
}

const srv = S.serve({ build: opt.build || null });
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port, errs = [];
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: S.launchArgs });
  let peak = 0, sampling = true;
  const sampler = (async () => { while (sampling) { peak = Math.max(peak, await browserRssMB()); await new Promise(r => setTimeout(r, 500)); } })();
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('requestfailed', q => errs.push('requestfailed: ' + q.url())); p.on('response', r => { if (r.status() >= 400) errs.push('http ' + r.status() + ': ' + r.url()); });
    await p.goto(S.pageUrl(port, page, opt.query));
    try { await p.waitForFunction('window.READY === true || window.ERROR', null, { timeout: 180000 }); } catch (e) { errs.push('timeout waiting for READY'); }
    const ready = await p.evaluate('window.READY === true'), perr = await p.evaluate('window.ERROR || null');
    if (!ready) { console.log(JSON.stringify({ error: 'page not ready', page_error: perr, errors: errs })); process.exitCode = 3; return; }
    const renderer = await p.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
      if (!c) return 'no webgl'; const e = c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER); });
    const dur = await p.evaluate('window.DUR');
    const f0 = Math.max(0, Math.round(Number(opt.from || 0) * FPS)), f1 = Math.min(Math.ceil(dur * FPS), Math.ceil(Number(opt.to ?? dur) * FPS));
    const mouth = {}; let written = 0; const t0 = Date.now();
    for (let f = f0; f < f1; f += step) {
      const t = f / FPS;
      mouth[f] = await p.evaluate(x => { window.setT(x); return window.MOUTH(x); }, t);
      await p.screenshot({ path: path.join(out, String(f).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 }); written++;
    }
    const secs = (Date.now() - t0) / 1000;
    peak = Math.max(peak, await browserRssMB());
    const res = { page, query: opt.query || '', fps: FPS, dur, from_frame: f0, to_frame: f1, step, frames: written, total_seconds: +secs.toFixed(2), sec_per_frame: +(secs / written).toFixed(4),
      renderer, peak_rss_mb: +peak.toFixed(0), errors: errs, mouth };
    fs.writeFileSync(path.join(out, 'render.json'), JSON.stringify(res));
    console.log(JSON.stringify({ ...res, mouth: undefined }));
  } finally { sampling = false; await sampler; await b.close(); srv.close(); }
});
