import * as THREE from 'three';
import { buildShape, rng } from './shape.js';

const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;

export function createScene(canvas, { calm = false, onHover, onPick, onIdle } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 2);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 80);
  scene.fog = new THREE.Fog(0xf3f2f0, 8, 21);
  const U = { uGrow: { value: calm ? 2 : 0 }, uTime: { value: 0 }, uPulse: { value: 0 } };

  /* luce: uno studio bianco con pannelli scuri, così l'oro ha contrasto */
  { const s = new THREE.Scene(), box = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
    box('#b9b2a6', .55, 0, 0, 0, 20, 20, 20);
    box('#ffffff', 7, 0, 9, 0, 9, .2, 9); box('#fff4dd', 6, 8.5, 2, 4, .2, 9, 3); box('#ffffff', 5, -8.5, 3, 3, .2, 8, 2.4); box('#ffffff', 3.5, 1, 2, -9, 7, 7, .2); box('#fff1d6', 4, -2, 3, 9, 2.4, 9, .2);
    box('#17130d', 1, 5, 0, 9, 4, 14, .3); box('#17130d', 1, -7, 0, 8.8, 4, 14, .3); box('#17130d', 1, 9, 0, -4, .3, 14, 5); box('#17130d', 1, -9, 0, -4, .3, 14, 5); box('#4a3c25', 1, 0, -9, 0, 18, .3, 18);
    const g = new THREE.PMREMGenerator(renderer); scene.environment = g.fromScene(s, .03).texture; g.dispose(); }

  /* quarzo bianco: calcolato una volta sola in una texture */
  const quartz = (w, h) => { const rt = new THREE.WebGLRenderTarget(w, h, { colorSpace: THREE.SRGBColorSpace }); rt.texture.wrapS = THREE.RepeatWrapping; const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene();
    sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;${NOISE}
void main(){float a=v.x*6.2831853,b=(v.y-.5)*3.1415926;vec3 p=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b))*2.1;
vec3 q=p+1.5*vec3(fbm(p+3.),fbm(p+9.),fbm(p+17.));float v1=1.-abs(2.*fbm(q*1.15)-1.),v2=1.-abs(2.*fbm(q*2.6+5.)-1.);
float cloud=fbm(p*1.1+q*.5);vec3 c=mix(vec3(.985,.982,.975),vec3(.86,.86,.862),smoothstep(.4,.85,cloud));
c-=vec3(.17,.17,.165)*pow(v1,60.)*smoothstep(.4,.6,cloud);c-=vec3(.05,.05,.048)*pow(v1,9.)*smoothstep(.45,.7,cloud);c-=vec3(.06,.06,.057)*pow(v2,60.);
c+=.03*smoothstep(.55,.7,fbm(q*3.));gl_FragColor=vec4(c,1.);}` })));
    renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(null); return rt.texture; };
  const wall = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 32), new THREE.MeshBasicMaterial({ map: quartz(small ? 2048 : 4096, small ? 1024 : 2048), side: THREE.BackSide, fog: false, toneMapped: false }));
  wall.material.map.colorSpace = THREE.NoColorSpace; wall.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <colorspace_fragment>', ''); };
  scene.add(wall);

  const tree = new THREE.Group(); tree.position.y = -.35; scene.add(tree);
  const shape = buildShape({ detail: small ? .65 : 1 });

  /* corteccia d'oro: rilievo, fessure e linfa luminosa calcolati nello shader */
  const bark = new THREE.MeshStandardMaterial({ color: '#cf9a3c', metalness: .92, roughness: .42, envMapIntensity: 1.2 });
  bark.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB;attribute vec3 aC,aN,aM;varying vec4 vB;varying vec3 vC,vN1,vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=aB;vC=aC;vN1=normalMatrix*aN;vN2=normalMatrix*aM;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uGrow,uTime;varying vec4 vB;varying vec3 vC,vN1,vN2;${NOISE}
float barkH(vec3 p){float w=n3(p*.55+4.)*1.6;float a=1.-abs(2.*n3(p*vec3(1.,1.,1.)+w)-1.),b=1.-abs(2.*n3(p*2.3+w*1.7+9.)-1.);return .62*a*a+.28*b*b+.1*n3(p*6.5);}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vB.x>uGrow)discard;')
      .replace('#include <map_fragment>', `float bk=smoothstep(.006,.045,vB.z);vec3 bp=vec3(vC.xy*15.,vC.z*3.1);float bh=barkH(bp);float cav=smoothstep(.2,.62,bh);
diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.2,.115,.05),vec3(1.12,1.08,1.),cav),bk);diffuseColor.rgb*=mix(vec3(.62,.5,.36),vec3(1.),vB.y);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.36,mix(.85,.41,cav),bk)+.1*(1.-vB.y);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(bk>.02){const float e=.09;vec3 g=(vec3(barkH(bp+vec3(e,0,0)),barkH(bp+vec3(0,e,0)),barkH(bp+vec3(0,0,e)))-bh)/e;vec3 n1=normalize(vN1),n2=normalize(vN2);vec3 G=15.*(g.x*n1+g.y*n2)+3.1*g.z*cross(n1,n2);G-=dot(G,normal)*normal;float far=smoothstep(16.,5.,vViewPosition.z);normal=normalize(normal-.066*bk*mix(.4,1.,far)*G);vec3 V=normalize(vViewPosition);float nv=dot(normal,V);normal=normalize(normal+V*max(0.,.16-nv));}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance+=vec3(1.,.72,.28)*exp(-abs(vB.x-uGrow)*38.)*1.6;
float flow=.5+.5*sin(vB.w*5.-uTime*1.3+n3(bp*.3)*5.);totalEmissiveRadiance+=vec3(1.,.5,.1)*(1.-cav)*(1.-cav)*bk*(.2+.85*flow*flow);`)
      .replace('#include <aomap_fragment>', 'float shade=mix(.24,1.,vB.y)*mix(1.,mix(.42,1.,cav),bk);reflectedLight.indirectSpecular*=shade;reflectedLight.indirectDiffuse*=shade;reflectedLight.directSpecular*=mix(.5,1.,shade);'); };
  { const T = shape.tubes, q = small ? .7 : 1; let nv = 0, ni = 0;
    for (const t of T) { t.sd = t.fascio ? Math.round(30 * q) : t.big > .05 ? Math.round(14 * q) : t.big > .02 ? 8 : t.big > .008 ? 6 : t.big > .0045 ? 4 : 3; nv += t.pts.length * (t.sd + 1); ni += (t.pts.length - 1) * t.sd * 6; }
    const P = new Float32Array(nv * 3), B = new Float32Array(nv * 4), C = new Float32Array(nv * 3), F1 = new Float32Array(nv * 3), F2 = new Float32Array(nv * 3), X = new Uint32Array(ni), N = new Float32Array(nv * 3); let v = 0, x = 0;
    const tan = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), c = new THREE.Vector3();
    T.forEach((t, ti) => { const L = t.pts.length, S = t.sd + 1, v0 = v, ph = ti * 1.7; n.set(.31, .2, .93);
      for (let i = 0; i < L; i++) { const p = t.pts[i], q1 = t.pts[Math.min(L - 1, i + 1)], o = t.pts[Math.max(0, i - 1)], r = t.r[i];
        tan.set(q1[0] - o[0], q1[1] - o[1], q1[2] - o[2]).normalize(); n.addScaledVector(tan, -n.dot(tan)).normalize(); b.crossVectors(tan, n);
        for (let j = 0; j <= t.sd; j++) { const w = j / t.sd * 6.283185, l = t.len[i]; let k = 1;
          if (r > .03) { const f = w + l * 1.5 + ph; k = 1 + clamp((r - .03) * 9, 0, 1) * (.13 * Math.sin(f * 3) + .075 * Math.sin(f * 5 + l * 2.2 + 1.3) + .06 * Math.sin(l * 7.3 + ph * 3 + 1.2 * Math.sin(w + ph))); }
          const cw = Math.cos(w), sw = Math.sin(w), y = v * 3; P[y] = p[0] + (n.x * cw + b.x * sw) * r * k; P[y + 1] = p[1] + (n.y * cw + b.y * sw) * r * k; P[y + 2] = p[2] + (n.z * cw + b.z * sw) * r * k;
          B[v * 4] = t.t[i]; B[v * 4 + 1] = t.ao[i]; B[v * 4 + 2] = r; B[v * 4 + 3] = l; C[y] = cw * r + ph; C[y + 1] = sw * r + ph * .37; C[y + 2] = l + ph; F1[y] = n.x; F1[y + 1] = n.y; F1[y + 2] = n.z; F2[y] = b.x; F2[y + 1] = b.y; F2[y + 2] = b.z;
          if (i < L - 1 && j < t.sd) { X[x++] = v; X[x++] = v + 1; X[x++] = v + S; X[x++] = v + 1; X[x++] = v + S + 1; X[x++] = v + S; } v++; } }
      for (let i = 0; i < L; i++) for (let j = 0; j <= t.sd; j++) { const at = (i, j) => (v0 + clamp(i, 0, L - 1) * S + (j + t.sd) % t.sd) * 3, A = at(i, j - 1), D = at(i, j + 1), E = at(i - 1, j), F = at(i + 1, j), y = (v0 + i * S + j) * 3, me = at(i, j), pt = t.pts[i];
        e1.set(P[D] - P[A], P[D + 1] - P[A + 1], P[D + 2] - P[A + 2]); e2.set(P[F] - P[E], P[F + 1] - P[E + 1], P[F + 2] - P[E + 2]); c.crossVectors(e1, e2).normalize(); if (c.x * (P[me] - pt[0]) + c.y * (P[me + 1] - pt[1]) + c.z * (P[me + 2] - pt[2]) < 0) c.negate(); N[y] = c.x; N[y + 1] = c.y; N[y + 2] = c.z; } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4)); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.setAttribute('aN', new THREE.BufferAttribute(F1, 3)); g.setAttribute('aM', new THREE.BufferAttribute(F2, 3)); g.setIndex(new THREE.BufferAttribute(X, 1)); const m = new THREE.Mesh(g, bark); m.frustumCulled = false; tree.add(m); }

  /* foglie: lamine sottili piegate lungo la nervatura */
  const leafGeo = new THREE.BufferGeometry();
  { const v = [], id = [], prof = [[0, 0], [.018, .018], [.027, .042], [.021, .068], [0, .096]]; prof.forEach(([w, y]) => { const z = -y * y * 2.6; v.push(-w, y, z + w * .42, 0, y, z, w, y, z + w * .42); }); for (let i = 0; i < 4; i++) { const k = i * 3; id.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4); } leafGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); leafGeo.setIndex(id); leafGeo.computeVertexNormals(); }
  const leafMat = new THREE.MeshStandardMaterial({ color: '#dcae52', metalness: .85, roughness: .4, side: THREE.DoubleSide });
  leafMat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aL;uniform float uGrow,uTime;varying float vS;').replace('#include <begin_vertex>', `vS=mix(.3,1.,aL.z)*(.75+.5*fract(aL.y*17.));vec3 transformed=position*smoothstep(aL.x+.02,aL.x+.3+aL.y*.3,uGrow);float sw=sin(uTime*(.7+aL.y)+aL.y*40.)*.24;transformed.xz+=vec2(sw,cos(uTime*.6+aL.y*30.)*.14)*transformed.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS;').replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular*=vS;reflectedLight.indirectDiffuse*=vS;'); };
  { const L = shape.leaves, g = leafGeo.clone(), A = new Float32Array(L.length * 3), m = new THREE.InstancedMesh(g, leafMat, L.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
    L.forEach((l, i) => { d.set(...l.d); q.setFromUnitVectors(up, d); q2.setFromAxisAngle(up, l.a); q.multiply(q2); M.compose(new THREE.Vector3(...l.p), q, new THREE.Vector3(l.s, l.s, l.s).multiplyScalar(.82)); m.setMatrixAt(i, M); A.set([l.t, l.ph, l.ao], i * 3); });
    g.setAttribute('aL', new THREE.InstancedBufferAttribute(A, 3)); m.frustumCulled = false; tree.add(m); }

  /* percorso acceso: dalla radice alla gemma scelta */
  const pathMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'attribute float aT;varying float vT;varying float vF;void main(){vT=aT;vec4 m=modelViewMatrix*vec4(position,1.);vF=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float uPulse;varying float vT;varying float vF;void main(){float p=exp(-pow((vT-uPulse)*11.,2.)),a=.34*step(vT,uPulse)+.9*p;gl_FragColor=vec4(mix(vec3(1.,.66,.16),vec3(1.,.95,.74),p*vF),a*smoothstep(0.,.7,vF));}' });
  const pathMesh = new THREE.Mesh(new THREE.BufferGeometry(), pathMat); pathMesh.visible = false; pathMesh.frustumCulled = false; pathMesh.renderOrder = 2; tree.add(pathMesh);
  function light(slot) { pathMesh.visible = slot >= 0; if (slot < 0) return; const { pts, r, t } = shape.path(slot), S = 11, P = [], N = [], T = [], X = [], tan = new THREE.Vector3(), n = new THREE.Vector3(.31, .2, .93), b = new THREE.Vector3(), a = new THREE.Vector3();
    pts.forEach((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)]; tan.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); n.addScaledVector(tan, -n.dot(tan)).normalize(); b.crossVectors(tan, n); const R = r[i] * (r[i] > .05 ? 1.17 : 1.08) + .006;
      for (let j = 0; j < S; j++) { const w = j / (S - 1) * 6.283185; a.copy(n).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); P.push(p[0] + a.x * R, p[1] + a.y * R, p[2] + a.z * R); N.push(a.x, a.y, a.z); T.push(t[i]); if (i < pts.length - 1 && j < S - 1) { const v = i * S + j; X.push(v, v + 1, v + S, v + 1, v + S + 1, v + S); } } });
    pathMesh.geometry.dispose(); const g = pathMesh.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(X); }

  /* scie di linfa che avvolgono tronco e radici */
  if (!calm) { const P = [], T = [], X = [], n = small ? 7 : 13, rs = rng(5); for (let k = 0; k < n; k++) { const a0 = rs() * 6.28, turns = (1.1 + rs() * 1.3) * 6.28, bas = k % 3 === 0, w = .006 + rs() * .008, v0 = P.length / 3, M = 90, ph = rs(), amp = rs() * .12;
      for (let i = 0; i <= M; i++) { const s = i / M, a = a0 + s * turns * (bas ? .55 : 1), y = bas ? -2.55 + .35 * Math.sin(s * 3.1 + k) * s : -2.3 + s * 3.5, r = bas ? 3.1 - s * 2.3 : .62 + 1.5 * Math.pow(1 - s, 5) + .75 * Math.pow(s, 3) + amp * Math.sin(s * 11 + k), h = w * Math.sin(s * 3.1416);
        P.push(Math.cos(a) * r, y - h, Math.sin(a) * r, Math.cos(a) * r, y + h, Math.sin(a) * r); T.push(s, ph, -1, s, ph, 1); if (i < M) { const v = v0 + i * 2; X.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(X);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: 'attribute vec3 aT;varying vec3 v;void main(){v=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uTime,uGrow;varying vec3 v;void main(){float f=fract(v.x*.8-uTime*.07+v.y),a=smoothstep(0.,.55,f)*smoothstep(1.,.86,f)*(1.-v.z*v.z)*smoothstep(0.,.12,v.x)*smoothstep(1.,.8,v.x)*smoothstep(.9,1.4,uGrow);gl_FragColor=vec4(mix(vec3(.80,.52,.12),vec3(1.,.84,.45),smoothstep(.7,.9,f)),a*.6);}' })); m.frustumCulled = false; tree.add(m); }

  /* luce diretta, per dare corpo a tronco e radici */
  const sun = new THREE.DirectionalLight('#fff0d2', 2.6); sun.position.set(4, 7, 5); scene.add(sun);

  /* foglie che cadono */
  const R = rng(21), FALL = calm ? 0 : small ? 9 : 18, fall = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: '#dcae52', metalness: .85, roughness: .4, side: THREE.DoubleSide }), Math.max(1, FALL)), fd = [...Array(FALL)].map(() => ({ r: .8 + R() * 2.2, a: R() * 6.28, y: 1 + R() * 1.8, sp: .035 + R() * .03, ph: R() })), dummy = new THREE.Object3D();
  fall.frustumCulled = false; fall.visible = FALL > 0; tree.add(fall);

  /* polvere d'oro */
  if (!calm) { const n = small ? 90 : 220, p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { const a = R() * 6.28, r = .4 + Math.sqrt(R()) * 4; p.set([Math.cos(a) * r, R() * 6.4, Math.sin(a) * r], i * 3); s[i] = R(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uPx: { value: 1 } }, vertexShader: 'attribute float aS;uniform float uTime,uGrow,uPx;varying float vA;void main(){vec3 p=position;p.y=mod(p.y+uTime*(.05+aS*.09),6.4)-2.7;p.x+=sin(uTime*.3+aS*40.)*.25;p.z+=cos(uTime*.25+aS*70.)*.25;vec4 m=modelViewMatrix*vec4(p,1.);vA=smoothstep(-2.7,-1.8,p.y)*(1.-smoothstep(2.6,3.7,p.y))*(.35+.65*pow(.5+.5*sin(uTime*(1.+aS)+aS*90.),2.))*smoothstep(.1,.9,uGrow);gl_Position=projectionMatrix*m;gl_PointSize=uPx*(2.+aS*aS*4.5)*8./-m.z;}', fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.78,.54,.16,vA*smoothstep(.5,.12,d));}' }));
    m.frustumCulled = false; tree.add(m); scene.userData.dust = m; }

  /* cristalli di quarzo alla base */
  const crystal = (h, w) => { const g = new THREE.CylinderGeometry(w * .92, w, h, 6, 1), c = new THREE.ConeGeometry(w * .92, w * 1.5, 6, 1); c.translate(0, h / 2 + w * .75, 0); g.translate(0, 0, 0); return [g, c]; };
  { const mat = new THREE.MeshPhysicalMaterial({ color: '#f4f3f1', roughness: .12, metalness: 0, transparent: true, opacity: .5, flatShading: true, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: .75, side: THREE.DoubleSide, depthWrite: false });
    for (let i = 0; i < 15; i++) { const a = R() * 6.28, r = 1.3 + R() * 1.7, h = .16 + R() * .4, w = .045 + R() * .075, G = new THREE.Group(); for (const g of crystal(h, w)) G.add(new THREE.Mesh(g, mat)); G.position.set(Math.cos(a) * r, -2.74 + h * .3, Math.sin(a) * r); G.rotation.set(Math.sin(a) * (.15 + r * .2), R() * 3, -Math.cos(a) * (.15 + r * .2)); tree.add(G); }
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), gr = x.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(52,44,32,.5)'); gr.addColorStop(.45, 'rgba(70,64,54,.2)'); gr.addColorStop(1, 'rgba(90,86,80,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = -2.95; sh.renderOrder = -1; tree.add(sh); }

  /* gemme: quarzo fumé con castone d'oro */
  const gemG = (() => { const g = new THREE.CylinderGeometry(.15, .15, .1, 6), a = new THREE.ConeGeometry(.15, .2, 6), b = new THREE.ConeGeometry(.15, .15, 6); a.translate(0, .15, 0); b.rotateX(Math.PI); b.translate(0, -.125, 0); return [g, a, b]; })();
  const gemRing = new THREE.TorusGeometry(.158, .017, 8, 6), ringMat = new THREE.MeshStandardMaterial({ color: '#d9a13c', metalness: 1, roughness: .22 });
  const stem = new THREE.CylinderGeometry(.006, .006, .13, 5); stem.translate(0, .3, 0);
  let gems = [];
  function setProjects(list) {
    for (const g of gems) { tree.remove(g.o); g.m.dispose(); }
    gems = list.slice(0, shape.order.length).map((p, i) => { const s = shape.order[i], o = new THREE.Group(), m = new THREE.MeshPhysicalMaterial({ color: '#17171b', roughness: .06, metalness: .1, flatShading: true, clearcoat: 1, clearcoatRoughness: .04, emissive: '#d08a1c', emissiveIntensity: 0, envMapIntensity: 1.5 });
      for (const g of gemG) o.add(new THREE.Mesh(g, m)); const ring = new THREE.Mesh(gemRing, ringMat); ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 6; o.add(ring);
      const st = new THREE.Mesh(stem, ringMat); o.add(st); o.position.set(...shape.tips[s]); o.position.y -= .28; o.scale.setScalar(.001); tree.add(o); return { o, m, s, id: p.id, k: 0, born: 0 }; });
    hover = -1; light(-1); shownAt = -1;
  }

  /* camera */
  let W = 1, H = 1, yaw = .35, pitch = .1, vy = 0, vp = 0, dist = 12.4, dTo = 12.4, home = 12.4, auto = 1, hover = -1, open = -1, saved = null, shownAt = -1, shift = [0, 0], shiftTo = [0, 0], focus = 0, focusTo = 0, alive = true, needs = true;
  const center = new THREE.Vector3(0, -.05, 0), look = new THREE.Vector3(), gp = new THREE.Vector3(), pr = new THREE.Vector3();
  const resize = () => { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); camera.aspect = W / H; const was = home; home = clamp(W / H < 1.12 ? 12.4 * 1.12 / (W / H) : 12.4, 12.4, 21); dTo *= home / was; dist *= home / was; scene.fog.near = home - 2.4; scene.fog.far = home + 11; if (scene.userData.dust) scene.userData.dust.material.uniforms.uPx.value = dpr; needs = true; };
  const world = (g, v) => v.copy(g.o.position).add(tree.position);
  const project = g => { world(g, pr).project(camera); return [(pr.x + 1) / 2 * W, (1 - pr.y) / 2 * H, pr.z]; };
  const near = (x, y, max) => { let b = -1, bd = 1e9; gems.forEach((g, i) => { const s = project(g), d = Math.hypot(s[0] - x, s[1] - y); if (d < max && d + s[2] * 400 < bd) { bd = d + s[2] * 400; b = i; } }); return b; };
  const setHover = i => { if (i === hover) return; hover = i; light(i < 0 ? (open >= 0 ? gems[open].s : -1) : gems[i].s); U.uPulse.value = calm ? 2 : 0; needs = true; onHover?.(i < 0 ? null : gems[i].id); };

  const ptr = new Map(); let moved = 0, pinch = 0;
  const pos = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, pos(e)); moved = ptr.size > 1 ? 99 : 0; pinch = 0; vy = vp = 0; skip(); });
  canvas.addEventListener('pointermove', e => { const p = pos(e), o = ptr.get(e.pointerId);
    if (!o) { if (e.pointerType === 'mouse' && open < 0) { setHover(U.uGrow.value > 1.1 ? near(...p, 34) : -1); canvas.style.cursor = hover < 0 ? 'grab' : 'pointer'; } return; }
    const dx = p[0] - o[0], dy = p[1] - o[1]; moved += Math.abs(dx) + Math.abs(dy); ptr.set(e.pointerId, p);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dTo = clamp(dTo * pinch / d, 3.2, home * 1.45); pinch = d; }
    else if (moved > 6) { vy = -dx * .0055; vp = dy * .0038; yaw += vy; pitch += vp; auto = 0; onIdle?.(); } needs = true; });
  const up = e => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); pinch = 0; if (!p || e.type === 'pointercancel' || moved > 6) return; vy = vp = 0;
    const i = near(...p, e.pointerType === 'mouse' ? 34 : 46);
    if (i < 0) { setHover(-1); if (open >= 0) onPick?.(null); return; }
    if (e.pointerType !== 'mouse' && hover !== i && open < 0) return setHover(i);
    onPick?.(gems[i].id); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!ptr.size && open < 0) setHover(-1); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); skip(); if (open >= 0) return; dTo = clamp(dTo * Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * .0013), 3.2, home * 1.45); onIdle?.(); needs = true; }, { passive: false });

  let t0 = null, skipped = calm;
  function skip() { if (t0 != null && U.uGrow.value < 1.6) skipped = true; }
  const short = a => Math.atan2(Math.sin(a), Math.cos(a));
  function openProject(id, sh = [0, 0]) { const i = gems.findIndex(g => g.id === id); if (i < 0) return; if (open < 0) saved = { yaw, pitch, d: dTo }; open = i; hover = -1; vy = vp = 0; auto = 0; light(gems[i].s); U.uPulse.value = calm ? 2 : 0; focusTo = 1; shiftTo = sh; skipped = true; const p = gems[i].o.position; yawTo = yaw + short(Math.atan2(p.x, p.z) + .25 - yaw); pitchTo = .08; dTo = W < 760 ? 6.4 : 5; needs = true; }
  function close() { if (open < 0) return; open = -1; light(-1); focusTo = 0; shiftTo = [0, 0]; yawTo = yaw + short(saved.yaw - yaw); pitchTo = saved.pitch; dTo = saved.d; back = 1; needs = true; }
  let yawTo = 0, pitchTo = 0, back = 0, last = 0, slow = 0, lastPos = new THREE.Vector3();

  function frame(now, force) {
    if (t0 == null) t0 = now; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; const t = (now - t0) / 1000; U.uTime.value = calm ? 0 : t;
    if (U.uGrow.value < 2) U.uGrow.value = skipped ? Math.min(2, U.uGrow.value + dt * 2.6) : t < 3.2 ? 1.05 * ease(clamp(t / 3.4, 0, 1)) + .0 : Math.min(2, U.uGrow.value + dt * .75);
    if (U.uPulse.value < 1.4) U.uPulse.value += dt * 1.15;
    const K = calm ? 1 : 1 - Math.exp(-dt * 4.2);
    if (open >= 0 || back) { yaw += (yawTo - yaw) * K; pitch += (pitchTo - pitch) * K; if (back && Math.abs(yawTo - yaw) < .01) { back = 0; auto = 1; } }
    else if (!ptr.size) { vy *= Math.exp(-dt * 3.2); vp *= Math.exp(-dt * 4); yaw += vy; pitch += vp; if (!calm) { auto = Math.min(1, auto + dt * .12); yaw += dt * .045 * auto * (hover < 0 ? 1 : 0); } }
    pitch = clamp(pitch, -.22, .85); dist += (dTo - dist) * K; focus += (focusTo - focus) * K; shift = shift.map((s, i) => s + (shiftTo[i] - s) * K);
    if (open >= 0) lastPos.copy(world(gems[open], gp)); const z = clamp((home - dist) / (home - 3.2), 0, 1); look.copy(center); look.y += z * .25; look.lerp(lastPos, focus);
    camera.position.set(look.x + Math.sin(yaw) * Math.cos(pitch) * dist, look.y + Math.sin(pitch) * dist, look.z + Math.cos(yaw) * Math.cos(pitch) * dist); camera.lookAt(look);
    camera.setViewOffset(W, H, shift[0], shift[1], W, H); camera.updateMatrixWorld();
    gems.forEach((g, i) => { const on = i === hover || i === open, tgt = U.uGrow.value > 1.15 + i * .5 / gems.length ? 1 : 0; g.born += (tgt - g.born) * (calm ? 1 : 1 - Math.exp(-dt * 5)); g.k += ((on ? 1 : 0) - g.k) * (calm ? 1 : 1 - Math.exp(-dt * 8)); g.o.scale.setScalar(Math.max(.001, g.born * (1 + g.k * .3) * (gems.length > 20 ? .64 : .8))); g.m.emissiveIntensity = g.k * .75; g.o.rotation.y = i + (calm ? 0 : t * .25); });
    for (let i = 0; i < FALL; i++) { const f = fd[i], c = (t * f.sp + f.ph) % 1, a = f.a + c * 2.2; dummy.position.set(Math.cos(a) * (f.r + c * .5), f.y - c * (f.y + 2.6), Math.sin(a) * (f.r + c * .5)); dummy.rotation.set(t * .9 + i, i * 2 + t * .5, Math.sin(t + i)); dummy.scale.setScalar(1.25 * Math.min(1, c * 12, (1 - c) * 10) * clamp(U.uGrow.value - .9, 0, 1)); dummy.updateMatrix(); fall.setMatrixAt(i, dummy.matrix); } if (FALL) fall.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
    if (!force && t > 6 && !calm) { slow = slow * .95 + dt * .05; if (slow > .03 && dpr > .8) { dpr = Math.max(.8, dpr * .8); slow = .016; resize(); } }
    const moving = Math.abs(dTo - dist) + Math.abs(focusTo - focus) * 9 + Math.abs(vy) * 50 + Math.abs(shiftTo[0] - shift[0]) + back; needs = moving > .01 || U.uGrow.value < 2 || gems.some(g => g.born < .99);
    api.onFrame?.();
  }
  let raf = 0; const loop = n => { raf = requestAnimationFrame(loop); if (!document.hidden && alive && (!calm || needs)) frame(n); };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  const api = { setProjects, openProject, close, frame, resize, skip, get info() { return renderer.info.render; }, start: () => { if (!raf) raf = requestAnimationFrame(loop); }, stop: () => { cancelAnimationFrame(raf); raf = 0; }, highlight: id => setHover(gems.findIndex(g => g.id === id)), at: id => { const g = gems.find(g => g.id === id); return g && project(g); }, setShift: s => { shiftTo = s; needs = true; }, max: shape.order.length, view: (y, p, d) => { yaw = y; pitch = p; dist = dTo = d; } , get hasOpen() { return open >= 0; } };
  return api;
}
