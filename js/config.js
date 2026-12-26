// Pannello di configurazione. Si carica solo per il proprietario.
import { h, safeUrl } from './dom.js';
import { DEMOS } from './demos.js';
import { pubblico, published } from './store.js';
const STATI = ['Finito', 'In corso', 'In pausa'], RISERVATI = ['settings', 'sidebar', 'customize', 'upgrade', 'downloads'];
export const slug = (t, l) => { let b = String(t).normalize('NFD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'progetto'; if (RISERVATI.includes(b) || b.startsWith('comment-')) b = 'p-' + b; let s = b, i = 2; while (l.some(p => p.id === s)) s = b + '-' + i++; return s; };
const key = u => safeUrl(u).toLowerCase().replace(/(\.git)?\/*$/, '');
const bello = n => { const s = String(n || '').replace(/[-_]+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

// Legge l'elenco repository di GitHub oppure un'esportazione di questo stesso pannello.
export function leggi(text, list) {
  let j; try { j = JSON.parse(text); } catch { throw new Error('Il testo incollato non è completo. Seleziona tutta la pagina con Ctrl+A, copia e riprova.'); }
  if (j && !Array.isArray(j) && typeof j.message === 'string') throw new Error('GitHub ha risposto con un errore: controlla il nome utente e riprova.');
  const a = Array.isArray(j) ? j : j.items || j.progetti || (j.html_url ? [j] : null); if (!Array.isArray(a)) throw new Error('Non riconosco questi dati. Serve l\u2019elenco dei repository di GitHub o una copia fatta da questo pannello.');
  const noti = new Set(list.map(p => key(p.link)).filter(Boolean)), ids = new Set(list.map(p => p.id));
  return a.filter(r => r && typeof r === 'object').map(r => { const git = !!r.html_url, p = git ? { titolo: bello(r.name), descrizione: String(r.description || ''), tecnologie: [...new Set([r.language, ...(Array.isArray(r.topics) ? r.topics : [])].filter(Boolean).map(String))].slice(0, 8).join(', '), stato: r.archived ? 'Finito' : 'In corso', anno: String(r.created_at || '').slice(0, 4), link: safeUrl(r.html_url), etichetta: 'Codice su GitHub', demo: '' }
      : { titolo: String(r.titolo || ''), descrizione: String(r.descrizione || ''), tecnologie: String(r.tecnologie || ''), stato: STATI.includes(r.stato) ? r.stato : 'In corso', anno: String(r.anno || ''), link: safeUrl(r.link), etichetta: String(r.etichetta || ''), demo: DEMOS[r.demo] ? r.demo : '' };
    return { p, id: git ? '' : String(r.id || ''), fork: !!r.fork, privato: !!r.private, gia: (p.link && noti.has(key(p.link))) || (!git && ids.has(r.id)) }; }).filter(x => x.p.titolo);
}

export function config({ store, root, close, preview, max }) {
  const busy = async (b, f) => { b.disabled = true; try { await f(); } catch (e) { b.disabled = false; const m = { conflict: 'Un\u2019altra scheda ha appena pubblicato: la pagina si ricarica con quella versione.', rate_limited: 'Troppe pubblicazioni ravvicinate: riprova tra poco.', not_writer: 'Questa vista è in sola lettura.' }[e?.code] || 'Non sono riuscito a salvare. Riprova tra poco.'; root.querySelector('.err')?.remove(); b.closest('.azioni,.voci,form')?.before(h('p.avviso.err', { role: 'alert' }, m)); } };
  const page = (t, back, ...k) => { root.replaceChildren(h('div.cima', back ? h('button.nudo', { onclick: back }, '\u2190 Indietro') : h('span', 'Visibile solo a te'), h('button.quad', { 'aria-label': 'Chiudi', onclick: close }, '\u00d7')), h('h2', { id: 'titolo-pannello', tabindex: -1, style: 'outline:0' }, t), ...k.flat().filter(Boolean)); root.scrollTop = 0; root.querySelector('h2').focus({ preventScroll: true }); };
  const refresh = () => preview(store.list().filter(p => p.visibile));
  const uguali = () => JSON.stringify(pubblico(store.list())) === JSON.stringify(published());

  function home() {
    const L = store.list(), n = L.filter(p => p.visibile).length;
    const riga = (p, i) => { const del = h('button', { onclick: () => { if (del.dataset.si) busy(del, async () => { await store.del(p.id); refresh(); home(); }); else { del.dataset.si = 1; del.textContent = 'Confermi? Non si recupera'; } } }, 'Elimina');
      const sposta = d => async e => busy(e.currentTarget, async () => { const o = L[i + d], a = p.pos; await store.put({ ...p, pos: o.pos }, { ...o, pos: a }); refresh(); home(); });
      return h('li', h('div.voce', h('b', p.titolo), h('small', [p.stato, p.anno, p.demo && 'con demo'].filter(Boolean).join(', ')), h('label.int', h('input', { type: 'checkbox', checked: p.visibile, onchange: e => busy(e.target, async () => { await store.put({ ...p, visibile: e.target.checked }); refresh(); home(); }) }), 'Mostra')),
        h('div.strum', h('button', { onclick: () => form(p) }, 'Modifica'), h('button', { disabled: !i, onclick: sposta(-1) }, 'Su'), h('button', { disabled: i === L.length - 1, onclick: sposta(1) }, 'Giù'), del)); };
    page('Configurazione', null, h('p', L.length ? `${n} ${n === 1 ? 'progetto scelto' : 'progetti scelti'} su ${L.length}. L\u2019albero mostra già l\u2019anteprima; i visitatori vedranno le modifiche dopo la pubblicazione.` : 'L\u2019albero è vuoto. Aggiungi un progetto a mano o importa i tuoi repository.'),
      n > max && h('p.avviso', `L\u2019albero ha ${max} posti: i progetti oltre il ${max}° non compaiono.`),
      h('div.azioni', h('button', { onclick: () => form() }, 'Aggiungi'), h('button', { onclick: importa }, 'Importa'), h('button.oro', { disabled: uguali(), onclick: riepilogo }, uguali() ? 'Tutto pubblicato' : 'Pubblica')),
      h('ul.voci', L.map(riga)), L.length > 0 && h('div.azioni', h('button.nudo', { onclick: copia }, 'Copia tutti i dati')));
  }
  async function copia(e) { const t = JSON.stringify({ progetti: store.list() }, null, 1), b = e.currentTarget; try { await navigator.clipboard.writeText(t); b.textContent = 'Copiato: incollalo in Importa'; } catch { b.replaceWith(h('textarea', { rows: 6, readonly: true, 'aria-label': 'Dati da copiare', value: t })); } }

  function form(p) {
    const v = p || { titolo: '', descrizione: '', tecnologie: '', stato: 'Finito', anno: String(new Date().getFullYear()), link: '', etichetta: '', demo: '' }, F = {}, campo = (k, l, el) => h('label.campo', h('span', l), F[k] = el), inp = (k, o = {}) => h('input', { id: 'c-' + k, value: v[k] || '', ...o });
    page(p ? 'Modifica progetto' : 'Nuovo progetto', home, h('form', { onsubmit: e => { e.preventDefault(); const l = F.link.value.trim(), u = l && safeUrl(l); F.link.setCustomValidity(l && !u ? 'Il link deve iniziare con https://' : ''); if (!e.target.reportValidity()) return;
      const L = store.list(), n = { ...(p || { id: slug(F.titolo.value, L), visibile: true, pos: L.length ? Math.max(...L.map(x => x.pos)) + 1 : 0 }), ...Object.fromEntries(Object.entries(F).map(([k, x]) => [k, x.value.trim()])), link: u || '' };
      busy(e.target.querySelector('.oro'), async () => { await store.put(n); refresh(); home(); }); } },
      campo('titolo', 'Titolo', inp('titolo', { required: true, maxlength: 60 })), campo('descrizione', 'Descrizione, 2 o 3 frasi', h('textarea', { id: 'c-descrizione', rows: 4, maxlength: 600, value: v.descrizione || '' })), campo('tecnologie', 'Tecnologie, separate da virgola', inp('tecnologie', { maxlength: 160 })),
      h('div.due', campo('stato', 'Stato', h('select', { id: 'c-stato', value: v.stato }, STATI.map(s => h('option', s)))), campo('anno', 'Anno', inp('anno', { inputmode: 'numeric', pattern: '[0-9]{4}(-[0-9]{4})?', maxlength: 9, title: 'Per esempio 2026 o 2025-2026' }))),
      campo('link', 'Link al sito o al codice', inp('link', { placeholder: 'https://', oninput: () => F.link.setCustomValidity('') })), campo('etichetta', 'Testo del link', inp('etichetta', { placeholder: 'Apri il progetto', maxlength: 40 })),
      campo('demo', 'Mini demo', h('select', { id: 'c-demo', value: v.demo || '' }, h('option', { value: '' }, 'Nessuna'), Object.entries(DEMOS).map(([k, d]) => h('option', { value: k }, d.nome)))),
      h('p.nota', 'La pagina è pensata per essere pubblica: evita nomi di clienti, indirizzi interni e dati personali.'), h('div.azioni', h('button.oro', { type: 'submit' }, 'Salva'), h('button', { type: 'button', onclick: home }, 'Annulla'))));
  }

  function importa() {
    const box = h('textarea', { id: 'i-testo', rows: 5, 'aria-label': 'Testo copiato', placeholder: 'Incolla qui' }), link = h('a', { target: '_blank', rel: 'noopener' }), esito = h('div'), file = h('input', { type: 'file', id: 'i-file', accept: '.json,application/json', onchange: async () => { if (file.files[0]) { box.value = await file.files[0].text(); scegli(); } } });
    const url = n => `https://api.github.com/users/${encodeURIComponent(n)}/repos?per_page=100&sort=updated`, nome = h('input', { id: 'i-nome', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', oninput: upd }), diretto = store.dove === 'locale' && h('button', { disabled: true, onclick: e => { const b = e.currentTarget; b.disabled = true; fetch(link.href).then(r => r.text()).then(t => { box.value = t; scegli(); }).catch(() => { esito.replaceChildren(h('p.avviso.err', 'GitHub non risponde: usa il copia e incolla.')); }).finally(() => b.disabled = false); } }, 'Carica da GitHub');
    function upd() { const n = nome.value.trim().replace(/^@/, ''), ok = /^[a-z0-9-]{1,39}$/i.test(n); if (ok) link.href = url(n); else link.removeAttribute('href'); link.textContent = ok ? url(n) : 'scrivi prima il nome utente'; if (diretto) diretto.disabled = !ok; }
    function scegli() { let R; esito.replaceChildren(); try { R = leggi(box.value, store.list()); } catch (e) { return esito.replaceChildren(h('p.avviso.err', { role: 'alert' }, e.message)); }
      if (!R.length) return esito.replaceChildren(h('p.avviso', 'Nessun progetto trovato in questi dati.'));
      const ch = R.map(r => h('input', { type: 'checkbox', disabled: r.gia, checked: !r.gia && !r.fork })), b = h('button.oro', { onclick: () => busy(b, async () => { const L = [...store.list()], out = []; let pos = L.length ? Math.max(...L.map(x => x.pos)) + 1 : 0; R.forEach((r, i) => { if (!ch[i].checked) return; const n = { ...r.p, id: slug(r.id || r.p.titolo, L), visibile: false, pos: pos++ }; L.push(n); out.push(n); }); await store.put(...out); refresh(); home(); }) }), conta = () => { const n = ch.filter(c => c.checked).length; b.textContent = n ? `Importa ${n} come ${n === 1 ? 'bozza' : 'bozze'}` : 'Scegli cosa importare'; b.disabled = !n; }; conta();
      esito.replaceChildren(h('h3', { style: 'font-size:24px;margin:28px 0 12px' }, `${R.length} trovati`), h('div', { onchange: conta }, R.map((r, i) => h('label.repo', ch[i], h('span', r.p.titolo, h('small', r.gia ? 'già nell\u2019elenco' : [r.fork && 'fork', r.privato && 'privato', r.p.tecnologie, r.p.descrizione].filter(Boolean).join(', ')))))), h('div.azioni', b)); esito.scrollIntoView({ block: 'start' }); }
    page('Importa', home, h('p', 'I progetti entrano come bozze nascoste. Decidi tu quali mostrare.'), h('label.campo', h('span', 'Il tuo nome utente GitHub'), nome),
      diretto && h('div.azioni', diretto), h('ol.passi', h('li', 'Apri ', link), h('li', 'Seleziona tutto con Ctrl+A e copia con Ctrl+C'), h('li', 'Torna qui e incolla')), box, h('div.azioni', h('button.oro', { onclick: scegli }, 'Leggi i progetti')), h('label.campo', h('span', 'Oppure carica un file .json'), file),
      h('p.nota', 'Compaiono solo i repository pubblici. Non serve nessuna password o chiave.'), esito); upd();
  }

  function riepilogo() {
    const N = pubblico(store.list()), O = published(), id = new Set(N.map(p => p.id)), via = O.filter(p => !id.has(p.id));
    page('Prima di pubblicare', home, h('p', N.length ? 'Chi può aprire la pagina vedrà questi testi e link:' : 'La pagina tornerà senza progetti.'), h('ul.voci', N.map(p => { const o = O.find(x => x.id === p.id); return h('li', h('b', p.titolo), h('small', { style: 'color:var(--gold)' }, !o ? '  nuovo' : JSON.stringify(o) !== JSON.stringify(p) ? '  modificato' : ''), h('p', p.descrizione || 'Senza descrizione'), p.link && h('code', p.link)); })), via.length > 0 && h('p.avviso', 'Non saranno più visibili: ' + via.map(p => p.titolo).join(', ')),
      h('p.nota', 'Le versioni precedenti restano nella cronologia. Controlla che non ci siano nomi di clienti, credenziali o dettagli dei sistemi interni.'), h('div.azioni', h('button.oro', { onclick: e => busy(e.currentTarget, () => store.publish()) }, 'Pubblica ora'), h('button', { onclick: home }, 'Annulla')));
  }
  return { home, form };
}
