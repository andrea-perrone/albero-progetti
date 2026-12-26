import { h, safeUrl, calm } from './dom.js';
import { published, openStore } from './store.js';
import { DEMOS } from './demos.js';
const $ = id => document.getElementById(id), panel = $('pannello'), label = $('nome'), guida = $('guida');
let projects = published(), view, admin = null, mode = null, cleanup = null, hot = null, from = null;
const stretto = () => innerWidth <= 760;
const spazio = () => { if (panel.hidden) return [0, 0]; const r = panel.getBoundingClientRect(); return stretto() ? [0, r.height / 2] : [panel.offsetWidth / 2, 0]; };

const events = { onHover: id => { hot = id; const p = projects.find(p => p.id === id); label.textContent = p ? p.titolo : label.textContent; label.classList.toggle('on', !!p); }, onPick: id => mode === 'config' ? null : id ? go(id) : close(), onIdle: () => guida.classList.remove('on') };
const place = () => { if (!hot) return; const s = view.at(hot); if (s) label.style.transform = `translate(${Math.max(8, Math.min(innerWidth - label.offsetWidth - 8, s[0] - label.offsetWidth / 2))}px,${Math.max(8, s[1] - label.offsetHeight - 40)}px)`; };

function clear() { try { cleanup?.(); } catch {} cleanup = null; panel.className = ''; }
function go(id) { if (location.hash === '#' + id) show(id); else location.hash = id; }
function close() { const was = mode; clear(); mode = null; panel.hidden = true; panel.replaceChildren(); view.close(); view.setShift([0, 0]); if (location.hash) history.replaceState(null, '', location.pathname + location.search); if (was) (from?.isConnected && !from.hidden ? from : document.body).focus?.({ preventScroll: true }); from = null; empty(); }
function show(id) {
  const p = projects.find(p => p.id === id); if (!p) return; clear(); from ??= document.activeElement; mode = 'progetto'; events.onHover(null); events.onIdle();
  const url = safeUrl(p.link), demo = DEMOS[p.demo], box = demo && h('div');
  panel.replaceChildren(...[h('div.cima', h('span', [p.stato, p.anno].filter(Boolean).join(', ')), h('button.quad', { 'aria-label': 'Chiudi', onclick: close }, '\u00d7')), h('h2', { id: 'titolo-pannello', tabindex: -1, style: 'outline:0' }, p.titolo), p.descrizione && h('p.testo', p.descrizione), p.tecnologie && h('p.tec', p.tecnologie), url && h('div.azioni', h('a.btn.oro', { href: url, target: '_blank', rel: 'noopener' }, p.etichetta || 'Apri il progetto')), demo && h('section.demo', h('h3', demo.nome), box)].filter(Boolean));
  panel.hidden = false; panel.scrollTop = 0; empty(); if (demo) cleanup = demo.avvia(box) || null;
  view.openProject(id, spazio()); panel.querySelector('h2').focus({ preventScroll: true });
}

const names = () => $('elenco').replaceChildren(...projects.map(p => h('button', { onclick: () => go(p.id), onfocus: () => view.highlight(p.id), onblur: () => view.highlight(null) }, p.titolo)));
const set = l => { projects = l; view.setProjects(l); names(); empty(); };
const empty = () => { $('primo').hidden = !admin || mode != null || projects.length > 0; };

async function openConfig(f) {
  menu(false); from = $('apri-impostazioni'); clear(); events.onIdle(); events.onHover(null); view.close(); mode = 'config'; panel.hidden = false; panel.classList.add('largo'); empty(); view.setShift(spazio());
  try { const { config } = await import('./config.js'); const c = config({ store: admin, root: panel, close: () => { set(published()); close(); }, preview: set, max: view.max }); set(admin.list().filter(p => p.visibile)); f ? c.form() : c.home();
  } catch (e) { console.error(e); panel.replaceChildren(h('div.cima', h('span', 'Configurazione'), h('button.quad', { 'aria-label': 'Chiudi', onclick: close }, '\u00d7')), h('p.avviso.err', 'Le bozze non sono raggiungibili adesso. Chiudi e riprova tra poco.')); }
}

/* impostazioni: aspetto per tutti, gestione dei progetti solo in locale */
const tema = document.documentElement.dataset.tema || 'marmo';
function menu(apri) { $('impostazioni').hidden = !apri; $('apri-impostazioni').setAttribute('aria-expanded', apri); }
$('apri-impostazioni').onclick = () => menu($('impostazioni').hidden);
document.querySelectorAll('.temi button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.tema === tema); b.onclick = () => { if (b.dataset.tema === tema) return menu(false); try { localStorage.setItem('tema', b.dataset.tema); } catch { return; } location.reload(); }; });
addEventListener('pointerdown', e => { if (!e.target.closest('#impostazioni,#barra')) menu(false); });

const canGL = () => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } };
try { if (!canGL()) throw 0; const { createScene } = await import({ neon: './scene.js', oro: './scene-oro.js' }[tema] || './scene-marmo.js'); view = createScene($('scena'), { calm: calm(), ...events }); view.onFrame = place; }
catch (e) { if (e) console.warn(e); const { createFallback } = await import('./fallback.js'); $('scena').hidden = true; $('piano').hidden = false; guida.hidden = true; view = createFallback($('piano'), { ...events, tema }); }
view.setProjects(projects); names(); view.start(); $('scena').classList.add('on');
setTimeout(() => { if (!mode) guida.classList.add('on'); setTimeout(() => guida.classList.remove('on'), 7000); }, calm() ? 300 : 4200);
const route = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && projects.some(p => p.id === id)) show(id); else if (mode === 'progetto') close(); };
addEventListener('hashchange', route); route();
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('impostazioni').hidden) { menu(false); $('apri-impostazioni').focus(); } else if (mode === 'progetto') close(); });
addEventListener('resize', () => { if (mode) view.setShift(spazio()); });
$('apri-config').onclick = () => openConfig(); $('primo').onclick = () => openConfig(true);
openStore().then(s => { admin = s; $('apri-config').hidden = !s; empty(); }).catch(() => {});
export const app = { get view() { return view; } }; if (location.hostname === '127.0.0.1') window.__app = app;
