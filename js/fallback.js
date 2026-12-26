// Versione statica in SVG, per i browser senza WebGL.
import { buildShape } from './shape.js';
export function createFallback(host, { onPick, tema }) {
  const marmo = tema === 'marmo', oro = tema === 'oro' || marmo;
  const s = buildShape({ detail: .5 }), X = p => (p[0] * 100).toFixed(1), Y = p => (-p[1] * 100).toFixed(1);
  const tinta = (y, luce) => oro ? (luce > .6 ? '#c1913a' : luce > .4 ? '#a87a2a' : '#8a611e') : `hsl(${Math.round(190 + 135 * Math.min(1, Math.max(0, (y + 1.6) / 3.4)))} 85% ${Math.round(34 + 30 * luce)}%)`; // ciano alle radici, magenta in cima
  const ramo = t => { let o = ''; for (let i = 0; i < t.pts.length - 1; i += 3) { const q = t.pts.slice(i, i + 4); o += `<path d="M${q.map(p => X(p) + ' ' + Y(p)).join('L')}" stroke-width="${Math.max(.7, t.r[i] * 150).toFixed(1)}" stroke="${tinta(q[0][1], t.ao[i])}"/>`; } return o; };
  host.innerHTML = `<svg viewBox="-370 -370 740 670" aria-hidden="true"><g fill="none" stroke-linecap="round">${s.tubes.map(ramo).join('')}</g><g id="gm"></g></svg>`;
  const g = host.querySelector('#gm'); let list = [];
  g.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) onPick(list[+b.dataset.i].id); });
  const none = () => {};
  return { setProjects(l) { list = l; g.innerHTML = l.slice(0, s.order.length).map((_, i) => { const p = s.tips[s.order[i]]; return `<path data-i="${i}" style="cursor:pointer" transform="translate(${X(p)} ${Y(p)})" d="M0-17L13-6V7L0 17-13 7V-6Z" fill="${marmo ? '#14a860' : oro ? '#1a1a1e' : '#b9ff3d'}" stroke="${marmo ? '#fff0c8' : oro ? '#c8963a' : '#efffd0'}" stroke-width="3"/>`; }).join(''); }, openProject: none, close: none, start: none, skip: none, highlight: none, setShift: none, at: () => null, max: s.order.length };
}
