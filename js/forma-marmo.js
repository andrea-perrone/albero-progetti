// Forma del tema Marmo: solo matematica, nessuna dipendenza.
// 1. Otto trefoli di tre corde. Ogni corda è un pezzo unico: radice lunga e separata, tronco, grande ramo.
// 2. Le radici camminano sul pavimento, si sollevano ad arco e si dividono in radici secondarie.
// 3. La chioma cresce verso punti liberi raccolti in nuvole, come in un bonsai: tra una nuvola e l'altra resta il vuoto.
import { rng } from './shape.js';
export const SUOLO = -2.75;
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, liscio = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const polar = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
function spline(P, step) {
  const out = [];
  for (let k = 0; k < P.length - 1; k++) { const a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)], n = Math.max(2, Math.round(dist(b, c) / step));
    for (let i = 0; i < n; i++) { const t = i / n; out.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } }
  out.push(P.at(-1)); return out;
}

export function buildShape({ detail = 1, seed = 5 } = {}) {
  const R = rng(seed), rr = (a, b) => a + (b - a) * R(), STEP = .05, TREFOLI = 8, CORDE = 3, TOT = TREFOLI * CORDE;
  const pos = [], par = [], root = [], fisso = [], main = [], base = []; // un nodo = un punto dello scheletro; fisso = spessore deciso qui
  const node = (p, parent, isRoot, r = 0, m = -1) => { pos.push(p); par.push(parent); root.push(isRoot); fisso.push(r); main.push(m); return pos.length - 1; };
  const onda = () => { const a = rr(0, TAU), b = rr(0, TAU), f = rr(.8, 1.25); return x => Math.sin(x * f * 1.9 + a) * .62 + Math.sin(x * f * 4.7 + b) * .38; };

  /* radici secondarie: serpeggiano sul pavimento e si dividono */
  const radice = (da, dir, lung, r0, livello) => {
    const o = onda(), n = Math.max(4, Math.round(lung / STEP)); let p = pos[da], id = da, prossima = rr(.18, .4) * lung, lato = R() < .5 ? 1 : -1;
    for (let i = 1; i <= n; i++) { const u = i / n, a = dir + o(u * lung * 1.6) * .55, r = r0 * mix(1, .16, Math.pow(u, .8)), y = SUOLO + r * .45 + Math.max(0, o(u * lung * 2.3 + 9)) * .05 * (1 - u);
      p = [p[0] + Math.cos(a) * STEP, mix(p[1], y, .3), p[2] + Math.sin(a) * STEP]; id = node(p, id, true, r);
      if (livello < 2 && u * lung > prossima && u < .85) { radice(id, a + lato * rr(.45, .95), lung * rr(.3, .55) * (1 - u * .4), r * .72, livello + 1); lato = -lato; prossima = u * lung + rr(.16, .36) * lung; } }
  };

  /* le corde: aperte alla base, strette in vita, di nuovo aperte in alto */
  const punti = [], cime = [], Y0 = -1.3, Y1 = .55, giro0 = h => .29 + .32 * Math.pow(clamp(1 - h, 0, 1.4), 2.4) + .2 * Math.pow(clamp(h, 0, 1.4), 3);
  for (let s = 0; s < TREFOLI; s++) {
    const a = s / TREFOLI * TAU + rr(-.1, .1), tw = 2.05 + rr(-.18, .18), fase = rr(0, TAU), verso = s % 2 ? 1 : -1, erto = s % 3 === 1, O = erto ? rr(.6, 1.05) : rr(1.6, 2.3), H = erto ? rr(2.6, 3.05) : rr(1.45, 2.25), a1 = a + tw + .06;
    const treccia = (h, k, ro) => { const gira = h * (1.5 - .5 * h * h), an = a + tw * gira, rad = giro0(h), q = fase + k * TAU / CORDE + verso * gira * 6.4, c = Math.cos(q) * ro, t = Math.sin(q) * ro, y = mix(Y0, Y1, h); return [Math.cos(an) * (rad + c) - Math.sin(an) * t, y, Math.sin(an) * (rad + c) + Math.cos(an) * t]; };
    for (let k = 0; k < CORDE; k++) {
      const rc = .051 * rr(.84, 1.2), avvio = treccia(0, k, .068);
      const v = polar(1, fase + k * TAU / CORDE, 0), via = (P, q, y = .7) => [P[0] + v[0] * q, P[1] + Math.sin(k * 2.1 + s) * q * y, P[2] + v[2] * q];
      const P = []; for (let i = 0; i <= 11; i++) P.push(treccia(i / 11, k, mix(.068, .057, i / 11)));
      P.push(via(polar(mix(.52, O, .32), a1 + rr(-.05, .05), mix(Y1, H, .38)), .08), via(polar(O * .64, a1 + rr(-.1, .1), mix(Y1, H, .72)), .3), via(polar(O, a1 + rr(-.16, .16), H), .82)); cime.push([P.at(-1), rr(.5, .74) * (erto ? 1.05 : 1)]);
      const su = spline(P, STEP);

      // la radice: scende dal tronco, tocca terra da sola e prosegue lontano
      const meta = ((s * CORDE + k) / TOT) * TAU + rr(-.06, .06) - .25, alta = k === 1, giro = q => a + (Math.atan2(Math.sin(meta - a), Math.cos(meta - a))) * q, tocca = alta ? rr(1.95, 2.45) : rr(1.25, 1.65), L = alta ? rr(4, 5) : rr(3, 4.6), o = onda(), o2 = onda();
      const G = alta ? [avvio, polar(.86, giro(.3), -1.4), polar(1.22, giro(.65), -1.66 + rr(-.08, .08)), polar(mix(1.22, tocca, .6), giro(.92), -2.2)] : [avvio, polar(.74, giro(.3), -1.68), polar(.92, giro(.6), -2.1), polar(mix(.92, tocca, .6), giro(.88), -2.5)];
      for (let q = tocca; q < L; q += .3) G.push(polar(q, meta + o(q * .9) * .2 / Math.sqrt(q), SUOLO + .035 + Math.max(0, o2(q * 1.5)) * .17 * (1 - q / L)));
      G.push(polar(L, meta + o(L * .9) * .2 / Math.sqrt(L), SUOLO - .02));
      const giu = spline(G, STEP), corda = [...giu.slice(1).reverse(), ...su], m0 = giu.length - 1;
      for (let g = 0; g < 34; g++) { const o = corda.map(q => q.slice()); for (let i = 1; i < corda.length - 1; i++) { const f = .5 * liscio(-2.55, -2.05, o[i][1]); for (let j = 0; j < 3; j++) corda[i][j] = mix(o[i][j], (o[i - 1][j] + o[i + 1][j]) / 2, f); } } // curva unica, senza gomiti; a terra resta viva
      const mid = node(corda[m0], -1, false, rc, 0); base.push(mid);
      let p = mid; corda.slice(m0 + 1).forEach((q, i) => { const u = (i + 1) / su.length; p = node(q, p, false, mix(rc, .021, Math.pow(clamp((u - .38) / .62, 0, 1), .85)), u); });
      p = mid; let prossima = tocca + rr(.05, .5), lato = R() < .5 ? 1 : -1;
      corda.slice(0, m0).reverse().forEach((q, i) => { const u = (i + 1) / giu.length, d = Math.hypot(q[0], q[2]), r = rc * (1 + .32 * liscio(0, .22, u) - .1 * u) * mix(1, .13, Math.pow(liscio(.12, 1.04, u), .9)); p = node(q, p, true, r, u);
        if (d > prossima && u < .93) { punti.push([p, meta + lato * rr(.4, .85), rr(.7, 1.5) * detail ** .5 * (1.1 - u * .55), r * .62]); lato = -lato; prossima = d + rr(.24, .62); } });
    }
  }
  const nMain = pos.length; for (const x of punti) radice(...x, 0);

  /* la chioma: ogni punta insegue i punti liberi vicini */
  { const A = [], n = Math.round(31000 * detail), nubi = cime.map(([c, r]) => [c[0], c[1] + r * .12, c[2], r]); for (let i = 0; i < 5; i++) nubi.push([...polar(rr(.2, .8), i * 1.2566 + .5, rr(2.75, 3.1)), rr(.4, .55)]);
    while (A.length < n) { const l = nubi[R() * nubi.length | 0], u = unit([rr(-1, 1), rr(-1, 1), rr(-1, 1)]), s = Math.pow(R(), .4) * l[3]; A.push([l[0] + u[0] * s * 1.14, l[1] + u[1] * s * (u[1] > 0 ? .56 : .34), l[2] + u[2] * s * 1.14]); }
    const infl = .7, kill = .07, C = .3, G = 32, cella = p => { const x = (p[0] + 4.8) / C | 0, y = (p[1] + 1) / C | 0, z = (p[2] + 4.8) / C | 0; return [clamp(x, 0, G - 1), clamp(y, 0, G - 1), clamp(z, 0, G - 1)]; }, g = Array.from({ length: G ** 3 }, () => null);
    A.forEach((p, i) => { const [x, y, z] = cella(p), k = x + G * (y + G * z); (g[k] ||= []).push(i); });
    const near = new Int32Array(n).fill(-1), nd = new Float32Array(n).fill(infl * infl), dead = new Uint8Array(n), figli = new Map(), Q = Math.ceil(infl / C);
    let fresh = []; for (let i = 0; i < nMain; i++) if (!root[i] && main[i] > .62) fresh.push(i);
    for (let it = 0; it < 200 && fresh.length; it++) {
      for (const m of fresh) { const q = pos[m], [cx, cy, cz] = cella(q);
        for (let z = Math.max(0, cz - Q); z <= Math.min(G - 1, cz + Q); z++) for (let y = Math.max(0, cy - Q); y <= Math.min(G - 1, cy + Q); y++) for (let x = Math.max(0, cx - Q); x <= Math.min(G - 1, cx + Q); x++) { const L = g[x + G * (y + G * z)]; if (L) for (const i of L) if (!dead[i]) { const e = A[i][0] - q[0], f = A[i][1] - q[1], h = A[i][2] - q[2], d = e * e + f * f + h * h; if (d < nd[i]) { nd[i] = d; near[i] = m; } } } }
      const pull = new Map(); fresh = [];
      for (let i = 0; i < n; i++) { if (dead[i] || near[i] < 0) continue; if (nd[i] < kill * kill) { dead[i] = 1; continue; } const m = near[i], q = pos[m], d = Math.sqrt(nd[i]); let v = pull.get(m); if (!v) pull.set(m, v = [0, 0, 0]); for (let j = 0; j < 3; j++) v[j] += (A[i][j] - q[j]) / d; }
      for (const [m, v] of pull) { const k = figli.get(m) || 0; if (k > 2) continue; const u = unit(v), J = .27, e = unit([u[0] + rr(-J, J), u[1] + rr(-J, J) + .04, u[2] + rr(-J, J)]); figli.set(m, k + 1); fresh.push(node([0, 1, 2].map(j => pos[m][j] + e[j] * STEP), m, false)); }
    } }

  /* smussa gli spigoli, poi calcola carico e spessore */
  const N = pos.length, kids = Array.from({ length: N }, () => []); for (let i = 0; i < N; i++) if (par[i] >= 0) kids[par[i]].push(i);
  const load = new Float64Array(N); for (let i = N - 1; i >= 0; i--) { if (!kids[i].length) load[i] = 1; if (par[i] >= 0) load[par[i]] += load[i]; }
  for (let i = 0; i < N; i++) kids[i].sort((a, b) => (main[b] >= 0) - (main[a] >= 0) || fisso[b] - fisso[a] || load[b] - load[a]);
  for (let s = 0; s < 7; s++) { const o = pos.map(p => [...p]); for (let i = nMain; i < N; i++) if (kids[i].length && !root[i]) for (let j = 0; j < 3; j++) pos[i][j] = o[i][j] * .5 + (o[par[i]][j] + o[kids[i][0]][j]) * .25; }
  const rad = new Float32Array(N), len = new Float32Array(N); let mU = 0, mR = 0;
  for (let i = 0; i < N; i++) { if (par[i] >= 0) { len[i] = len[par[i]] + dist(pos[i], pos[par[i]]); root[i] ? mR = Math.max(mR, len[i]) : mU = Math.max(mU, len[i]); } rad[i] = Math.max(fisso[i], root[i] ? .0062 : .0043 * Math.pow(load[i], .43)); if (main[i] >= 0) rad[i] = Math.min(rad[i], .075); }
  for (let i = nMain; i < N; i++) rad[i] = Math.min(rad[i], rad[par[i]] * .97);
  const tOf = i => root[i] ? .34 * (1 - len[i] / mR) : .34 + .66 * len[i] / mU;

  /* quanta luce arriva: ogni punto è coperto dal resto della pianta */
  const G = 60, cell = 11 / G, grid = new Float32Array(G ** 3), at = p => { const x = (p[0] + 5.5) / cell | 0, y = (p[1] + 5.5) / cell | 0, z = (p[2] + 5.5) / cell | 0; return x < 0 || y < 0 || z < 0 || x >= G || y >= G || z >= G ? -1 : x + G * (y + G * z); };
  for (let i = 0; i < N; i++) { const c = at(pos[i]); if (c >= 0) grid[c] += (root[i] || main[i] >= 0 ? .012 : .022) + rad[i] * 1.5; }
  const dirs = [[0, 1, 0], [.8, .6, 0], [-.8, .6, 0], [0, .6, .8], [0, .6, -.8], [.7, 0, .7], [-.7, 0, .7], [.7, 0, -.7], [-.7, 0, -.7]];
  const luce = p => { let s = 0; for (const d of dirs) { let o = 0; for (let k = 1.3; k < 9; k++) { const c = at([p[0] + d[0] * cell * k, p[1] + d[1] * cell * k, p[2] + d[2] * cell * k]); if (c >= 0) o += grid[c]; } s += Math.exp(-o * .8); } return clamp(.16 + s / dirs.length * 1.08, 0, 1); };
  const ao = pos.map(luce);

  /* raddoppia i punti dei rami visibili da vicino, così le curve restano morbide */
  const infittisci = t => { const m = (a, i) => (a[i] + a[i + 1]) / 2, due = a => a.flatMap((x, i) => i < a.length - 1 ? [x, m(a, i)] : [x]), p = t.pts, L = p.length; t.pts = p.flatMap((q, i) => { if (i === L - 1) return [q]; const a = p[Math.max(0, i - 1)], c = p[i + 1], d = p[Math.min(L - 1, i + 2)]; return [q, [0, 1, 2].map(j => (9 * (q[j] + c[j]) - a[j] - d[j]) / 16)]; }); for (const k of ['r', 't', 'ao', 'len']) t[k] = due(t[k]); return t; };
  /* tubi: le corde intere, poi un tubo per ramo */
  const tubes = [], starts = [], scendi = (i, o) => { while (i != null) { o.push(i); const K = kids[i]; for (let k = 1; k < K.length; k++) starts.push([K[k], i]); i = K[0]; } };
  for (const b of base) { const up = [], dn = [], K = kids[b]; scendi(K.find(k => !root[k]), up); scendi(K.find(k => root[k]), dn); const ids = [...dn.reverse(), b, ...up], r = ids.map(i => rad[i]); r[0] *= .3; r[r.length - 1] *= .4;
    tubes.push({ pts: ids.map(i => pos[i]), r, t: ids.map(tOf), ao: ids.map(i => ao[i]), len: ids.map(i => root[i] ? -len[i] : len[i]), big: .1, fascio: true }); }
  while (starts.length) { const [first, from] = starts.pop(), ids = [from]; scendi(first, ids); const r = ids.map(i => rad[i]), svaso = Math.min(rad[from] * .85, r[1] * 1.9); r[0] = svaso; if (r.length > 4) { r[1] = Math.min(svaso, r[1] * 1.45); r[2] *= 1.16; } r[r.length - 1] *= .3; tubes.push({ pts: ids.map(i => pos[i]), r, t: ids.map(tOf), ao: ids.map(i => ao[i]), len: ids.map(i => len[i]), big: Math.max(...r) }); if (tubes.at(-1).big > .0075) infittisci(tubes.at(-1)); }

  /* viticci: fili sottili che si avvolgono attorno al tronco */
  const leaves = [], foglia = (p, d, n, t, o, s) => leaves.push({ p, d, n, t, ao: o, s, a: rr(-.5, .5) });
  for (let i = 0; i < 4; i++) { const a0 = i * 1.6 + rr(-.3, .3), giri = rr(.75, 1.25) * TAU * (i % 2 ? 1 : -1), y0 = rr(-1.5, -1.2), y1 = rr(.4, .9), f = onda(), P = []; for (let q = 0; q <= 26; q++) { const u = q / 26, y = mix(y0, y1, u), h = (y - Y0) / (Y1 - Y0); P.push(polar(giro0(h) + .118 + f(u * 5) * .02, a0 + giri * u, y)); }
    const pts = spline(P, .035), t = pts.map(p => .3 + .16 * clamp((p[1] + 1.8) / 2.6, 0, 1)), rv = rr(.0065, .0095); tubes.push({ pts, r: pts.map((_, k) => rv * Math.min(1, k / 8 + .15, (pts.length - 1 - k) / 14 + .08)), t, ao: pts.map(luce), len: pts.map((_, k) => k * .035), big: rv });
    for (let k = 14; k < pts.length - 3; k += 11 + (R() * 13 | 0)) { const p = pts[k], fuori = unit([p[0], 0, p[2]]), d = unit([fuori[0] * .8 + rr(-.5, .5), rr(.1, .8), fuori[2] * .8 + rr(-.5, .5)]); foglia(p, d, unit([fuori[0], .9, fuori[2]]), t[k] + .1, .9, rr(.45, .75)); } }

  /* rametti finali e foglie */
  const ends = []; for (let i = nMain; i < N; i++) if (!kids[i].length && !root[i]) ends.push(i);
  for (const i of ends) { const p = pos[i], d = unit([0, 1, 2].map(j => p[j] - pos[par[i]][j])), e = unit([d[0] + rr(-.5, .5), d[1] + rr(-.45, .35), d[2] + rr(-.5, .5)]), l = rr(.1, .2), c = rr(-.05, .005), pts = [0, .25, .5, .75, 1].map(s => [p[0] + e[0] * l * s, p[1] + e[1] * l * s + c * s * s, p[2] + e[2] * l * s]), t = tOf(i);
    tubes.push({ pts, r: [.0042, .0037, .0031, .0025, .0013], t: Array(5).fill(t), ao: Array(5).fill(ao[i]), len: [0, .25, .5, .75, 1].map(s => s * l), big: .0042 });
    const lat = unit([e[2], 0, -e[0]]), folto = R(), quante = folto > .55 ? 4 : folto > .12 ? 3 : 2;
    for (let m = 0; m < quante; m++) { const punta = m === 0, g = m % 2 ? 1 : -1, b = pts[punta ? 4 : 4 - (m + 1 >> 1)], h = punta ? unit([e[0] + rr(-.2, .2), e[1] + rr(-.35, .1), e[2] + rr(-.2, .2)]) : unit([e[0] * .62 + lat[0] * g + rr(-.3, .3), e[1] * .5 + rr(-.45, .3), e[2] * .62 + lat[2] * g + rr(-.3, .3)]);
      foglia(b, h, unit([rr(-.5, .5) + p[0] * .1, 1, rr(-.5, .5) + p[2] * .1]), t, ao[i], (punta ? 1.12 : .92) * rr(.72, 1.22)); } }

  /* posti per i progetti: punte esterne, ognuna il più lontano possibile dalle altre */
  const bassi = new Map(), casella = p => Math.round(p[0] / .3) + ',' + Math.round(p[2] / .3); for (const i of ends) { const k = casella(pos[i]), v = bassi.get(k); if (v == null || pos[i][1] < pos[v][1]) bassi.set(k, i); }
  const free = [...bassi.values()].filter(i => Math.hypot(pos[i][0], pos[i][2]) > 1.35), order = [];
  let next = free.reduce((b, i) => { const v = pos[i][2] - Math.abs(pos[i][0] - 1.5) - Math.abs(pos[i][1] - 1.35); return v > b[0] ? [v, i] : b; }, [-99, free[0]])[1]; const dm = new Map(free.map(i => [i, 1e9]));
  while (next != null && order.length < 60) { order.push(next); dm.delete(next); let best = .3, n2 = null; for (const [i, d] of dm) { const v = Math.min(d, dist(pos[i], pos[next])); dm.set(i, v); if (v > best) { best = v; n2 = i; } } next = n2; }
  const path = k => { const up = []; let i = order[k]; while (i >= 0) { up.push(i); if (par[i] < 0) break; i = par[i]; } const dn = []; let j = kids[i].find(x => root[x]); while (j != null) { dn.push(j); j = kids[j][0]; } const ids = [...dn.reverse(), ...up.reverse()]; return { pts: ids.map(i => pos[i]), r: ids.map(i => rad[i]), t: ids.map(tOf) }; };
  // attorno alle gemme più probabili le foglie lasciano spazio, così il progetto si vede
  const vetrina = order.slice(0, 24).map(i => pos[i]), libere = leaves.filter(({ p }) => !vetrina.some(q => p[1] < q[1] + .06 && p[1] > q[1] - 1 && Math.hypot(p[0] - q[0], p[2] - q[2]) < .28));
  return { tubes, leaves: libere, tips: order.map(i => pos[i]), order: order.map((_, i) => i), path, nodi: N };
}
