// Genera anteprima/albero.gif, l'animazione per il profilo GitHub: npm run anteprima
// Richiede ffmpeg e, solo la prima volta: npm install, poi npx playwright install chromium
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_LOCALE = 'http://127.0.0.1:5173/', LIMITE = 5e6;
const FPS = 20, FOTOGRAMMI = 120, SFUMA = 16; // 6 secondi in ciclo continuo; gli ultimi fotogrammi sfumano nell'inizio
// Tentativi in ordine, larghezza e tolleranza: un pixel che cambia meno della tolleranza resta fermo e non pesa.
const TENTATIVI = [[800, 6], [800, 9], [800, 12], [800, 16], [720, 16], [640, 16]];
const root = fileURLToPath(new URL('..', import.meta.url)), uscita = join(root, 'anteprima', 'albero.gif');

const ffmpeg = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 2 ** 30 }); if (r.error) throw new Error(r.error.code === 'ENOENT' ? 'ffmpeg non trovato. Su Windows: winget install Gyan.FFmpeg' : r.error.message); if (r.status) throw new Error(String(r.stderr)); return r.stdout; };
const acceso = () => fetch(URL_LOCALE).then(r => r.ok, () => false);

// Albero già cresciuto e inquadratura ferma: si muovono solo energia, foglie, orbite e progetti.
async function cattura(browser, dir) {
  // Finestra doppia rispetto alla GIF: il sito usa la qualità piena e la riduzione ammorbidisce i bordi.
  const page = await browser.newPage({ viewport: { width: 1600, height: 840 } });
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); // il tempo lo decide solo questo script
  // Solo per la GIF: la nebulosa sta ferma, così non pesa e resta sfumata. Il sito non cambia.
  await page.route('**/js/spazio.js', async r => { const t = await (await r.fetch()).text(), cerca = 'uniform sampler2D tN;uniform float uTime,uWarp;'; if (!t.includes(cerca)) console.warn('Nebulosa non bloccata: aggiorna scripts/anteprima.mjs'); await r.fulfill({ contentType: 'text/javascript', body: t.replace(cerca, 'uniform sampler2D tN;uniform float uWarp;const float uTime=9.;') }); });
  await page.goto(URL_LOCALE);
  await page.waitForFunction(() => window.__app?.view, null, { polling: 100 });
  await page.addStyleTag({ content: '#guida,#barra,#primo,#nome{display:none!important}' });
  await page.evaluate(() => { const v = window.__app.view; if (!v.frame) throw new Error('Serve WebGL2'); v.stop(); let t = 1000; window.__passo = () => { v.view(.45, .1, 13); v.frame(t += 50, true); }; for (let i = 0; i < 200; i++) window.__passo(); });
  for (let i = 0; i < FOTOGRAMMI + SFUMA; i++) {
    const png = await page.evaluate(() => { window.__passo(); return document.getElementById('scena').toDataURL('image/png').split(',')[1]; });
    await writeFile(join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(png, 'base64'));
  }
  await page.close();
}

// Chiude il ciclo con una dissolvenza.
function ciclo(dir, w, h) {
  const Z = w * h * 3, r = ffmpeg(['-i', join(dir, 'f%04d.png'), '-vf', `scale=${w}:${h}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']), o = Buffer.alloc(FOTOGRAMMI * Z), inizio = FOTOGRAMMI - SFUMA;
  for (let f = 0; f < FOTOGRAMMI; f++) { const a = (f + SFUMA) * Z, k = Math.max(0, (f - inizio + 1) / (SFUMA + 1)); if (!k) r.copy(o, f * Z, a, a + Z); else for (let i = 0; i < Z; i++) o[f * Z + i] = Math.round(r[a + i] * (1 - k) + r[(f - inizio) * Z + i] * k); }
  return o;
}
function gif(quadri, w, h, soglia) {
  const o = Buffer.from(quadri), Z = w * h * 3;
  for (let i = Z; i < o.length; i += 3) { const p = i - Z; if (Math.abs(o[i] - o[p]) <= soglia && Math.abs(o[i + 1] - o[p + 1]) <= soglia && Math.abs(o[i + 2] - o[p + 2]) <= soglia) { o[i] = o[p]; o[i + 1] = o[p + 1]; o[i + 2] = o[p + 2]; } }
  return ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-framerate', String(FPS), '-i', '-', '-filter_complex', 'split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', '-f', 'gif', '-'], o);
}

let server, browser; const tmp = await mkdtemp(join(tmpdir(), 'albero-'));
try {
  if (!await acceso()) {
    server = spawn(process.execPath, [join(root, 'server.mjs')], { stdio: 'ignore', env: { ...process.env, PORT: '5173' } });
    for (let i = 0; i < 50 && !await acceso(); i++) await new Promise(r => setTimeout(r, 100));
    if (!await acceso()) throw new Error('Il server locale non si avvia: prova npm run dev');
  }
  const { chromium } = await import('playwright');
  browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])] });
  await mkdir(join(root, 'anteprima'), { recursive: true });
  await cattura(browser, tmp);
  let quadri, prima, finale;
  for (const [w, soglia] of TENTATIVI) {
    const h = Math.round(w * 420 / 800 / 2) * 2; if (w !== prima) { quadri = ciclo(tmp, w, h); prima = w; }
    const b = gif(quadri, w, h, soglia); console.log(`${FPS} fps, ${w} px, tolleranza ${soglia}: ${(b.length / 1e6).toFixed(2)} MB`);
    if (b.length < LIMITE) { finale = b; break; }
  }
  if (!finale) throw new Error('La GIF supera 5 MB anche alla dimensione minima');
  await writeFile(uscita, finale); console.log('Creata anteprima/albero.gif');
} finally { await browser?.close(); server?.kill(); await rm(tmp, { recursive: true, force: true }); }
