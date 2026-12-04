// kit v2 safe-zone check (KITV2-PLAN section 5): a copy of kit/tools/kit_zones.js that requires ../../tools/kit_serve.js and changes only the rule.
// Per frame: DOM text boxes get the four v1 rules on every frame (y0 < 260, y1 > 1700, x1 > 886 while the box overlaps y 940 to 1846, px < 34).
// 3D text boxes get the four rules on every frame where window.CAMSTATE().dolly is false (a creep counts as a hold) and are only counted on dolly frames.
// Extra breaks: desk_edge (CAMSTATE().desk_ok false), dolly_len (a run of dolly frames over 48, one break per run) and dolly_share (dolly frames over 35% of the frames before end_t).
// end_t = the stage cues END when the page has one, else the duration. Runs with window.NO_RENDER: the page moves the scene and the camera for each frame without drawing it.
// usage: NODE_PATH=/Users/valmirjunior/dev/vjmecha/node_modules node kit_zones2.js <labrig> <out.json> [--query q] [--step n] [--page mesa.html]
// Prints one JSON line: {query, page, dur, frames, rects, rects_3d, rects_3d_in_dolly, dolly_frames, end_t, extent, breaks, min_px, min_px_by_comp, errors}. Pass: 0 breaks and 0 errors.
const fs = require('fs');
const { chromium } = require('playwright');
const K = require('../../tools/kit_serve.js');
const { pos: [labrig, out], opt } = K.args(process.argv.slice(2));
const page = opt.page || 'mesa.html', STEP = Math.max(1, Number(opt.step || 1)), query = opt.query || '';
K.requirePin(labrig, page);
const srv = K.serve(labrig);
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port; const errs = [];
  const b = await chromium.launch({ args: K.launchArgs });
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('requestfailed', q => errs.push('requestfailed: ' + q.url()));
    p.on('response', r => { if (r.status() >= 400) errs.push('http ' + r.status() + ': ' + r.url()); });
    await p.addInitScript(() => { window.NO_RENDER = true; });
    await p.goto(K.pageUrl(port, page, query));
    await p.waitForFunction('window.READY === true', null, { timeout: 180000 });
    const dur = await p.evaluate('window.DUR'); const n = Math.ceil(dur * 24);
    const endT = await p.evaluate(() => (window.KIT && window.KIT.stage && window.KIT.stage.cues && window.KIT.stage.cues.END) || null) || dur;
    const bad = []; let rects = 0, r3d = 0, r3dDolly = 0, dollyFrames = 0, run = 0, runFlag = false, dollyBefore = 0, framesBefore = 0, minPx = 1e9; const minComp = {}, seen = {};
    const ext = { minY: 1e9, maxY: -1e9, maxX1InBand: -1e9 };
    for (let f = 0; f < n; f += STEP) {
      const { rs, cs } = await p.evaluate(t => { window.setT(t); return { rs: window.TEXTRECTS(), cs: window.CAMSTATE ? window.CAMSTATE() : null }; }, f / 24);
      const dolly = !!(cs && cs.dolly);
      if (cs && cs.desk_ok === false) bad.push({ frame: f, t: +(f / 24).toFixed(3), why: 'desk_edge' });
      if (dolly) { dollyFrames++; run += STEP; if (run > 48 && !runFlag) { runFlag = true; bad.push({ frame: f, t: +(f / 24).toFixed(3), why: 'dolly_len' }) } } else { run = 0; runFlag = false }
      if (f / 24 < endT) { framesBefore++; if (dolly) dollyBefore++ }
      for (const q of rs) {
        rects++; if (q.src === '3d') { r3d++; if (dolly) { r3dDolly++; continue } }
        const band = q.y1 > 940 && q.y0 < 1846, px = q.px == null ? 1e9 : q.px;
        minPx = Math.min(minPx, px); minComp[q.comp] = Math.min(minComp[q.comp] ?? 1e9, px);
        const k = q.src + ':' + q.comp + ':' + q.text, s = seen[k] || (seen[k] = { minY: 1e9, maxY: -1e9, maxX1InBand: -1e9, minPx: 1e9, frames: 0 });
        s.frames++; s.minY = Math.min(s.minY, Math.round(q.y0)); s.maxY = Math.max(s.maxY, Math.round(q.y1)); s.minPx = Math.min(s.minPx, +px.toFixed(1)); if (band) s.maxX1InBand = Math.max(s.maxX1InBand, Math.round(q.x1));
        ext.minY = Math.min(ext.minY, q.y0); ext.maxY = Math.max(ext.maxY, q.y1); if (band) ext.maxX1InBand = Math.max(ext.maxX1InBand, q.x1);
        const why = []; if (q.y0 < 260) why.push('y0<260'); if (q.y1 > 1700) why.push('y1>1700'); if (band && q.x1 > 886) why.push('x1>886'); if (px < 34) why.push('px<34');
        if (why.length) bad.push({ frame: f, t: +(f / 24).toFixed(3), why: why.join(','), ...q });
      }
    }
    if (framesBefore && dollyBefore / framesBefore > .35) bad.push({ frame: -1, t: null, why: 'dolly_share', share: +(dollyBefore / framesBefore).toFixed(3) });
    const rd = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v >= 1e9 ? null : +v.toFixed(1)]));
    fs.writeFileSync(out, JSON.stringify({ query, page, dur, frames: n, step: STEP, rects, rects_3d: r3d, rects_3d_in_dolly: r3dDolly, dolly_frames: dollyFrames, end_t: endT, extent: ext, breaks: bad.length, first_breaks: bad.slice(0, 60), min_px: minPx, min_px_by_comp: rd(minComp), texts: seen, errors: errs }, null, 1));
    console.log(JSON.stringify({ query, page, dur, frames: n, step: STEP, rects, rects_3d: r3d, rects_3d_in_dolly: r3dDolly, dolly_frames: dollyFrames, end_t: endT, extent: ext, breaks: bad.length, min_px: minPx >= 1e9 ? null : +minPx.toFixed(1), min_px_by_comp: rd(minComp), errors: errs.length }));
  } finally { await b.close(); srv.close(); }
});
