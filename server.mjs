// Server locale senza dipendenze: npm run dev, poi http://localhost:5173
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shell } from './js/shell.js';
const root = fileURLToPath(new URL('.', import.meta.url)), port = +process.env.PORT || 5173, bozze = join(root, 'bozze.json');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const PUB = /^(index\.html|thumb\.png|(js|css)[\\/][\w.-]+)$/;
createServer(async (q, r) => {
  const end = (c, b, t = 'application/json') => { r.writeHead(c, { 'content-type': t + '; charset=utf-8', 'cache-control': 'no-store' }); r.end(b); };
  try {
    const host = String(q.headers.host).replace(/:\d+$/, ''), path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (!['localhost', '127.0.0.1'].includes(host)) return end(403, '{}');
    if (path === '/__bozze' && q.method === 'GET') return end(200, await readFile(bozze, 'utf8').catch(() => '[]'));
    if (q.method === 'POST') { // solo dalla pagina stessa
      if (q.headers.origin !== 'http://' + q.headers.host || !/json/.test(q.headers['content-type'])) return end(403, '{}');
      let b = ''; for await (const c of q) { b += c; if (b.length > 4e6) return end(413, '{}'); } const j = JSON.parse(b); if (!Array.isArray(j)) return end(400, '{}');
      if (path === '/__bozze') await writeFile(bozze, JSON.stringify(j, null, 2)); else if (path === '/__pubblica') await writeFile(join(root, 'index.html'), shell(j)); else return end(404, '{}'); return end(200, '{"ok":true}'); }
    const f = normalize(path === '/' ? 'index.html' : path.slice(1)); if (!PUB.test(f)) return end(404, 'Non trovato', 'text/plain');
    end(200, await readFile(join(root, f)), T[extname(f)] || 'application/octet-stream');
  } catch { end(404, 'Non trovato', 'text/plain'); }
}).listen(port, '127.0.0.1', () => console.log(`Albero dei progetti: http://localhost:${port}`));
