// Genera l'animazione per il profilo GitHub: npm run anteprima
// anteprima/albero.avif è un video AV1 dentro un'immagine: parte da solo, in ciclo, a 30 fotogrammi al secondo. anteprima/albero.webp è la riserva per i browser che non lo leggono.
// Richiede ffmpeg e, solo la prima volta: npm install, poi npx playwright install chromium
import { spawn } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_LOCALE = 'http://127.0.0.1:5173/', LIMITE = 5e6, L = 800, A = 420;
const FPS = 30, SFUMA = 12, POSE = 14, FERMO = 5; // POSE: massimo di istanti fusi in un fotogramma, quando la camera corre; FERMO: nel WebP le differenze più piccole di così non vengono ridisegnate
const CRF = [24, 26, 28, 30, 32, 34, 37, 40], QUALITA = [76, 70, 64, 58, 52, 46, 40, 34, 28, 22]; // si tiene la qualità più alta che resta sotto il limite
const TITOLO = ['PROJECT’S', 'TREE'], CARATTERE = 'Tenor Sans'; // una parola a sinistra e una a destra del tronco
const root = fileURLToPath(new URL('..', import.meta.url));

// Un'unica ripresa continua, senza tagli: [secondo, rotazione, altezza, distanza, punto guardato]. 'gemma' è il primo progetto.
// Finisce dove comincia, così anche il ciclo non ha stacchi. Le pause pesano pochissimo: lasciano peso, e quindi qualità, ai movimenti.
const CENTRO = [0, 1.5, 0], DURATA = 13.6, SCIA = .8; // SCIA: quota di fotogramma in cui il movimento lascia la scia
const RIPRESA = [
  [0, .389, .07, 19, CENTRO], [2.2, .389, .07, 19, CENTRO], // l'albero intero, da davanti, con il titolo
  [4.6, -.1, .62, 25, [0, -1.4, 0]], [5.4, -.1, .62, 25, [0, -1.4, 0]], // dall'alto: si specchia nel vuoto
  [8.1, .98, .1, 2.4, 'gemma'], [9.2, .98, .1, 2.4, 'gemma'], // lo smeraldo
  [10.5, 1.1, .05, 2.7, [4.5, 2.75, 1.3]], [11.2, 1.1, .05, 2.7, [4.5, 2.75, 1.3]], // foglie di marmo e rami d'oro
  [13.3, .389, .07, 19, CENTRO], // di nuovo da davanti
];
const APPARE = [12.5, 13.4], SVANISCE = [2, 2.8]; // il titolo, in secondi

const esegui = args => new Promise((ok, ko) => { const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args]); let e = ''; p.stderr.on('data', d => e += d); p.on('error', x => ko(new Error(x.code === 'ENOENT' ? 'ffmpeg non trovato. Su Windows: winget install Gyan.FFmpeg' : x.message))); p.on('close', c => c ? ko(new Error(e)) : ok()); });
const acceso = () => fetch(URL_LOCALE).then(r => r.ok, () => false);

async function cattura(browser, dir) {
  // Finestra doppia rispetto al risultato: la riduzione ammorbidisce i bordi.
  const page = await browser.newPage({ viewport: { width: L * 2, height: A * 2 } });
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; }); // il tempo lo decide solo questo script
  // Solo per l'animazione: niente grana, che appesantisce il video senza vedersi. Il sito non cambia.
  await page.route('**/js/scene-marmo.js', async r => { let t = await (await r.fetch()).text(); for (const [a, b] of [['43758.5453)-.5)/160.', '43758.5453)-.5)*0.']]) { if (!t.includes(a)) console.warn('Da aggiornare in scripts/anteprima.mjs: ' + a); t = t.replaceAll(a, b); } await r.fulfill({ contentType: 'text/javascript', body: t }); });
  await page.goto(URL_LOCALE);
  await page.waitForFunction(() => window.__app?.view, null, { polling: 100 });
  await page.addStyleTag({ url: `https://fonts.googleapis.com/css2?family=${CARATTERE.replaceAll(' ', '+')}&display=block` });
  await page.evaluate(async f => { if (!(await document.fonts.load(`40px '${f}'`, 'PROJECT’S TREE')).length) throw new Error('Carattere del titolo non trovato'); }, CARATTERE);
  const n = await page.evaluate(({ RIPRESA, DURATA, SCIA, TITOLO, CARATTERE, APPARE, SVANISCE, L, A, FPS, SFUMA, POSE }) => {
    const v = window.__app.view, scena = document.getElementById('scena'); if (!v.dove) throw new Error('Serve il tema Marmo con WebGL2'); v.stop();
    const id = JSON.parse(document.getElementById('progetti').textContent)[0]?.id, gemma = id ? v.dove(id) : [2.4, 1.6, .5];
    const c = Object.assign(document.createElement('canvas'), { width: L, height: A }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    const morbido = x => x * x * x * (x * (x * 6 - 15) + 10), mix = (a, b, f) => a + (b - a) * f;
    // tra due inquadrature la distanza cambia in proporzione: lo zoom resta uniforme
    const camera = x => { const k = RIPRESA; let i = 0; while (i < k.length - 2 && x > k[i + 1][0]) i++; const a = k[i], b = k[i + 1], f = morbido(Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])))), z = a[3] * (b[3] / a[3]) ** f, p = a[4] === 'gemma' ? gemma : a[4], q = b[4] === 'gemma' ? gemma : b[4], w = a[3] === b[3] ? f : (a[3] - z) / (a[3] - b[3]); return [mix(a[1], b[1], f), mix(a[2], b[2], f), z, p.map((e, j) => mix(e, q[j], w))]; };
    let t = 1000; for (let i = 0; i < 288; i++) { v.view(...camera(0)); v.frame(t += 50, true); } // albero cresciuto, poco prima che passino alcune stelle cadenti
    // titolo: le lettere si accendono dal tronco verso l'esterno e si spengono allo stesso modo
    const CORPO = 35, ARIA = .22 * CORPO, BASE = 304, oro = g.createLinearGradient(0, BASE - 27, 0, BASE); oro.addColorStop(.1, '#fffaf0'); oro.addColorStop(.6, '#f3d391'); oro.addColorStop(1, '#cf9740');
    const scrivi = () => { g.font = `${CORPO}px '${CARATTERE}'`; g.fillStyle = oro; g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 9; }; g.save(); scrivi();
    const lettere = TITOLO.flatMap((w, lato) => { const l = [...w].map(ch => [ch, g.measureText(ch).width]), tot = l.reduce((n, [, q]) => n + q + ARIA, -ARIA); let x = lato ? 470 : 332 - tot; return l.map(([ch, q], i) => { const o = { ch, x, d: (lato ? i : l.length - 1 - i) / 8 }; x += q + ARIA; return o; }); });
    g.restore(); // l'ombra vale solo per il titolo: sulla scena scurirebbe i fotogrammi in movimento
    const titolo = s => { const p = s < DURATA / 2 ? 1 - (s - SVANISCE[0]) / (SVANISCE[1] - SVANISCE[0]) : (s - APPARE[0]) / (APPARE[1] - APPARE[0]); g.save(); scrivi(); for (const { ch, x, d } of lettere) { const a = morbido(Math.min(1, Math.max(0, p * 1.8 - d * .8))); if (a <= 0) continue; g.globalAlpha = a; g.fillText(ch, x, BASE + (1 - a) * 5); } g.restore(); };
    window.__quadro = m => { const [y, q, d, c0] = camera(m / FPS), [y1, q1, d1, c1] = camera((m + SCIA) / FPS), px = 650 / d1 * (Math.hypot(...c1.map((e, j) => e - c0[j])) + 5 * (Math.abs(y1 - y) + Math.abs(q1 - q))) + 420 * Math.abs(Math.log(d1 / d)), pose = Math.min(POSE, Math.max(1, Math.ceil(px / 1.5))); // una posa ogni pixel e mezzo di spostamento
      for (let p = 0; p < pose; p++) { v.view(...camera((m + p / pose * SCIA) / FPS)); v.frame(t += 1000 / FPS / pose, true); g.globalAlpha = 1 / (p + 1); g.drawImage(scena, 0, 0, L, A); } g.globalAlpha = 1; titolo(m / FPS); return c.toDataURL('image/png').split(',')[1]; };
    return Math.round(DURATA * FPS) + SFUMA;
  }, { RIPRESA, DURATA, SCIA, TITOLO, CARATTERE, APPARE, SVANISCE, L, A, FPS, SFUMA, POSE });
  for (let i = 0; i < n; i++) await writeFile(join(dir, `f${String(i).padStart(4, '0')}.png`), Buffer.from(await page.evaluate(i => window.__quadro(i), i), 'base64'));
  await page.close(); return n;
}

// Chiude il ciclo: a camera ferma gli ultimi istanti sfumano nei primi, così anche i petali non saltano.
async function monta(dir, n) {
  const grezzo = f => ['-f', 'rawvideo', '-pix_fmt', 'rgb24', join(dir, f)];
  await esegui(['-framerate', String(FPS), '-i', join(dir, 'f%04d.png'), '-filter_complex', `[0:v]format=gbrp,split=3[a][b][c];[a]trim=start_frame=${n - SFUMA},setpts=PTS-STARTPTS[coda];[b]trim=end_frame=${SFUMA},setpts=PTS-STARTPTS[testa];[c]trim=start_frame=${SFUMA}:end_frame=${n - SFUMA},setpts=PTS-STARTPTS[corpo];[coda][testa]xfade=transition=fade:duration=${(SFUMA - 1) / FPS}:offset=0[giro];[giro][corpo]concat=n=2:v=1,split[o][m];[m]colorlevels=rimin=.03:gimin=.03:bimin=.035,select='not(mod(n,2))'[w]`, '-map', '[o]', ...grezzo('ciclo.rgb'), '-map', '[w]', '-fps_mode', 'passthrough', ...grezzo('meta.rgb')]);
  // nel WebP i pixel quasi uguali restano identici: niente sfarfallio e molto meno peso
  const o = await readFile(join(dir, 'meta.rgb')), Z = L * A * 3;
  for (let i = Z; i < o.length; i += 3) { const p = i - Z; if (Math.abs(o[i] - o[p]) <= FERMO && Math.abs(o[i + 1] - o[p + 1]) <= FERMO && Math.abs(o[i + 2] - o[p + 2]) <= FERMO) { o[i] = o[p]; o[i + 1] = o[p + 1]; o[i + 2] = o[p + 2]; } }
  await writeFile(join(dir, 'meta.rgb'), o);
}

// Prova le qualità a gruppi, in parallelo, e tiene la prima che sta nel limite.
async function comprimi(dir, sorgente, fps, valori, gruppo, tipo, opzioni) {
  for (let i = 0; i < valori.length; i += gruppo) {
    const prove = await Promise.all(valori.slice(i, i + gruppo).map(async q => { const f = join(dir, `q${q}.${tipo}`); await esegui(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${L}x${A}`, '-framerate', String(fps), '-i', join(dir, sorgente), ...opzioni(q), '-loop', '0', f]); return { q, f, peso: (await stat(f)).size }; }));
    for (const g of prove) console.log(`${tipo} ${g.q}: ${(g.peso / 1e6).toFixed(2)} MB`);
    const scelta = prove.find(g => g.peso < LIMITE); if (scelta) { await copyFile(scelta.f, join(root, 'anteprima', 'albero.' + tipo)); console.log(`Creata anteprima/albero.${tipo}, qualità ${scelta.q}`); return; }
  }
  throw new Error(`L'animazione ${tipo} supera 5 MB anche alla qualità minima`);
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
  await comprimi(tmp, 'ciclo.rgb', FPS, CRF, 2, 'avif', q => ['-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libsvtav1', '-preset', '4', '-crf', String(q), '-pix_fmt', 'yuv420p10le', '-color_primaries', 'bt709', '-color_trc', 'iec61966-2-1', '-colorspace', 'bt709', '-color_range', 'tv']);
  await comprimi(tmp, 'meta.rgb', FPS / 2, QUALITA, 4, 'webp', q => ['-c:v', 'libwebp_anim', '-quality', String(q), '-compression_level', '4']);
} finally { await browser?.close(); server?.kill(); await rm(tmp, { recursive: true, force: true }); }
