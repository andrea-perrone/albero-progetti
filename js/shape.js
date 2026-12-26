// Forma dell'albero: solo matematica, nessuna dipendenza.
// 1. Dieci fasci intrecciati formano radici principali, tronco e grandi rami.
// 2. Rami e radici minori crescono con la "colonizzazione dello spazio": ogni punta insegue
//    i punti liberi più vicini, come una pianta che cerca luce. Così la ramificazione è irregolare e naturale.
// 3. Lo spessore di ogni ramo dipende da quanti rametti sostiene.
export const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const polar = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
function spline(P, step) {
  const out = [];
  for (let k = 0; k < P.length - 1; k++) { const a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)], n = Math.max(2, Math.round(dist(b, c) / step));
    for (let i = 0; i < n; i++) { const t = i / n; out.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))); } }
  out.push(P.at(-1)); return out;
}

export function buildShape({ detail = 1, seed = 11 } = {}) {
  const R = rng(seed), rr = (a, b) => a + (b - a) * R(), STEP = .06, FASCI = 10;
  const pos = [], par = [], main = [], root = [], base = []; // un nodo = un punto dello scheletro
  const node = (p, parent, isRoot, m = -1) => { pos.push(p); par.push(parent); root.push(isRoot); main.push(m); return pos.length - 1; };
  const wob = (p, k) => [p[0] + rr(-k, k), p[1] + rr(-k, k) * .6, p[2] + rr(-k, k)];

  /* fasci principali */
  for (let i = 0; i < FASCI; i++) {
    const a = i / FASCI * 6.2832 + rr(-.18, .18), tw = 1.75 + rr(-.35, .35), q = i === FASCI - 1 ? .25 : 1, tr = (.2 + rr(-.035, .04)) * q, erto = i % 3 === 1;
    const O = erto ? rr(.45, .85) : rr(1.3, 1.85), H = erto ? rr(2.2, 2.7) : rr(1.1, 1.85), a1 = a + tw + .25;
    const mid = node(polar(tr + .02, a, -1.3), -1, false, 0); base.push(mid);
    const su = spline([pos[mid], polar(tr, a + tw * .36, -.82), polar(tr * .97, a + tw * .72, -.36), polar(tr * 1.15 + .02, a + tw, .06), wob(polar(mix(tr, O, .34), a1 + rr(-.15, .15), mix(.1, H, .42)), .07), wob(polar(O * .68, a1 + rr(-.22, .22), mix(.1, H, .74)), .1), polar(O, a1 + rr(-.25, .25), H)], STEP);
    let p = mid; su.slice(1).forEach((v, k) => { p = node(v, p, false, (k + 1) / su.length); });
    const L = rr(1.2, 1.9), b1 = a - rr(.1, .5), giu = spline([pos[mid], polar(tr * 1.25 + .05, a - .12, -1.68), polar(.46 + tr * .5, a - .2, -2.02), wob(polar(L * .62, b1, -2.27), .06), wob(polar(L, b1 + rr(-.35, .35), -2.42 + rr(-.08, .1)), .05)], STEP);
    p = mid; giu.slice(1).forEach((v, k) => { p = node(v, p, true, (k + 1) / giu.length); });
  }
  const nMain = pos.length;

  /* crescita verso i punti liberi */
  const grow = (A, isRoot, infl, kill, step, jit, drift) => {
    const nA = A.length, near = new Int32Array(nA).fill(-1), nd = new Float32Array(nA).fill(1e9), dead = new Uint8Array(nA), kids = new Map();
    let fresh = []; for (let i = 0; i < pos.length; i++) if (root[i] === isRoot && (main[i] < 0 || main[i] > (isRoot ? .3 : .42))) fresh.push(i);
    for (let it = 0; it < 170 && fresh.length; it++) {
      for (const n of fresh) { const q = pos[n]; for (let i = 0; i < nA; i++) if (!dead[i]) { const x = A[i][0] - q[0], y = A[i][1] - q[1], z = A[i][2] - q[2], d = x * x + y * y + z * z; if (d < nd[i]) { nd[i] = d; near[i] = n; } } }
      const pull = new Map(); fresh = [];
      for (let i = 0; i < nA; i++) { if (dead[i]) continue; if (nd[i] < kill * kill) { dead[i] = 1; continue; } if (nd[i] > infl * infl) continue; const n = near[i], q = pos[n], d = Math.sqrt(nd[i]); let v = pull.get(n); if (!v) pull.set(n, v = [0, 0, 0]); for (let j = 0; j < 3; j++) v[j] += (A[i][j] - q[j]) / d; }
      for (const [n, v] of pull) { const k = kids.get(n) || 0; if (k > 2) continue; const u = unit(v), g = unit([u[0] + rr(-jit, jit), u[1] + rr(-jit, jit) + drift, u[2] + rr(-jit, jit)]), q = [0, 1, 2].map(j => pos[n][j] + g[j] * step); kids.set(n, k + 1); fresh.push(node(q, n, isRoot)); }
    }
  };
  { const A = [], n = Math.round(8200 * detail), lobi = [...Array(25)].map((_, i) => { const a = i * 2.39996, r = Math.sqrt((i + .5) / 25) * 2.75; return [Math.cos(a) * r, 2.55 - r * r * .2 + (i % 2 ? .22 : -.5) + rr(-.15, .2), Math.sin(a) * r, rr(.55, .9)]; });
    while (A.length < n) { const l = lobi[R() * lobi.length | 0], u = unit([rr(-1, 1), rr(-1, 1), rr(-1, 1)]), s = Math.pow(R(), .42) * l[3]; const p = [l[0] + u[0] * s * 1.15, l[1] + u[1] * s * .95, l[2] + u[2] * s * 1.15]; if (p[1] > .5 + Math.max(0, 1.1 - Math.hypot(p[0], p[2])) * .75) A.push(p); }
    grow(A, false, .9, .1, STEP, .46, .03); }
  { const A = [], n = Math.round(2400 * detail); while (A.length < n) { const a = rr(0, 6.2832), r = .5 + Math.sqrt(R()) * 2.75; A.push(polar(r, a, -2.12 - r * .1 - R() * .55 + Math.sin(a * 5 + r * 2) * .07)); } grow(A, true, .75, .12, STEP * 1.1, .6, -.02); }

  /* smussa gli spigoli, poi calcola carico e spessore */
  const N = pos.length, kids = [...Array(N)].map(() => []); for (let i = 0; i < N; i++) if (par[i] >= 0) kids[par[i]].push(i);
  const load = new Float64Array(N); for (let i = N - 1; i >= 0; i--) { if (!kids[i].length) load[i] = 1; if (par[i] >= 0) load[par[i]] += load[i]; }
  for (let i = 0; i < N; i++) kids[i].sort((a, b) => (main[b] >= 0) - (main[a] >= 0) || load[b] - load[a]);
  for (let s = 0; s < 3; s++) { const o = pos.map(p => [...p]); for (let i = 0; i < N; i++) if (par[i] >= 0 && kids[i].length && main[i] < 0) for (let j = 0; j < 3; j++) pos[i][j] = o[i][j] * .5 + (o[par[i]][j] + o[kids[i][0]][j]) * .25; }
  const rad = new Float32Array(N), len = new Float32Array(N); let mU = 0, mR = 0;
  for (let i = 0; i < N; i++) { if (par[i] >= 0) { len[i] = len[par[i]] + dist(pos[i], pos[par[i]]); root[i] ? mR = Math.max(mR, len[i]) : mU = Math.max(mU, len[i]); }
    const pipe = (root[i] ? .0066 : .0046) * Math.pow(load[i], root[i] ? .5 : .46); rad[i] = pipe;
    if (main[i] >= 0) { const m = main[i], full = root[i] ? mix(.175, .062, Math.pow(m, .8)) : m < .36 ? .165 - m * .06 : mix(.143, .05, Math.pow((m - .36) / .64, .75)); rad[i] = Math.max(pipe, full); } }
  for (let i = nMain; i < N; i++) rad[i] = Math.min(rad[i], rad[par[i]] * .97);
  const tOf = i => root[i] ? .3 * (1 - len[i] / mR) : .3 + .7 * len[i] / mU;

  /* luce che filtra: quanto ogni punto è coperto dal resto della chioma */
  const G = 44, cell = 8 / G, grid = new Float32Array(G * G * G), at = p => { const x = (p[0] + 4) / cell | 0, y = (p[1] + 4) / cell | 0, z = (p[2] + 4) / cell | 0; return x < 0 || y < 0 || z < 0 || x >= G || y >= G || z >= G ? -1 : x + G * (y + G * z); };
  for (let i = 0; i < N; i++) { const c = at(pos[i]); if (c >= 0) grid[c] += .035 + rad[i] * 2.2; }
  const dirs = [[0, 1, 0], [.8, .6, 0], [-.8, .6, 0], [0, .6, .8], [0, .6, -.8], [.7, 0, .7], [-.7, 0, .7], [.7, 0, -.7], [-.7, 0, -.7]];
  const luce = p => { let s = 0; for (const d of dirs) { let o = 0; for (let k = 1.3; k < 9; k++) { const c = at([p[0] + d[0] * cell * k, p[1] + d[1] * cell * k, p[2] + d[2] * cell * k]); if (c >= 0) o += grid[c]; } s += Math.exp(-o * .85); } return clamp(.2 + s / dirs.length * 1.05, 0, 1); };
  const ao = pos.map(luce);

  /* catene di nodi, una per ramo */
  const tubes = [], starts = [...base.map(b => [b, -1])]; const seen = new Uint8Array(N);
  const chain = (first, from) => { const ids = []; if (from >= 0) ids.push(from); let i = first; while (i != null) { ids.push(i); seen[i] = 1; const K = kids[i]; for (let k = 1; k < K.length; k++) starts.push([K[k], i]); i = K[0]; }
    const r = ids.map(i => rad[i]); if (from >= 0) { r[0] = Math.min(rad[from] * .8, r[1] * 1.7); if (r.length > 3) r[1] = Math.min(rad[from] * .8, r[1] * 1.28); } if (ids.length > 2) r[r.length - 1] *= .35;
    tubes.push({ pts: ids.map(i => pos[i]), r, t: ids.map(tOf), ao: ids.map(i => ao[i]), len: ids.map(i => len[i]), big: Math.max(...r) }); };
  // Ogni fascio è un pezzo unico: dalla radice al ramo, senza giunture nel tronco.
  for (const b of base) { const up = [], dn = []; const walk = (i, o) => { while (i != null) { o.push(i); const K = kids[i]; for (let k = 1; k < K.length; k++) starts.push([K[k], i]); i = K[0]; } }; const K = kids[b]; walk(K.find(k => !root[k]), up); walk(K.find(k => root[k]), dn); const ids = [...dn.reverse(), b, ...up];
    const r = ids.map(i => rad[i]); r[0] *= .35; r[r.length - 1] *= .35; tubes.push({ pts: ids.map(i => pos[i]), r, t: ids.map(tOf), ao: ids.map(i => ao[i]), len: ids.map(i => root[i] ? -len[i] : len[i]), big: .17, fascio: true }); }
  starts.splice(0, base.length); while (starts.length) chain(...starts.pop());

  /* rametti finali e foglie, a ciuffi irregolari */
  const leaves = [], ends = []; for (let i = nMain; i < N; i++) if (!kids[i].length && !root[i]) ends.push(i);
  const foglia = (p, d, t, o) => leaves.push({ p, d, t, ao: o, s: rr(.6, 1.25), a: rr(0, 6.28), ph: R() });
  for (const i of ends) { const p = pos[i], d = unit([0, 1, 2].map(j => p[j] - pos[par[i]][j])), folto = R();
    for (let k = 0; k < (folto > .3 ? 2 : 1); k++) { const e = unit([d[0] + rr(-1, 1), d[1] + rr(-.9, .6), d[2] + rr(-1, 1)]), l = rr(.07, .19), c = [rr(-.03, .03), rr(-.045, .015), rr(-.03, .03)], pts = [0, .33, .67, 1].map(s => [0, 1, 2].map(j => p[j] + e[j] * l * s + c[j] * s * s)), t = tOf(i);
      tubes.push({ pts, r: [.0042, .0035, .0027, .0012], t: [t, t, t, t], ao: Array(4).fill(ao[i]), len: [0, .05, .1, .15], big: .0042 });
      if (folto > .16) for (let m = 0; m < (folto > .6 ? 3 : 2); m++) { const s = m ? 1 + (R() * 2 | 0) : 3; foglia(pts[s], unit([e[0] + rr(-1.1, 1.1), e[1] + rr(-1.2, .5), e[2] + rr(-1.1, 1.1)]), t, ao[i]); } } }

  /* posti per le gemme: punte esterne, ognuna il più lontano possibile dalle altre */
  const free = ends.filter(i => pos[i][1] > .75 && Math.hypot(pos[i][0] / 3.1, (pos[i][1] - 1.4) / 2.05, pos[i][2] / 3.1) > .86), order = [];
  let next = free.reduce((b, i) => { const v = pos[i][2] - Math.abs(pos[i][0] - .9) - Math.abs(pos[i][1] - 1.6); return v > b[0] ? [v, i] : b; }, [-99, free[0]])[1]; const dm = new Map(free.map(i => [i, 1e9]));
  while (next != null && order.length < 60) { order.push(next); dm.delete(next); let best = .3, n2 = null; for (const [i, d] of dm) { const v = Math.min(d, dist(pos[i], pos[next])); dm.set(i, v); if (v > best) { best = v; n2 = i; } } next = n2; }
  const path = k => { const up = []; let i = order[k]; while (i >= 0) { up.push(i); if (par[i] < 0) break; i = par[i]; } const dn = []; let j = kids[i].find(x => root[x]); while (j != null) { dn.push(j); j = kids[j][0]; } const ids = [...dn.reverse(), ...up.reverse()]; return { pts: ids.map(i => pos[i]), r: ids.map(i => rad[i]), t: ids.map(tOf) }; };
  return { tubes, leaves, tips: order.map(i => pos[i]), order: order.map((_, i) => i), path, nodi: N };
}
