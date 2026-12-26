// Dove vivono i dati. Due situazioni:
//  - in locale (npm run dev): bozze in bozze.json, escluso da git; la pubblicazione scrive index.html
//  - sito pubblico: solo lettura, il pannello non esiste
export const published = () => { try { const v = JSON.parse(document.getElementById('progetti').textContent); return Array.isArray(v) ? v : []; } catch { return []; } };
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const FIELDS = ['id', 'titolo', 'descrizione', 'tecnologie', 'stato', 'anno', 'link', 'etichetta', 'demo'];
export const pubblico = l => l.filter(p => p.visibile).map(p => Object.fromEntries(FIELDS.filter(k => p[k]).map(k => [k, p[k]])));
const seed = () => published().map((p, i) => ({ ...p, visibile: true, pos: i }));
const sort = l => l.sort((a, b) => a.pos - b.pos);

export async function openStore() {
  if (local) {
    const api = async (path, body) => { const r = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); if (!r.ok) throw new Error('server'); return r.json(); };
    let l; try { l = await api('/__bozze'); } catch { return null; }
    let list = l.length ? sort(l) : seed(); const save = () => api('/__bozze', list);
    return { dove: 'locale', list: () => list, async put(...p) { for (const x of p) { const i = list.findIndex(y => y.id === x.id); i < 0 ? list.push(x) : list[i] = x; } sort(list); await save(); }, async del(id) { list = list.filter(p => p.id !== id); await save(); }, async publish() { await api('/__pubblica', pubblico(list)); location.reload(); } };
  }
  return null;
}
