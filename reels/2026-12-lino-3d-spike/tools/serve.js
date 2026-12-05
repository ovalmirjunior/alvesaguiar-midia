// Static file server for the lino-3d spike pages: bound to 127.0.0.1, root = /Users/valmirjunior/dev/alvesaguiar-midia/reels/ (so /kit/vendor/three-0.169.0/... and
// /2026-12-lino-3d-spike/labrig/a.html resolve). Optional: an extra folder served under /build/ (test pages and fixtures; never part of the deliverable).
// As a module:  const { serve, pageUrl } = require('./serve.js');  const srv = serve({ build }); srv.listen(0, '127.0.0.1', ...)
// As a command: node serve.js [--port n] [--build dir]   (port 0 = a free port; prints one JSON line {port, url} and keeps running until it is killed)
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');                 // .../reels
const SPIKE = '/2026-12-lino-3d-spike/labrig/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.obj': 'text/plain', '.txt': 'text/plain' };

function serve({ build = null } = {}) {
  return http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    let base = ROOT, rel = u;
    if (build && u.startsWith('/build/')) { base = path.resolve(build); rel = u.slice('/build'.length); }
    const f = path.join(base, path.normalize(rel));
    if (!f.startsWith(base) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('not found'); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(r);
  });
}
const pageUrl = (port, page, query) => `http://127.0.0.1:${port}${page.startsWith('/') ? '' : SPIKE}${page}${query ? (page.includes('?') ? '&' : '?') + query : ''}`;
const args = argv => { const pos = [], opt = {}; for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) { opt[argv[i].slice(2)] = argv[i + 1]; i++; } else pos.push(argv[i]); } return { pos, opt }; };
const launchArgs = ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];

module.exports = { serve, pageUrl, args, launchArgs, ROOT };

if (require.main === module) {
  const { opt } = args(process.argv.slice(2));
  const srv = serve({ build: opt.build || null });
  srv.listen(Number(opt.port || 0), '127.0.0.1', () => { const port = srv.address().port; console.log(JSON.stringify({ port, url: `http://127.0.0.1:${port}${SPIKE}a.html` })); });
}
