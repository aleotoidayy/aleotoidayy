// Builds profile/preview.html (README layout at GitHub's width, light and dark) and serves it locally.
// Usage: node profile/preview.mjs [port]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { root } from './lib/data.mjs';

const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const body = (mode) => readme
  .replace(/<picture>.*?<img src="profile\/cards\/([^"]+?)-light\.svg"(.*?)><\/picture>/g, (_, id, rest) => `<img src="cards/${id}-${mode}.svg"${rest}>`)
  .replace(/<!--.*?-->/g, '');

const html = `<title>Profile README preview</title>
<meta name="claude:search" content="Preview of a GitHub profile README made of animated square-grid cards. Shows the same cards in a light and a dark panel at GitHub's README width. Also known as a README card preview.">
<style>
  body{margin:0;padding-block:8px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));font:14px system-ui,sans-serif;background:#eef0f2;color:#555}
  h2{margin:28px 0 10px;text-align:center;font-weight:600}
  .panel{box-sizing:border-box;width:888px;max-width:100%;margin:0 auto 24px;padding:24px;border-radius:8px;border:1px solid #d0d7de}
  .panel img{vertical-align:top;margin:2px 0}
  .light{background:#fff}.dark{background:#0d1117}
</style>
<h2>Light (GitHub README width)</h2><div class="panel light">${body('light')}</div>
<h2>Dark</h2><div class="panel dark">${body('dark')}</div>`;
fs.writeFileSync(path.join(root, 'profile/preview.html'), html);
console.log('Wrote profile/preview.html');

const port = Number(process.argv[2]) || 4173;
if (process.argv.includes('--no-serve')) process.exit(0);
const types = { '.html': 'text/html', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const file = path.join(root, 'profile', req.url === '/' ? 'preview.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(path.join(root, 'profile')) || !fs.existsSync(file)) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Preview: http://localhost:${port}`));
