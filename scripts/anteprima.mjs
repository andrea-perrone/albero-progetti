// Genera anteprima/albero.gif, l'animazione per il profilo GitHub: npm run anteprima
// Richiede ffmpeg e, solo la prima volta: npm install, poi npx playwright install chromium
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, stat, writeFile, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_LOCALE = 'http://127.0.0.1:5173/', DURATA = 8, LIMITE = 5e6;
// Pochi colori per restare leggeri: questi campioni, usati solo per la tavolozza, tengono verdi i segnaposto dei progetti.
const VERDI = ['4f7f3a', '86b83a', 'b4e84a', 'd6f58a', 'ecffc4'].map((c, i) => `drawbox=x=${i * 60}:y=0:w=60:h=60:color=0x${c}:t=fill`).join();
// Tentativi in ordine: prima meno fotogrammi al secondo, poi meno larghezza.
const TENTATIVI = [[12.5, 800], [10, 800], [100 / 12, 800], [100 / 12, 720], [100 / 12, 640], [100 / 12, 560]];
const root = fileURLToPath(new URL('..', import.meta.url)), uscita = join(root, 'anteprima', 'albero.gif');

const ffmpeg = args => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'utf8' }); if (r.error) throw new Error('ffmpeg non trovato. Su Windows: winget install Gyan.FFmpeg'); if (r.status) throw new Error(r.stderr); };
const acceso = () => fetch(URL_LOCALE).then(r => r.ok, () => false);

async function cattura(browser, fps, dir) {
  // Finestra doppia rispetto alla GIF: il sito usa la qualità piena e la riduzione ammorbidisce i bordi.
  const page = await browser.newPage({ viewport: { width: 1600, height: 840 } });
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); // il tempo lo decide solo questo script
  await page.goto(URL_LOCALE);
  await page.waitForFunction(() => window.__app?.view, null, { polling: 100 });
  await page.addStyleTag({ content: '#guida,#barra,#primo,#nome{display:none!important}' });
  await page.evaluate(() => { const v = window.__app.view; if (!v.frame) throw new Error('Serve WebGL2'); v.stop(); window.__t = 1000; for (let i = 0; i < 18; i++) { v.frame(window.__t, true); window.__t += 50; } }); // parte quando spuntano le radici
  const n = Math.round(DURATA * fps), passi = Math.ceil(1000 / fps / 50), dt = 1000 / fps / passi; // mai oltre 50 ms per passo
  for (let i = 0; i < n; i++) {
    const png = await page.evaluate(({ passi, dt }) => {
      const v = window.__app.view;
      for (let k = 0; k < passi; k++) {
        const s = (window.__t - 1000) / 1000, x = Math.min(1, Math.max(0, (s - 4.4) / 2.4)), e = x * x * (3 - 2 * x);
        v.view(.12 + .42 * e, .1, 13.6); v.frame(window.__t, true); window.__t += dt; // cresce, sboccia, ruota, si ferma
      }
      return document.getElementById('scena').toDataURL('image/png').split(',')[1];
    }, { passi, dt });
    await writeFile(join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(png, 'base64'));
  }
  await page.close();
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
  const gif = join(tmp, 'albero.gif'); let dir, prima, ok = false;
  for (const [fps, largo] of TENTATIVI) {
    if (fps !== prima) { dir = await mkdtemp(join(tmp, 'q-')); await cattura(browser, fps, dir); prima = fps; }
    ffmpeg(['-framerate', String(fps), '-i', join(dir, 'f%04d.png'), '-filter_complex', `scale=${largo}:-2:flags=lanczos,hqdn3d=4:4:3:3,split[a][b];[a]${VERDI},palettegen=max_colors=64:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`, '-loop', '0', gif]);
    const { size } = await stat(gif); console.log(`${fps.toFixed(1)} fps, ${largo} px: ${(size / 1e6).toFixed(2)} MB`);
    if (size < LIMITE) { ok = true; break; }
  }
  if (!ok) throw new Error('La GIF supera 5 MB anche alla dimensione minima');
  await copyFile(gif, uscita); console.log('Creata anteprima/albero.gif');
} finally { await browser?.close(); server?.kill(); await rm(tmp, { recursive: true, force: true }); }
