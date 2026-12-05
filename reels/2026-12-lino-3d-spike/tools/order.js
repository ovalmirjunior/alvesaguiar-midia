// Frame-order test (the kit_order.js test): PNG screenshots at a list of times forward, reversed, in a seeded shuffle on the same page, and the same shuffle on a fresh page.
// Pass when the four sha256 of each time are equal. Prints one JSON line and writes <out.json>.
// usage: NODE_PATH=/Users/valmirjunior/dev/vjmecha/node_modules node order.js <page a.html|b.html> <out.json> [--times a,b,c] [--query q]
const fs = require('fs'), crypto = require('crypto');
const { chromium } = require('playwright');
const S = require('./serve.js');
const { pos: [page, out], opt } = S.args(process.argv.slice(2));
if (!page || !out) { console.error('usage: order.js <page> <out.json> [--times a,b,c] [--query q]'); process.exit(2); }
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
function shuffle(a, seed) { a = a.slice(); let s = seed >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
const times = (opt.times || '0,1.5,3.5,6,9.5').split(',').map(Number);
const srv = S.serve({ build: opt.build || null });
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ args: S.launchArgs });
  const open = async () => {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('requestfailed', q => errs.push('requestfailed: ' + q.url())); p.on('response', r => { if (r.status() >= 400) errs.push('http ' + r.status() + ': ' + r.url()); });
    await p.goto(S.pageUrl(port, page, opt.query)); await p.waitForFunction('window.READY === true || window.ERROR', null, { timeout: 180000 });
    if (!(await p.evaluate('window.READY === true'))) throw new Error('page not ready: ' + await p.evaluate('window.ERROR'));
    return p;
  };
  const shoot = async (p, ts) => { const m = {}; for (const t of ts) { await p.evaluate(x => window.setT(x), t); m[t] = sha(await p.screenshot({ type: 'png' })); } return m };
  try {
    const p1 = await open(), sh = shuffle(times, 20261205);
    const fwd = await shoot(p1, times), rev = await shoot(p1, times.slice().reverse()), shf = await shoot(p1, sh);
    const p2 = await open(), fresh = await shoot(p2, sh);
    const mism = times.filter(t => !(fwd[t] === rev[t] && rev[t] === shf[t] && shf[t] === fresh[t]));
    const res = { page, query: opt.query || '', times, equal: mism.length === 0, mismatches: mism, errors: errs, shuffle_order: sh, sha256: { forward: fwd, reversed: rev, shuffled: shf, fresh_page: fresh } };
    fs.writeFileSync(out, JSON.stringify(res, null, 1));
    console.log(JSON.stringify({ page, times, equal: res.equal, mismatches: mism, errors: errs.length }));
  } catch (e) { console.log(JSON.stringify({ error: e.message })); process.exitCode = 3; }
  finally { await b.close(); srv.close(); }
});
