// Mini demo associabili a un progetto dal pannello di configurazione. Tutti i dati sono inventati.
// Per aggiungerne una: nuova voce in DEMOS con { nome, avvia(root) }; avvia può restituire una funzione di pulizia.
import { h, calm } from './dom.js';
const btn = (t, f, o = {}) => h('button', { onclick: f, ...o }, t);
const nota = t => h('p.nota', t);
const later = (f, ms) => setTimeout(f, calm() ? 0 : ms);
// Ridisegna la demo mantenendo il fuoco sul pulsante appena usato.
const giro = (root, view) => { const draw = () => { const b = [...root.querySelectorAll('button,input')], i = b.indexOf(document.activeElement), sc = root.querySelector('.tur')?.scrollLeft; root.replaceChildren(...view(draw).flat().filter(Boolean)); if (i >= 0) root.querySelectorAll('button,input')[i]?.focus({ preventScroll: true }); if (sc) root.querySelector('.tur').scrollLeft = sc; }; draw(); return draw; };

export const DEMOS = {
  ticket: { nome: 'Smista i ticket', avvia(root) {
    const G = ['Da assegnare', 'Assistenza', 'Attivazioni', 'Rete']; let T, sel, log;
    const via = () => { T = [['Linea lenta', 0], ['Nuova attivazione', 0], ['Antenna da sostituire', 0], ['Cambio router', 1]].map(([t, g], i) => ({ id: 101 + i, t, g })); sel = 101; log = ['Il registro annoterà qui ogni operazione.']; };
    const dico = t => { log = [t, ...log].slice(0, 3); }; via();
    giro(root, d => [h('p', 'Scegli un ticket, poi il gruppo a cui affidarlo. Oppure dividilo in due.'),
      h('div.fila', btn('Dividi il ticket', () => { const t = T.find(t => t.id === sel); if (t.m) dico(`Il ticket ${t.id} fa già parte di una divisione`); else { const n = Math.max(...T.map(t => t.id)); t.m = 1; T.push({ id: n + 1, t: t.t + ', sopralluogo', g: t.g, m: 1 }, { id: n + 2, t: t.t + ', intervento', g: t.g, m: 1 }); dico(`Ticket ${t.id} diviso in ${n + 1} e ${n + 2}`); } d(); }), btn('Ricomincia', () => { via(); d(); })),
      h('div.col2', G.map((g, i) => h('div.vasca', btn(g, () => { const t = T.find(t => t.id === sel); if (t.g !== i) { t.g = i; dico(`Ticket ${t.id} spostato in ${g}`); } d(); }), T.filter(t => t.g === i).map(t => h('button.tk', { 'aria-pressed': String(t.id === sel), onclick: () => { sel = t.id; d(); } }, `${t.t} (${t.id})`))))),
      h('ul.reg', { 'aria-live': 'polite' }, log.map(l => h('li', l))), nota('Ticket e gruppi di esempio.')]);
  } },
  hotspot: { nome: 'Portale Wi-Fi ospiti', avvia(root) {
    const A = [['Rifugio', '#6b4a12', 14], ['Hotel', '#27343d', 32], ['Biblioteca', '#4a4440', 9]]; let i = 0, st = 0, ok = false, tm;
    giro(root, d => [h('p', 'Cambia azienda: stesso servizio, portale diverso.'), h('div.fila', A.map((a, k) => btn(a[0], () => { clearTimeout(tm); if (st === 2) A[i][2]--; i = k; st = 0; ok = false; d(); }, { 'aria-pressed': String(k === i) }))),
      h('div.tel', h('div', { style: `--c:${A[i][1]}` }, h('h3', st === 2 ? 'Sei online' : 'Benvenuto'), h('p', 'Wi-Fi ospiti: ' + A[i][0]), h('div.onda', { class: st === 1 ? 'on' : '' }, ['Wi-Fi', 'Attendi', 'Fatto'][st]),
        st === 2 ? btn('Disconnetti', () => { st = 0; ok = false; A[i][2]--; d(); }) : [h('label', h('input', { type: 'checkbox', checked: ok, onchange: e => { ok = e.target.checked; d(); } }), 'Accetto le condizioni'), btn('Connettiti', () => { st = 1; d(); tm = later(() => { st = 2; A[i][2]++; d(); }, 1500); }, { disabled: !ok || st === 1 })])),
      A.map(a => h('div.riga', h('span', a[0]), h('span', a[2] + ' dispositivi'))), nota('Aziende e numeri di esempio.')]);
    return () => clearTimeout(tm);
  } },
  ordini: { nome: 'Controllo stato ordini', avvia(root) {
    const F = ['Inserito', 'Appuntamento', 'In lavorazione', 'Attivato'], via = () => [1, 0, 2, 1].map((s, i) => ({ n: 'Ordine ' + 'ABCD'[i], s, x: 0, f: i % 2 ? 'controllo portale' : 'API' })); let O = via(), m = '';
    giro(root, d => [h('p', 'Un giro di controllo aggiorna gli ordini, qualunque sia la fonte.'), h('div.fila', btn('Avvia il controllo', () => { let n = 0; O.forEach(o => { if (o.s === 3) return; if (o.x) { o.x = 0; n++; } else if (Math.random() < .65) { if (Math.random() < .2) o.x = 1; else o.s++; n++; } }); m = n ? `${n} novità` : 'Nessuna novità'; d(); }, { disabled: O.every(o => o.s === 3) }), btn('Ricomincia', () => { O = via(); m = ''; d(); }), h('span', { 'aria-live': 'polite' }, m)),
      O.map(o => h('div', h('div.riga', { class: o.x ? 'via' : '' }, h('span', `${o.n}, ${o.f}`), h('span', o.x ? 'Sospeso' : F[o.s])), h('div.fasi', F.map((_, i) => h('i', { class: i <= o.s ? (o.x && i === o.s ? 'x' : 'f') : '' }))))), nota('Ordini di esempio.')]);
  } },
  webhook: { nome: 'Orario o webhook?', avvia(root) {
    let min = 18, web = false; const a = h('span.grande'), b = h('b'), p = h('i'), upd = () => { b.textContent = min; a.textContent = web ? 'Subito' : 60 - min + ' min'; };
    giro(root, d => { upd(); return [h('p', 'Scegli quando si chiude il ticket e guarda quanto aspetta prima di arrivare.'), h('div.fila', btn('Ogni ora', () => { web = false; d(); }, { 'aria-pressed': String(!web) }), btn('Webhook', () => { web = true; d(); }, { 'aria-pressed': String(web) })),
      h('label', 'Chiuso al minuto ', b, h('input', { type: 'range', min: 0, max: 59, value: min, oninput: e => { min = +e.target.value; upd(); } })), h('div.via3', h('b', 'Monitor'), h('b', 'n8n'), h('b', 'Gestionale'), p),
      btn('Chiudi un ticket', () => { if (!calm()) p.animate(web ? [{ left: '8%' }, { left: '92%' }] : [{ left: '8%' }, { left: '50%', offset: .2 }, { left: '50%', offset: .8 }, { left: '92%' }], { duration: web ? 900 : 1200 + (60 - min) * 40, easing: 'ease-in-out' }); }), h('p', { style: 'margin-top:20px', 'aria-live': 'polite' }, a, 'di attesa per questo ticket'), nota('Con il controllo orario l\u2019attesa media è di circa 30 minuti.')]; });
  } },
  sync: { nome: 'Allinea due sistemi', avvia(root) {
    const S = ['Da fare', 'Pianificata', 'In corso', 'Completata'], R = [['Rossa', 2, 1], ['Verde', 1, 1], ['Gialla', 3, 2], ['Blu', 0, 0]]; let busy = false, tm = [];
    giro(root, d => { const n = R.filter(r => r[1] !== r[2]).length; return [h('p', 'Cambia qualche stato nel gestionale, poi avvia la sincronizzazione.'), h('div.fila', btn('Cambia uno stato', () => { const r = R[Math.random() * 4 | 0]; r[1] = (r[1] + 1) % 4; d(); }, { disabled: busy }), btn('Sincronizza', () => { const q = R.filter(r => r[1] !== r[2]); busy = true; d(); q.forEach((r, i) => tm.push(later(() => { r[2] = r[1]; if (i === q.length - 1) busy = false; d(); }, 450 * (i + 1)))); }, { disabled: busy || !n }), h('span', { 'aria-live': 'polite' }, n ? `${n} da allineare` : 'Tutto allineato')),
      R.map(r => h('div.riga', { class: r[1] !== r[2] ? 'via' : '' }, h('span', r[0]), h('span', `${S[r[1]]} \u2192 ${S[r[2]]}`))), nota('A sinistra il gestionale, a destra il modulo. Pratiche di esempio.')]; });
    return () => tm.forEach(clearTimeout);
  } },
  area: { nome: 'Area clienti in miniatura', avvia(root) {
    const P = [['Router Wi-Fi 6', 89], ['Ripetitore mesh', 59], ['Switch 8 porte', 35]], V = [[['Router di casa', 'In linea'], ['Antenna sul tetto', 'In linea'], ['Ripetitore taverna', 'Non raggiungibile']], [['Novembre', '29,90 €, pagata'], ['Ottobre', '29,90 €, pagata']]]; let t = 0, c = [0, 0, 0], ok = false;
    giro(root, d => [h('p', 'Sfoglia le sezioni e prova a riempire il carrello.'), h('div.fila', ['Dispositivi', 'Fatture', 'Acquisti'].map((n, i) => btn(n, () => { t = i; ok = false; d(); }, { 'aria-pressed': String(i === t) }))),
      t < 2 ? V[t].map(r => h('div.riga', h('b', r[0]), h('span', r[1]))) : ok ? [h('span.grande', 'Inviato'), h('p', 'Nella simulazione il riepilogo partirebbe via email.')] : [P.map((p, i) => h('div.riga', h('span', `${p[0]}, ${p[1]} €`), h('span', { style: 'white-space:nowrap' }, h('button.quad', { 'aria-label': 'Togli ' + p[0], disabled: !c[i], onclick: () => { c[i]--; d(); } }, '\u2212'), `  ${c[i]}  `, h('button.quad', { 'aria-label': 'Aggiungi ' + p[0], onclick: () => { c[i]++; d(); } }, '+')))), h('div.riga', h('span.grande', P.reduce((a, p, i) => a + p[1] * c[i], 0) + ' €'), btn('Ordina', () => { ok = true; c = [0, 0, 0]; d(); }, { disabled: !c.some(Boolean) }))], nota('Dati e prezzi di esempio. Nessun ordine viene inviato.')]);
  } },
  spazio: { nome: 'Quanto dura il disco?', avvia(root) {
    const S = { p: 4, f: 500, t: 1 }, C = [['p', 'Persone', 1, 4, 1], ['f', 'Foto al mese, a testa', 50, 1000, 50], ['t', 'Spazio in TB', 1, 8, 1]], big = h('span.grande'), sub = h('span'), cap = h('span'), bars = [...Array(10)].map(() => h('div')), out = {};
    const upd = () => { const g = S.p * S.f * 12 * 4 / 1000, k = S.t * 1000, y = (k - 200) / g, top = Math.max(k, 200 + g * 10) * 1.05; bars.forEach((b, i) => { const u = 200 + g * (i + 1); b.style.height = u / top * 100 + '%'; b.className = u > k ? 'o' : ''; }); cap.style.bottom = k / top * 100 + '%'; big.textContent = y >= 50 ? 'Oltre 50 anni' : y.toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' anni'; sub.textContent = `prima di riempirlo, a ${Math.round(g)} GB l\u2019anno`; for (const k in out) out[k].textContent = S[k]; };
    root.append(h('p', 'Si parte da circa 200 GB di foto. Sposta i cursori.'), ...C.map(c => h('label', { style: 'display:block;margin-top:10px' }, c[1] + ': ', out[c[0]] = h('b'), h('input', { type: 'range', min: c[2], max: c[3], step: c[4], value: S[c[0]], oninput: e => { S[c[0]] = +e.target.value; upd(); } }))), h('p', { 'aria-live': 'polite' }, big, sub), h('div.anni', cap, bars), nota('Occupazione stimata nei prossimi 10 anni, con 4 MB a foto. La linea tratteggiata è lo spazio disponibile.')); upd();
  } },
  turni: { nome: 'Genera i turni', avvia(root) {
    const N = ['Ada', 'Bruno', 'Carla', 'Dino', 'Elsa', 'Fabio'], D = 14, all = [0, 1, 2, 3, 4, 5], days = [...Array(D).keys()]; let req = {}, tur = null, msg = '';
    const prova = () => { const t = N.map(() => Array(D).fill('R')), n = Array(6).fill(0), w = Array(6).fill(0); for (const d of days) { const y = p => d ? t[p][d - 1] : 'R', free = new Set(all.filter(p => y(p) !== 'N' && !req[p + '-' + d])); for (const s of ['N', 'P', 'M', 'M']) { const c = [...free].filter(p => s !== 'M' || y(p) !== 'P'); if (!c.length) return null; const p = c.map(p => [(s === 'N' ? n[p] * 10 : 0) + w[p] - (s === 'P' && y(p) === 'P' ? 1.5 : 0) + Math.random() * .9, p]).sort((a, b) => a[0] - b[0])[0][1]; free.delete(p); w[p]++; t[p][d] = s; if (s === 'N') n[p]++; } } return t; };
    const notti = t => t.map(r => r.filter(x => x === 'N').length), eq = t => { const n = notti(t); return Math.max(...n) - Math.min(...n) < 2; };
    const gen = () => { tur = null; let k = 0; for (; k < 500; k++) { const t = prova(); if (t) { tur = t; if (eq(t)) break; } } const n = tur && notti(tur); msg = tur ? `Turno trovato al tentativo ${Math.min(k + 1, 500)}: 4 turni coperti ogni giorno, riposo dopo ogni notte, da ${Math.min(...n)} a ${Math.max(...n)} notti a testa.` : 'Troppe richieste negli stessi giorni: nessuna combinazione valida.'; }; gen();
    giro(root, d => [h('p', 'Tocca le caselle per chiedere un giorno libero, poi genera.'), h('div.fila', btn('Genera i turni', () => { gen(); d(); }), btn('Togli le richieste', () => { req = {}; gen(); d(); })),
      h('div.tur', { tabindex: 0, 'aria-label': 'Tabella turni' }, h('table', h('tbody', N.map((n, p) => h('tr', h('th', n), days.map(i => { const k = p + '-' + i, v = req[k] ? 'F' : tur ? tur[p][i] : ''; return h('td', h('button', { class: v, 'aria-label': `${n}, giorno ${i + 1}: ${v || 'vuoto'}`, onclick: () => { req[k] ? delete req[k] : req[k] = 1; tur = null; msg = 'Richieste cambiate: genera di nuovo.'; d(); } }, v)); })))))), h('p', { style: 'margin-top:12px', 'aria-live': 'polite' }, msg), nota('M mattina, P pomeriggio, N notte, R riposo, F libero. Nomi e regole semplificati.')]);
  } }
};
