// Genera anteprima/albero.webp, l'animazione per il profilo GitHub: npm run anteprima
// Richiede ffmpeg e, solo la prima volta: npm install, poi npx playwright install chromium
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_LOCALE = 'http://127.0.0.1:5173/', LIMITE = 5e6, L = 800, A = 420;
const FPS = 15, SFUMA = 6, POSE = 14, FERMO = 5; // POSE: istanti fusi in ogni fotogramma quando la camera si muove; FERMO: differenze più piccole di così non vengono ridisegnate
const QUALITA = [84, 80, 76, 72, 68, 64, 60, 56, 52, 48, 44, 40]; // si tiene la più alta che resta sotto il limite
const root = fileURLToPath(new URL('..', import.meta.url)), uscita = join(root, 'anteprima', 'albero.webp');

// Un'unica ripresa continua, senza tagli: [secondo, rotazione, altezza, distanza, punto guardato]. 'gemma' è il primo progetto.
// Finisce dove comincia, così anche il ciclo non ha stacchi. Le pause pesano pochissimo: lasciano peso, e quindi qualità, ai movimenti.
const CENTRO = [0, 1.5, 0], DURATA = 12.4, SCIA = .95; // SCIA: quota di fotogramma in cui il movimento lascia la scia
const RIPRESA = [
  [0, .389, .07, 19, CENTRO], [1.2, .389, .07, 19, CENTRO], // l'albero intero, da davanti
  [3.5, -.1, .62, 25, [0, -1.4, 0]], [4.4, -.1, .62, 25, [0, -1.4, 0]], // dall'alto: si specchia nel vuoto
  [7.1, .98, .1, 2.4, 'gemma'], [8.2, .98, .1, 2.4, 'gemma'], // lo smeraldo
  [9.5, 1.1, .05, 2.7, [4.5, 2.75, 1.3]], [10.2, 1.1, .05, 2.7, [4.5, 2.75, 1.3]], // foglie di marmo e rami d'oro
  [12.2, .389, .07, 19, CENTRO], // di nuovo da davanti
];

const esegui = args => new Promise((ok, ko) => { const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args]); let e = ''; p.stderr.on('data', d => e += d); p.on('error', x => ko(new Error(x.code === 'ENOENT' ? 'ffmpeg non trovato. Su Windows: winget install Gyan.FFmpeg' : x.message))); p.on('close', c => c ? ko(new Error(e)) : ok()); });
const acceso = () => fetch(URL_LOCALE).then(r => r.ok, () => false);

async function cattura(browser, dir) {
  // Finestra doppia rispetto al risultato: la riduzione ammorbidisce i bordi.
  const page = await browser.newPage({ viewport: { width: L * 2, height: A * 2 } });
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); // il tempo lo decide solo questo script
  // Solo per l'animazione: niente ondeggio delle foglie, impulsi di luce né grana, così le pause restano nitide e leggere. Il sito non cambia.
  await page.route('**/js/scene-marmo.js', async r => { let t = await (await r.fetch()).text(); for (const [a, b] of [['float sw=sin(uTime*(.55+aL.y*.7)+aL.y*40.)*.1;', 'float sw=sin(aL.y*40.)*.1;'], ['cos(uTime*.4+aL.y*30.)', 'cos(aL.y*30.)'], ['43758.5453)-.5)/160.', '43758.5453)-.5)*0.'], ['mod(uTime*.115,1.9)-.2', '-9.']]) { if (!t.includes(a)) console.warn('Da aggiornare in scripts/anteprima.mjs: ' + a); t = t.replaceAll(a, b); } await r.fulfill({ contentType: 'text/javascript', body: t }); });
  await page.goto(URL_LOCALE);
  await page.waitForFunction(() => window.__app?.view, null, { polling: 100 });
  const n = await page.evaluate(({ RIPRESA, DURATA, SCIA, L, A, FPS, SFUMA, POSE }) => {
    const v = window.__app.view, scena = document.getElementById('scena'); if (!v.dove) throw new Error('Serve il tema Marmo con WebGL2'); v.stop();
    const id = JSON.parse(document.getElementById('progetti').textContent)[0]?.id, gemma = id ? v.dove(id) : [2.4, 1.6, .5];
    const c = Object.assign(document.createElement('canvas'), { width: L, height: A }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    const morbido = x => x * x * x * (x * (x * 6 - 15) + 10), mix = (a, b, f) => a + (b - a) * f;
    // tra due inquadrature la distanza cambia in proporzione: lo zoom resta uniforme
    const camera = x => { const k = RIPRESA; let i = 0; while (i < k.length - 2 && x > k[i + 1][0]) i++; const a = k[i], b = k[i + 1], f = morbido(Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))), z = a[3] * (b[3] / a[3]) ** f, p = a[4] === 'gemma' ? gemma : a[4], q = b[4] === 'gemma' ? gemma : b[4], w = a[3] === b[3] ? f : (a[3] - z) / (a[3] - b[3]); return [mix(a[1], b[1], f), mix(a[2], b[2], f), z, p.map((e, j) => mix(e, q[j], w))]; };
    let t = 1000; for (let i = 0; i < 170; i++) v.frame(t += 50, true);
    window.__quadro = m => { const ferma = String(camera(m / FPS)) === String(camera((m + SCIA) / FPS)), pose = ferma ? 1 : POSE; for (let p = 0; p < pose; p++) { v.view(...camera((m + p / pose * SCIA) / FPS)); v.frame(t += 1000 / FPS / pose, true); g.globalAlpha = 1 / (p + 1); g.drawImage(scena, 0, 0, L, A); } return c.toDataURL('image/png').split(',')[1]; };
    return Math.round(DURATA * FPS) + SFUMA;
  }, { RIPRESA, DURATA, SCIA, L, A, FPS, SFUMA, POSE });
  for (let i = 0; i < n; i++) await writeFile(join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(await page.evaluate(i => window.__quadro(i), i), 'base64'));
  await page.close(); return n;
}

// Chiude il ciclo: a camera ferma gli ultimi istanti sfumano nei primi, così anche i petali non saltano.
async function monta(dir, n) {
  await esegui(['-framerate', String(FPS), '-i', join(dir, 'f%04d.png'), '-filter_complex', `[0:v]format=gbrp,colorlevels=rimin=.045:gimin=.045:bimin=.05,split=3[a][b][c];[a]trim=start_frame=${n - SFUMA},setpts=PTS-STARTPTS[coda];[b]trim=end_frame=${SFUMA},setpts=PTS-STARTPTS[testa];[c]trim=start_frame=${SFUMA}:end_frame=${n - SFUMA},setpts=PTS-STARTPTS[corpo];[coda][testa]xfade=transition=fade:duration=${(SFUMA - 1) / FPS}:offset=0[giro];[giro][corpo]concat=n=2:v=1[o]`, '-map', '[o]', '-f', 'rawvideo', '-pix_fmt', 'rgb24', join(dir, 'ciclo.rgb')]);
  // nelle pause i pixel quasi uguali restano identici: niente sfarfallio e molto meno peso
  const o = await readFile(join(dir, 'ciclo.rgb')), Z = L * A * 3;
  for (let i = Z; i < o.length; i += 3) { const p = i - Z; if (Math.abs(o[i] - o[p]) <= FERMO && Math.abs(o[i + 1] - o[p + 1]) <= FERMO && Math.abs(o[i + 2] - o[p + 2]) <= FERMO) { o[i] = o[p]; o[i + 1] = o[p + 1]; o[i + 2] = o[p + 2]; } }
  await writeFile(join(dir, 'ciclo.rgb'), o);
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
  const n = await cattura(browser, tmp); await browser.close(); browser = null; await monta(tmp, n);
  let scelta;
  for (let i = 0; i < QUALITA.length && !scelta; i += 4) { // quattro qualità alla volta, in parallelo
    const gruppo = await Promise.all(QUALITA.slice(i, i + 4).map(async q => { const f = join(tmp, `q${q}.webp`); await esegui(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${L}x${A}`, '-framerate', String(FPS), '-i', join(tmp, 'ciclo.rgb'), '-c:v', 'libwebp_anim', '-quality', String(q), '-compression_level', '5', '-loop', '0', f]); return { q, f, peso: (await stat(f)).size }; }));
    for (const g of gruppo) console.log(`qualità ${g.q}: ${(g.peso / 1e6).toFixed(2)} MB`);
    scelta = gruppo.find(g => g.peso < LIMITE);
  }
  if (!scelta) throw new Error("L'animazione supera 5 MB anche alla qualità minima");
  await writeFile(uscita, await readFile(scelta.f)); console.log(`Creata anteprima/albero.webp, qualità ${scelta.q}`);
} finally { await browser?.close(); server?.kill(); await rm(tmp, { recursive: true, force: true }); }
