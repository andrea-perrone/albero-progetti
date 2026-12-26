// Tema Marmo: corde d'oro, foglie di marmo bianco, vuoto nero e pavimento lucido che riflette l'albero.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { rng } from './shape.js';
import { buildShape, SUOLO } from './forma-marmo.js';

const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Rumore che si ripete senza giunture: serve a calcolare texture affiancabili.
const RUMORE = `
float ph(vec2 i,vec2 q){i=mod(i,q);vec3 p=fract(vec3(i.xyx)*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float pn(vec2 u,vec2 q){vec2 x=u*q,i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(ph(i,q),ph(i+vec2(1,0),q),f.x),mix(ph(i+vec2(0,1),q),ph(i+vec2(1,1),q),f.x),f.y);}
float pf(vec2 u,vec2 q){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*pn(u+float(i)*.137,q);q*=2.;a*=.5;}return s;}`;

export function createScene(canvas, { calm = false, onHover, onPick, onIdle } = {}) {
  const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  let dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 2);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 130); camera.layers.enable(1); // livello 1: ciò che non serve riflettere
  const U = { uGrow: { value: calm ? 2 : 0 }, uTime: { value: 0 }, uPulse: { value: 0 }, uKick: { value: 9 }, uPx: { value: 1 } };
  const UV = 'varying vec2 v;varying vec3 P;void main(){v=uv;P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

  /* texture calcolate una volta sola */
  const cuoci = (w, h, corpo, o = {}) => { const rt = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, depthBuffer: false, ...o }), s = new THREE.Scene(), g = new THREE.PlaneGeometry(2, 2), m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;${RUMORE}${corpo}`, blending: THREE.NoBlending }); s.add(new THREE.Mesh(g, m)); renderer.setRenderTarget(rt); renderer.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.setRenderTarget(null); g.dispose(); m.dispose(); return rt.texture; };
  const q = small ? 1 : 2;
  // Corteccia: fibre lunghe, fessure profonde, grana fine. rg = pendenza, b = altezza, a = fessure.
  const tBark = cuoci(512 * q, 1024 * q, `
vec2 al(vec2 u){vec2 w=u+vec2(pf(u,vec2(3.,2.))-.5,pf(u+.37,vec2(2.,3.))-.5)*vec2(.22,.10);float f=1.-abs(2.*pf(w,vec2(7.,2.))-1.),g=pf(w,vec2(18.,2.)),h=pn(w+.2,vec2(64.,5.))*.6+pn(w+.4,vec2(128.,9.))*.4;
float c=1.-smoothstep(0.,.075,abs(pf(w+.61,vec2(6.,2.))-.5)),d=1.-smoothstep(0.,.05,abs(pf(w+.17,vec2(11.,3.))-.48));c=max(c,d*.55);return vec2(clamp(.46*smoothstep(.35,1.,f)+.38*g+.16*h-.42*c,0.,1.),c);}
void main(){vec2 a=al(v);float e=1./900.;vec2 g=vec2(al(v+vec2(e,0.)).x-a.x,al(v+vec2(0.,e)).x-a.x)/e;gl_FragColor=vec4(clamp(g*vec2(.035,.02)+.5,0.,1.),a);}`);
  // Marmo bianco: nuvole grigie leggere, vene sottili. a = vene d'oro, rare.
  const tMarmo = cuoci(512 * q, 512 * q, `
float vena(vec2 u,vec2 q,float l){return 1.-smoothstep(0.,l,abs(pf(u,q)-.5));}
void main(){vec2 w=v+(vec2(pf(v,vec2(4.)),pf(v+.41,vec2(4.)))-.5)*.34;float n=pf(w,vec2(3.)),a=vena(w,vec2(4.),.026)*smoothstep(.3,.5,pf(v+.7,vec2(5.))),b=vena(w+.23,vec2(9.),.02)*.5,s=vena(w,vec2(4.),.11);
vec3 c=mix(vec3(.80,.785,.76),vec3(.50,.505,.52),smoothstep(.40,.72,n)*.8);c*=1.-.3*s;c=mix(c,vec3(.13,.135,.15),a*.9);c=mix(c,vec3(.27,.275,.29),b*.75);
float o=vena(w+.55,vec2(3.),.014)*smoothstep(.5,.62,pf(v+.15,vec2(4.)));gl_FragColor=vec4(c,o);}`);
  // Pavimento: marmo nero. r = vene d'oro, g = vene chiare, b = ondulazione.
  const tNero = cuoci(1024 * q, 1024 * q, `
float vena(vec2 u,vec2 q,float l){return 1.-smoothstep(0.,l,abs(pf(u,q)-.5));}
void main(){vec2 w=v+(vec2(pf(v,vec2(6.)),pf(v+.31,vec2(6.)))-.5)*.2;float m=pf(v+.6,vec2(7.));gl_FragColor=vec4(pow(vena(w,vec2(3.),.006),1.4)*smoothstep(.36,.6,m),vena(w+.4,vec2(15.),.02)*smoothstep(.5,.7,pf(v+.2,vec2(9.))),pf(v,vec2(40.)),1.);}`);

  /* luce: uno studio buio con pochi pannelli grandi, che disegnano riflessi netti sull'oro */
  { const s = new THREE.Scene(), box = (c, i, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
    box('#1b1815', .5, 0, 0, 0, 20, 20, 20);
    box('#fff6e6', 13, 1.5, 9, 2, 7, .2, 5); box('#ffe9c4', 12, 9, 1.5, 3, .2, 9, 2); box('#ffffff', 9, -9, 3, 2, .2, 7, 1.6); box('#dfe9ff', 9, -4, 2, -9, 2.4, 9, .2); box('#ffe2b0', 8, 5.5, 3, -9, 1.6, 8, .2); box('#fff1da', 3.2, 0, 1, 9.4, 5, 3, .2); box('#3a2a14', 1.4, 0, -9, 0, 16, .3, 16);
    const g = new THREE.PMREMGenerator(renderer); scene.environment = g.fromScene(s, .012).texture; g.dispose(); }
  const sole = new THREE.DirectionalLight('#fff0d8', 2.05); sole.position.set(5.4, 10.8, 6.6); sole.castShadow = true; sole.shadow.mapSize.setScalar(small ? 2048 : 4096); Object.assign(sole.shadow.camera, { left: -6.9, right: 6.9, top: 7.1, bottom: -6.6, near: 1, far: 27 }); sole.shadow.bias = -.0006; sole.shadow.normalBias = .012; sole.shadow.radius = 2.2; sole.shadow.intensity = .82; scene.add(sole);
  const taglio = new THREE.DirectionalLight('#bcd2ff', .75); taglio.position.set(-6, 3.5, -6); scene.add(taglio);
  const caldo = new THREE.DirectionalLight('#ffbf70', .7); caldo.position.set(6, .5, -5); scene.add(caldo);

  const tree = new THREE.Group(); tree.position.y = -.35; scene.add(tree);
  const shape = buildShape({ detail: small ? .62 : 1 });
  const usa = (s, extra = {}) => Object.assign(s.uniforms, U, { tBark: { value: tBark }, tMarmo: { value: tMarmo } }, extra);
  const sostituisci = (testo, coppie) => coppie.reduce((t, [a, b]) => { if (!t.includes(a)) throw new Error('Shader cambiato: ' + a); return t.replace(a, b); }, testo);

  /* corteccia d'oro */
  const bark = new THREE.MeshStandardMaterial({ color: '#f2ae48', metalness: 1, roughness: .3, envMapIntensity: 1.4 });
  bark.onBeforeCompile = s => { usa(s);
    s.vertexShader = sostituisci(s.vertexShader, [['#include <common>', '#include <common>\nuniform float uGrow;attribute vec4 aB;attribute vec2 aU;attribute vec3 aD;varying vec4 vB;varying vec2 vU;varying vec3 vD;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvB=aB;vU=aU;vD=normalMatrix*aD;transformed-=normal*aB.z*.92*pow(1.-clamp((uGrow-aB.x)*5.,0.,1.),1.6);']]);
    s.fragmentShader = sostituisci(s.fragmentShader, [['#include <common>', '#include <common>\nuniform float uGrow,uTime,uKick;uniform sampler2D tBark;varying vec4 vB;varying vec2 vU;varying vec3 vD;'],
      ['#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vB.x>uGrow)discard;'],
      ['#include <map_fragment>', `vec4 bk=texture2D(tBark,vU,1.15);float gr=smoothstep(.006,.022,vB.z),cav=smoothstep(.16,.56,bk.b);
diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.30,.15,.055),vec3(1.06,1.03,1.),cav),gr);diffuseColor.rgb*=mix(vec3(.46,.31,.2),vec3(1.),vB.y);`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.27,mix(.62,.2,cav),gr)+.12*(1.-vB.y)+.05*gr*smoothstep(.004,.03,fwidth(vU.x));'],
      ['#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 T=normalize(vD-dot(vD,normal)*normal),Q=cross(T,normal);vec2 g=(bk.rg-.5)*2.;normal=normalize(normal-gr*(.92*g.x*Q+.6*g.y*T));vec3 V=normalize(vViewPosition);normal=normalize(normal+V*max(0.,.12-dot(normal,V)));}`],
      ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float on=mod(uTime*.115,1.9)-.2,on2=uKick*1.1,pul=exp(-pow((vB.x-on)*8.,2.))+1.4*exp(-pow((vB.x-on2)*8.,2.));
totalEmissiveRadiance+=vec3(1.,.4,.07)*exp(-abs(vB.x-uGrow)*60.)*.8;
totalEmissiveRadiance+=vec3(1.,.36,.05)*bk.a*gr*(.035+1.5*pul)+vec3(1.,.55,.16)*pul*.035;`],
      ['#include <aomap_fragment>', 'float om=mix(.1,1.,vB.y)*mix(1.,mix(.35,1.,cav),gr);reflectedLight.indirectSpecular*=om;reflectedLight.indirectDiffuse*=om;reflectedLight.directSpecular*=mix(.45,1.,vB.y);']]); };
  // a crescita finita il taglio non serve più: senza, la scheda grafica salta i punti nascosti
  const barkFisso = bark.clone(); barkFisso.onBeforeCompile = s => { bark.onBeforeCompile(s); s.fragmentShader = sostituisci(s.fragmentShader, [['if(vB.x>uGrow)discard;', '']]); };
  const barkOmbra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  barkOmbra.onBeforeCompile = s => { usa(s); s.vertexShader = sostituisci(s.vertexShader, [['#include <common>', '#include <common>\nattribute vec4 aB;varying float vT;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvT=aB.x;']]); s.fragmentShader = sostituisci(s.fragmentShader, [['#include <common>', '#include <common>\nuniform float uGrow;varying float vT;'], ['#include <clipping_planes_fragment>', 'if(vT>uGrow)discard;']]); };
  let corteccia, grossi = 0; // grossi = indici dei rami visibili nel riflesso
  { const T = shape.tubes.sort((a, b) => b.big - a.big), k = small ? .7 : 1; let nv = 0, ni = 0;
    for (const t of T) { t.sd = t.fascio ? Math.round(26 * k) : t.big > .05 ? Math.round(16 * k) : t.big > .026 ? Math.round(12 * k) : t.big > .0135 ? 7 : t.big > .0075 ? 5 : 3; nv += t.pts.length * (t.sd + 1); ni += (t.pts.length - 1) * t.sd * 6; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), D = new Float32Array(nv * 3), B = new Float32Array(nv * 4), Z = new Float32Array(nv * 2), X = new Uint32Array(ni); let v = 0, x = 0;
    const tan = new THREE.Vector3(), n = new THREE.Vector3(), b = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), c = new THREE.Vector3();
    T.forEach((t, ti) => { const L = t.pts.length, S = t.sd + 1, v0 = v, f = ti * 1.7, giri = Math.max(1, Math.round(6.2832 * Math.max(t.big, .02) / .3)), u0 = (ti * .381966) % 1; n.set(.31, .2, .93);
      for (let i = 0; i < L; i++) { const p = t.pts[i], a = t.pts[Math.min(L - 1, i + 1)], o = t.pts[Math.max(0, i - 1)], r = t.r[i], l = t.len[i];
        tan.set(a[0] - o[0], a[1] - o[1], a[2] - o[2]).normalize(); n.addScaledVector(tan, -n.dot(tan)).normalize(); b.crossVectors(tan, n);
        // nodi e costolature che girano attorno alla corda: rilievo vero, non solo ombreggiato
        const nodo = r > .012 ? 1 + .1 * Math.sin(l * 6.1 + f) * Math.sin(l * 2.3 + f * 2) + .05 * Math.sin(l * 17 + f) : 1, m = clamp((r - .012) * 40, 0, 1);
        for (let j = 0; j <= t.sd; j++) { const w = j / t.sd * 6.283185, g = w + l * 5.2 + f, rr = r * nodo * (1 + m * (.13 * Math.sin(g * 3) + .07 * Math.sin(g * 5 - l * 3 + 1.3) + .035 * Math.sin(g * 8 + l * 9))), cw = Math.cos(w), sw = Math.sin(w), y = v * 3;
          P[y] = p[0] + (n.x * cw + b.x * sw) * rr; P[y + 1] = p[1] + (n.y * cw + b.y * sw) * rr; P[y + 2] = p[2] + (n.z * cw + b.z * sw) * rr; D[y] = tan.x; D[y + 1] = tan.y; D[y + 2] = tan.z;
          B[v * 4] = t.t[i]; B[v * 4 + 1] = t.ao[i]; B[v * 4 + 2] = r; B[v * 4 + 3] = l; Z[v * 2] = j / t.sd * giri + l * .55 + u0; Z[v * 2 + 1] = l * .95 + u0 * 3;
          if (i < L - 1 && j < t.sd) { X[x++] = v; X[x++] = v + 1; X[x++] = v + S; X[x++] = v + 1; X[x++] = v + S + 1; X[x++] = v + S; } v++; } }
      for (let i = 0; i < L; i++) for (let j = 0; j <= t.sd; j++) { const at = (i, j) => (v0 + clamp(i, 0, L - 1) * S + (j + t.sd) % t.sd) * 3, A = at(i, j - 1), Q = at(i, j + 1), E = at(i - 1, j), F = at(i + 1, j), y = (v0 + i * S + j) * 3, me = at(i, j), pt = t.pts[i];
        e1.set(P[Q] - P[A], P[Q + 1] - P[A + 1], P[Q + 2] - P[A + 2]); e2.set(P[F] - P[E], P[F + 1] - P[E + 1], P[F + 2] - P[E + 2]); c.crossVectors(e1, e2).normalize(); if (c.x * (P[me] - pt[0]) + c.y * (P[me + 1] - pt[1]) + c.z * (P[me + 2] - pt[2]) < 0) c.negate(); N[y] = c.x; N[y + 1] = c.y; N[y + 2] = c.z; } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aD', new THREE.BufferAttribute(D, 3)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4)); g.setAttribute('aU', new THREE.BufferAttribute(Z, 2)); g.setIndex(new THREE.BufferAttribute(X, 1));
    corteccia = new THREE.Mesh(g, bark); grossi = T.reduce((n, t) => n + (t.big > .014 ? (t.pts.length - 1) * t.sd * 6 : 0), 0); const m = corteccia; m.customDepthMaterial = barkOmbra; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; tree.add(m); }

  /* foglie di marmo: lamina ovale appuntita, piegata sulla nervatura, bordo appena ondulato */
  const lamina = M => { const C = 2, p = [], g = [], X = []; for (let i = 0; i <= M; i++) { const s = i / M, w = .235 * Math.pow(Math.sin(Math.PI * Math.pow(s, .72)), .82) * (1 - .22 * s) + (i ? 0 : .012); for (let j = 0; j <= C; j++) { const u = j / C * 2 - 1, x = u * w; p.push(x, s - .05 * s * u * u, -.3 * s * s + .16 * s + Math.abs(x) * .62 - x * x * 1.1 + .02 * Math.sin(s * 11 + u * 1.5) * Math.abs(u)); g.push(u, s); if (i < M && j < C) { const a = i * (C + 1) + j; X.push(a, a + 1, a + C + 1, a + 1, a + C + 2, a + C + 1); } } }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('aG', new THREE.Float32BufferAttribute(g, 2)); q.setIndex(X); q.computeVertexNormals(); return q; }, foglia = lamina(small ? 9 : 13);
  const CRESCI = 'float ap=smoothstep(aL.x+.04,aL.x+.3+aL.y*.35,uGrow);vec3 transformed=position*ap;transformed.z+=(1.-ap)*.6*position.y*ap;float sw=sin(uTime*(.55+aL.y*.7)+aL.y*40.)*.1;transformed.z+=sw*position.y*position.y;transformed.x+=.5*sw*position.y*cos(uTime*.4+aL.y*30.);';
  const marmo = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0, roughness: .34, envMapIntensity: .4, side: THREE.DoubleSide });
  marmo.onBeforeCompile = s => { usa(s);
    s.vertexShader = sostituisci(s.vertexShader, [['#include <common>', '#include <common>\nattribute vec3 aL;attribute vec2 aG;uniform float uGrow,uTime;varying vec3 vL,vS;varying vec2 vG,vM;varying float vX;'], ['#include <begin_vertex>', `${CRESCI}vL=aL;vS=normalMatrix*normalize((instanceMatrix[3].xyz-vec3(0.,3.2,0.))*vec3(1.,1.6,1.));vG=aG;vX=position.x;vM=position.xy*.42+fract(vec2(aL.y*7.31,aL.y*23.7));`]]);
    s.fragmentShader = sostituisci(s.fragmentShader, [['#include <common>', '#include <common>\nuniform sampler2D tMarmo;uniform float uTime,uKick;varying vec3 vL,vS;varying vec2 vG,vM;varying float vX;'],
      ['#include <map_fragment>', `vec4 ma=texture2D(tMarmo,vM);float fx=fwidth(vX)+1e-5,cw=.017*(1.-.8*vG.y)+.003,co=clamp((cw-abs(vX))/fx+.5,0.,1.)*min(1.,1.6*cw/fx);
float bo=smoothstep(.9,.96,abs(vG.x))*.75*smoothstep(.12,.03,fwidth(vG.x)),oro=clamp(max(max(co,bo),ma.a*.95),0.,1.);
diffuseColor.rgb=mix(ma.rgb*mix(vec3(1.),vec3(1.05,1.,.93),fract(vL.y*5.7))*.68,vec3(.86,.41,.066),oro);diffuseColor.rgb*=mix(vec3(.2,.15,.1),vec3(1.),smoothstep(.12,.8,vL.z));`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.33,.22,oro);'], ['#include <metalnessmap_fragment>', 'float metalnessFactor=oro;'],
      ['#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{float d=smoothstep(.25,.06,fwidth(vG.y)*9.),l=(vG.y-abs(vG.x)*.2)*9.,k=cos(l*6.2831853)*.2*d*(1.-abs(vG.x))*(1.-oro);vec3 ax=normalize(dFdx(vViewPosition)*dFdy(vG.y)-dFdy(vViewPosition)*dFdx(vG.y)+1e-6);normal=normalize(normal+cross(normal,ax)*k);normal=normalize(mix(normal,normalize(vS),.62*smoothstep(5.,16.,length(vViewPosition))));}`],
      ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{vec3 V=normalize(vViewPosition);float tr=pow(1.-abs(dot(normal,V)),2.);float on=mod(uTime*.115,1.9)-.2;totalEmissiveRadiance+=diffuseColor.rgb*(1.-oro)*.03*tr*vL.z+vec3(1.,.6,.2)*oro*(.02+.8*exp(-pow((vL.x-on)*7.,2.))+exp(-pow((vL.x-uKick*1.1)*7.,2.)));}`],
      ['#include <aomap_fragment>', 'float om=mix(.16,1.,vL.z);reflectedLight.indirectDiffuse*=om*mix(vec3(1.25,.74,.36),vec3(1.),smoothstep(.1,.8,vL.z));reflectedLight.indirectSpecular*=om;\n#if NUM_DIR_LIGHTS>0\nreflectedLight.directDiffuse+=(1.-oro)*diffuseColor.rgb*vec3(1.,.74,.45)*directionalLights[0].color*RECIPROCAL_PI*.42*max(0.,-dot(normal,directionalLights[0].direction))*vL.z;\n#endif']]); };
  const marmoOmbra = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  marmoOmbra.onBeforeCompile = s => { usa(s); s.vertexShader = sostituisci(s.vertexShader, [['#include <common>', '#include <common>\nattribute vec3 aL;uniform float uGrow,uTime;'], ['#include <begin_vertex>', CRESCI]]); };
  let chioma, vicina, lontana; const istanze = (n, dati) => { const g = foglia.clone(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(dati(i), i * 3); g.setAttribute('aL', new THREE.InstancedBufferAttribute(a, 3)); const m = new THREE.InstancedMesh(g, marmo, n); m.customDepthMaterial = marmoOmbra; m.frustumCulled = false; tree.add(m); return m; };
  { const L = shape.leaves, r = rng(4), m = istanze(L.length, i => [L[i].t, r(), L[i].ao]), M = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), v = new THREE.Vector3(); m.castShadow = m.receiveShadow = true; chioma = m; lontana = lamina(6); lontana.setAttribute('aL', m.geometry.attributes.aL); vicina = m.geometry;
    L.forEach((l, i) => { y.set(...l.d); z.set(...l.n).addScaledVector(y, -y.dot(z)).normalize(); x.crossVectors(y, z); z.applyAxisAngle(y, l.a); x.applyAxisAngle(y, l.a); const s = .128 * l.s; M.makeBasis(x, y, z).scale(v.setScalar(s)).setPosition(...l.p); m.setMatrixAt(i, M); }); }

  /* pavimento di marmo nero: riflette l'albero e svanisce nel vuoto */
  const pavimento = new Reflector(new THREE.CircleGeometry(15, 96), { textureWidth: 512, textureHeight: 512, multisample: small ? 0 : 4, clipBias: .001, shader: { name: 'Pavimento', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 q;varying vec2 p;varying vec3 e;void main(){q=textureMatrix*vec4(position,1.);p=position.xy;vec4 m=modelViewMatrix*vec4(position,1.);e=(inverse(mat3(viewMatrix))*-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform sampler2D tDiffuse,tNero;uniform float uTime,uGrow,uKick;varying vec4 q;varying vec2 p;varying vec3 e;
void main(){float r=length(p),co=clamp(normalize(e).y,0.,1.);vec4 m=texture2D(tNero,p/11.+.5);vec2 s=q.xy/q.w;s+=(m.b-.5)*vec2(.006,.012);
float on=exp(-pow((r-uKick*6.)*2.2,2.))*smoothstep(1.4,0.,uKick);s.y+=on*.02*sin(r*26.);
float l=1.3*smoothstep(2.,9.,r);vec2 d=exp2(l)*(.75+.35*r/8.)/vec2(textureSize(tDiffuse,0));vec3 c=vec3(0.);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)c+=min(textureLod(tDiffuse,s+vec2(i,j)*d,l).rgb,vec3(9.))*float((2-i*i)*(2-j*j))*.0625;
float f=.34+.6*pow(1.-co,3.),a=smoothstep(14.,5.,r);c=min(c,vec3(6.))*f*(1.-.12*m.g);
float k=smoothstep(6.8,1.2,r)*smoothstep(0.,.5,uGrow);c+=vec3(1.,.58,.17)*m.r*k*.9*on+vec3(.004)*m.g*k;gl_FragColor=vec4(c,a);}` } });
  Object.assign(pavimento.material.uniforms, { tNero: { value: tNero }, uTime: U.uTime, uGrow: U.uGrow, uKick: U.uKick }); pavimento.material.transparent = true; pavimento.material.depthWrite = false;
  { const rt = pavimento.getRenderTarget(); rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter; pavimento.rotation.x = -Math.PI / 2; pavimento.position.y = SUOLO - .35; pavimento.renderOrder = -2; scene.add(pavimento);
    const specchia = pavimento.onBeforeRender; pavimento.onBeforeRender = (...a) => { const n = chioma.count, g = chioma.geometry, px = U.uPx.value; U.uPx.value = px * Math.min(1, 1.5 * rt.width / (W * dpr)); chioma.count = Math.round(n * .5); chioma.geometry = lontana; corteccia.geometry.setDrawRange(0, grossi); specchia(...a); U.uPx.value = px; chioma.count = n; chioma.geometry = g; corteccia.geometry.setDrawRange(0, Infinity); }; } // il riflesso è sfocato: bastano rami grossi e metà delle foglie

  /* lo spazio: nero, attraversato da una via lattea, con stelle, stelle cadenti e un alone dietro l'albero */
  const solo = m => { m.layers.set(1); m.frustumCulled = false; return m; };
  // la via lattea è una fascia ondulata: stessa curva per la polvere (qui) e per le stelle (FASCIA)
  const FASCIA = u => .54 - .125 * Math.sin((u - .812) * 6.2832) + .012 * Math.sin(u * 12.5664 + .6);
  const tCielo = cuoci(1024, 512, `void main(){vec2 w=v+(vec2(pf(v,vec2(4.,3.)),pf(v+.3,vec2(4.,3.)))-.5)*.14;float a=pf(w,vec2(8.,5.)),h=pf(w+.7,vec2(5.,4.));
float d=(v.y+(pf(v+.4,vec2(12.,7.))-.5)*.05-(.54-.125*sin((v.x-.812)*6.2832)+.012*sin(v.x*12.5664+.6)))/(.052+.05*h);gl_FragColor=vec4(exp(-d*d*.55),exp(-d*d*3.2),smoothstep(.3,.75,a),smoothstep(.45,.85,h));}`, { type: THREE.HalfFloatType });
  // trama fine e ripetuta: polvere, filamenti scuri e nuclei; mescolata a due scale dà dettaglio senza una texture enorme
  const tPolvere = cuoci(512, 512, 'void main(){vec2 w=v+(vec2(pf(v,vec2(5.)),pf(v+.37,vec2(5.)))-.5)*.3;gl_FragColor=vec4(pf(w,vec2(6.)),pow(1.-abs(pf(w+.2,vec2(5.))*2.-1.),7.),pf(w+.6,vec2(18.)),1.);}');
  const cielo = solo(new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { tC: { value: tCielo }, tP: { value: tPolvere }, uTime: U.uTime }, vertexShader: UV, fragmentShader: `uniform sampler2D tC,tP;uniform float uTime;varying vec2 v;void main(){vec4 m=texture2D(tC,v);vec2 q=v*vec2(8.,4.);vec3 a=texture2D(tP,q+uTime*.0004).rgb,b=texture2D(tP,q*vec2(3.)+a.xy*.12).rgb;
float n=smoothstep(.22,.78,a.r*.62+b.r*.38),fili=max(a.g*.8,b.g*.55)*smoothstep(.35,.62,a.b*.5+b.b*.5+.08);vec3 c=vec3(.0012,.0011,.0016)+vec3(.0016,.0026,.0062)*m.a;
c+=mix(vec3(.006,.020,.060),vec3(.022,.016,.052),m.b)*m.r*(.10+1.25*n*n);c+=vec3(.150,.080,.026)*m.g*m.g*(.04+1.5*n*n*n)*(.35+.65*m.b);c+=vec3(.002,.040,.026)*m.r*m.a*smoothstep(.55,.95,n)*(1.-m.g*.5);
c*=1.-.85*clamp(fili*1.5,0.,1.)*m.g;gl_FragColor=vec4(c,1.);}` }))); cielo.renderOrder = -10; scene.add(cielo);
  const alone = solo(new THREE.Mesh(new THREE.PlaneGeometry(26, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: UV, fragmentShader: 'uniform float uTime,uGrow;varying vec2 v;void main(){vec2 p=(v-vec2(.5,.56))*vec2(1.,.92);float r=length(p)*2.;gl_FragColor=vec4((vec3(.020,.013,.007)*exp(-r*r*5.5)+vec3(.0025,.003,.005)*exp(-r*r*2.4))*smoothstep(1.,.55,r)*smoothstep(.1,1.2,uGrow)*(.94+.06*sin(uTime*.5)),1.);}' }))); alone.renderOrder = -9; scene.add(alone);
  const R = rng(21), punti = (n, f, vertexShader, fragmentShader) => { const p = [], s = []; for (let i = 0; i < n; i++) { const [a, b] = f(); p.push(...a); s.push(...b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 3)); const o = solo(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader, fragmentShader }))); scene.add(o); return o; };
  const volta = new THREE.Group(); scene.add(volta); // segue la camera: le stelle restano all'infinito
  const verso = (a, e, r = 1) => [Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], gauss = () => R() + R() + R() - 1.5;
  const stelle = punti(small ? 5000 : 17000, () => { const a = R() * 6.2832, folta = R() < .6, e = folta ? (FASCIA(.5 - a / 6.2832) - .5) * Math.PI + gauss() * .25 : Math.asin(R() * 2 - 1); return [verso(a, e, 50), [Math.pow(R(), folta ? 14 : 9), R(), R()]]; },
    'attribute vec3 aS;uniform float uTime,uPx;varying vec3 c;void main(){float t=.7+.3*sin(uTime*(.4+aS.y*2.)+aS.z*40.);c=mix(vec3(.66,.80,1.),vec3(1.,.84,.60),smoothstep(.3,.8,aS.z))*t*(.20+.34*aS.y*aS.y+2.6*aS.x);gl_PointSize=uPx*(1.3+4.8*aS.x);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec3 c;void main(){gl_FragColor=vec4(c*smoothstep(.5,0.,length(gl_PointCoord-.5)),1.);}');
  stelle.layers.set(0); stelle.renderOrder = -8; volta.add(stelle); // livello 0: si specchiano nel pavimento

  /* stelle a croce luminosa: grandezza, colore (ghiaccio, oro, smeraldo) e posizione. Le prime sono nel cielo inquadrato all'inizio */
  { const F = 1.182 + Math.PI, nodi = [[-.5, .13, .5, .1], [-.38, .03, .34, .5], [-.43, -.1, .62, .95], [-.3, .19, .3, .3], [.3, .17, .36, .6], [.42, .12, .85, .2], [.5, .02, .3, .9], [.37, -.03, .42, .55], [.52, -.12, .5, .15]].map(([a, e, g, c]) => [verso(F + a, e, 49), [g, c, R()]]);
    for (let i = 0; i < (small ? 34 : 78); i++) nodi.push([verso(R() * 6.2832, Math.asin(R() * 1.5 - .55), 49), [.1 + .8 * R() ** 3, R(), R()]]);
    let q = 0; const croci = punti(nodi.length, () => nodi[q++],
      'attribute vec3 aS;uniform float uTime,uPx,uGrow;varying vec4 c;varying float s;void main(){float t=.75+.25*sin(uTime*(.5+aS.y)+aS.y*40.);s=uPx*(20.+64.*aS.x);c=vec4(mix(mix(vec3(.62,.80,1.),vec3(1.,.80,.46),step(.42,aS.y)),vec3(.30,1.,.66),step(.86,aS.y))*t*smoothstep(.4,1.4,uGrow)*(.5+.5*aS.x),1.);gl_PointSize=s;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      `varying vec4 c;varying float s;void main(){vec2 p=(gl_PointCoord-.5)*2.,q=abs(p);float r=length(p),e=2./s,w=1.5*e;
float k=smoothstep(w*1.4,0.,q.x)*pow(max(0.,1.-q.y),3.5)+smoothstep(w*1.4,0.,q.y)*pow(max(0.,1.-q.x),3.5);vec2 o=abs(vec2(p.x+p.y,p.x-p.y))*.7071;k+=.35*(smoothstep(w,0.,o.x)*pow(max(0.,1.-o.y*2.6),3.)+smoothstep(w,0.,o.y)*pow(max(0.,1.-o.x*2.6),3.));
k+=1.6*exp(-r*r*s*s*.02)+.10*exp(-r*r*14.);
gl_FragColor=vec4(c.rgb*k*smoothstep(1.,.8,r),1.);}`); volta.add(croci); croci.renderOrder = -8; }

  /* stelle cadenti: ognuna sceglie una traiettoria nel cielo inquadrato, passa e ne prepara un'altra. Con la camera in alto si vedono riflesse */
  const CADENTI = calm ? 0 : small ? 3 : 5, cad = Array.from({ length: CADENTI }, (_, i) => ({ da: 3.4 + i * .9, dura: 1, a: new THREE.Vector4(), b: new THREE.Vector4(), pronta: false })), RC = rng(77), uRis = { value: new THREE.Vector2(1, 1) };
  if (CADENTI) { const p = [], x = []; for (let i = 0; i < CADENTI; i++) { for (const [u, v] of [[0, -1], [0, 1], [1, -1], [1, 1]]) p.push(u, v, i); x.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(x);
    const scie = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: cad.map(c => c.a) }, uB: { value: cad.map(c => c.b) }, uRis, uPx: U.uPx },
      vertexShader: `uniform vec4 uA[${CADENTI}],uB[${CADENTI}];uniform vec2 uRis;uniform float uPx;varying vec3 c;varying float k,z;void main(){int i=int(position.z+.5);vec4 A=uA[i],B=uB[i];mat4 M=projectionMatrix*modelViewMatrix;float h=A.w,t=max(0.,h-.42);
vec4 a=M*vec4(normalize(mix(A.xyz,B.xyz,t))*48.,1.),b=M*vec4(normalize(mix(A.xyz,B.xyz,h))*48.,1.);if(a.w<.1||b.w<.1||B.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
vec2 pa=a.xy/a.w*uRis*.5,pb=b.xy/b.w*uRis*.5,d=pb-pa;float l=max(length(d),.01),m=9.*uPx;d/=l;vec2 n=vec2(-d.y,d.x),q=position.x<.5?pa:pb+d*m;q+=n*position.y*m;c=vec3(position.x<.5?0.:l+m,position.y*m,l);k=B.w;z=uPx;vec4 e=position.x<.5?a:b;gl_Position=vec4(q/uRis*2.*e.w,e.zw);}`,
      fragmentShader: 'varying vec3 c;varying float k,z;void main(){float u=clamp(c.x/c.z,0.,1.),y=abs(c.y)/z,x=(c.x-c.z)/z,w=mix(.5,1.5,u);float s=pow(u,2.6)*(smoothstep(w,0.,y)*2.3+.24*exp(-y*y*.12))*step(c.x,c.z);vec3 o=mix(vec3(.25,.62,1.),vec3(1.,.86,.58),pow(u,1.6))*s+vec3(1.,.95,.86)*2.6*exp(-(x*x*.35+y*y)*.55);gl_FragColor=vec4(o*k,1.);}' })); scie.frustumCulled = false; scie.renderOrder = -7; volta.add(scie); }
  const cadono = (t, cy, cp) => cad.forEach(c => { if (t < c.da) return; if (!c.pronta) { c.pronta = true; c.dura = .9 + RC() * .8; const fianco = RC() < .5 ? -1 : 1, entra = RC() < .5, lato = entra ? -fianco : fianco, alto = cp > .34, a = Math.atan2(-Math.cos(cy), -Math.sin(cy)) + fianco * (entra ? .5 + RC() * .14 : .2 + RC() * .14), e = alto ? cp + (RC() - .35) * .3 : -cp + .1 + RC() * .19, lungo = .34 + RC() * .26; // ai lati: al centro le nasconderebbe la chioma
      c.a.set(...verso(a, e), 0); c.b.set(...verso(a + lato * lungo, e + (alto ? 1 : -1) * lungo * (.25 + RC() * .3)), 0); }
    const u = (t - c.da) / c.dura; c.a.w = u * 1.25; c.b.w = Math.min(1, u * 6) * clamp((1.05 - u) * 2.4, 0, 1); if (u > 1.05) { c.b.w = 0; c.pronta = false; c.da = t + .6 + RC() * RC() * 5; } });
  // polvere d'oro: i granelli vicini sono grandi e sfocati, come attraverso un obiettivo
  punti(calm ? 0 : small ? 110 : 260, () => { const a = R() * 6.2832, r = .8 + Math.sqrt(R()) * 8; return [[Math.cos(a) * r, R() * 8.6, Math.sin(a) * r], [R(), R(), R()]]; },
    'attribute vec3 aS;uniform float uTime,uGrow,uPx;varying vec4 c;void main(){vec3 p=position;p.y=mod(p.y+uTime*(.035+aS.x*.07),8.6)-3.05;p.x+=sin(uTime*.23+aS.y*40.)*.3;p.z+=cos(uTime*.19+aS.z*70.)*.3;vec4 m=modelViewMatrix*vec4(p,1.);float d=-m.z,s=smoothstep(8.,3.5,d)*9.;float b=smoothstep(-3.05,-2.4,p.y)*smoothstep(5.4,4.,p.y)*(.35+.65*pow(.5+.5*sin(uTime*(.6+aS.y)+aS.z*90.),2.))*smoothstep(.1,1.,uGrow);float z=1.6+aS.x*aS.x*2.4;c=vec4(vec3(1.,.62,.2)*b*(1.3*z*z/((z+s)*(z+s))),s);gl_PointSize=uPx*(z+s)*10./d;gl_Position=projectionMatrix*m;}',
    'varying vec4 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c.rgb*mix(smoothstep(.5,.05,d),smoothstep(.5,.3,d),smoothstep(1.,5.,c.a)),1.);}');

  /* petali di marmo che cadono piano */
  const FALL = calm ? 0 : small ? 14 : 34, fd = [...Array(FALL)].map(() => ({ r: .9 + R() * 3.4, a: R() * 6.28, y: 1.2 + R() * 2, sp: .028 + R() * .03, ph: R(), s: .14 + R() * .1 })), dummy = new THREE.Object3D(), fall = istanze(Math.max(1, FALL), () => [0, R(), .9]); fall.visible = FALL > 0;

  /* progetti: smeraldi taglio a goccia, montati in oro e appesi a una catenina */
  const VERDE = new THREE.Color(.03, 1, .36), gemmaG = (() => { const p = []; [[.074, .188], [.127, .108], [.145, .034], [.136, -.022], [.082, -.155]].forEach(([r, y], i) => { for (let j = 0; j < 8; j++) { const a = (j + i % 2 * .5) / 8 * 6.283185; p.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); } }); p.push(new THREE.Vector3(0, -.255, 0)); return new ConvexGeometry(p); })();
  const facce = (() => { const P = gemmaG.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = []; for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1).sub(a); c.fromBufferAttribute(P, i + 2).sub(a); b.cross(c).normalize(); const d = b.dot(a); if (!o.some(q => q.x * b.x + q.y * b.y + q.z * b.z > .9999)) o.push(new THREE.Vector4(b.x, b.y, b.z, d)); } return o; })();
  const oroG = new THREE.MeshStandardMaterial({ color: '#ffc765', metalness: 1, roughness: .16, envMapIntensity: 1.5, emissive: '#7a4a10', emissiveIntensity: .25 }), fuso = (() => { const g = []; const add = (q, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)); q.applyMatrix4(m); g.push(q); };
    add(new THREE.TorusGeometry(.15, .011, 8, 48), 0, .03, 0, Math.PI / 2); add(new THREE.TorusGeometry(.075, .009, 8, 32), 0, .188, 0, Math.PI / 2); add(new THREE.SphereGeometry(.022, 12, 8), 0, .222, 0); add(new THREE.SphereGeometry(.014, 10, 8), 0, -.258, 0);
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832; add(new THREE.CylinderGeometry(.006, .008, .185, 6), Math.cos(a) * .115, .112, Math.sin(a) * .115, 0, -a, .45); add(new THREE.SphereGeometry(.015, 8, 6), Math.cos(a) * .152, .03, Math.sin(a) * .152); }
    for (let i = 0; i < 8; i++) add(new THREE.TorusGeometry(.017, .0045, 5, 12), 0, .256 + i * .027, 0, 0, i % 2 ? Math.PI / 2 : 0, 0);
    const P = [], N = [], X = []; for (const q of g) { const k = P.length / 3; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (const i of q.index.array) X.push(i + k); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setIndex(X); return o; })();
  const segnoG = new THREE.PlaneGeometry(2.2, 2.2); let gems = [];
  function setProjects(list) {
    for (const g of gems) { tree.remove(g.o); for (const m of g.mats) m.dispose(); }
    gems = list.slice(0, shape.order.length).map((p, i) => { const s = shape.order[i], o = new THREE.Group(), cor = new THREE.Group(), u = { uTime: U.uTime, uK: { value: 0 }, uF: { value: i * .37 } };
      const m = new THREE.MeshStandardMaterial({ color: '#010503', roughness: .02, metalness: 0, flatShading: true, envMapIntensity: 1.6 }); m.onBeforeCompile = k => { Object.assign(k.uniforms, u, { uL: { value: facce } }); k.vertexShader = sostituisci(k.vertexShader, [['#include <common>', '#include <common>\nvarying vec3 vO,vC;varying mat3 vW;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vC=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;vW=mat3(modelMatrix);']]); k.fragmentShader = sostituisci(k.fragmentShader, [['#include <common>', `#include <common>\nuniform float uTime,uK;uniform vec4 uL[${facce.length}];varying vec3 vO,vC;varying mat3 vW;`], ['#include <envmap_physical_pars_fragment>', `#include <envmap_physical_pars_fragment>
vec3 stanza(vec3 d){d=normalize(d);vec3 e=vec3(.05);
#ifdef USE_ENVMAP
e=min(textureCubeUV(envMap,envMapRotation*d,.05).rgb,vec3(9.));
#endif
return e+vec3(.5,.3,.1)*smoothstep(.35,-.9,d.y);}`], ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{vec3 D=normalize(vO-vC),n=normalize(cross(dFdx(vO),dFdy(vO)));if(dot(n,D)>0.)n=-n;vec3 R=refract(D,n,.637),p=vO,c=vec3(0.),T=vec3(1.);
for(int b=0;b<5;b++){float t=9.;vec3 m=n;for(int i=0;i<${facce.length};i++){float q=dot(uL[i].xyz,R);if(q>1e-4){float h=max((uL[i].w-dot(uL[i].xyz,p))/q,0.);if(h<t){t=h;m=uL[i].xyz;}}}
if(t>8.)break;p+=R*t;T*=exp(-t*vec3(9.,.7,4.2));vec3 o=refract(R,-m,1.57);float F=1.;if(dot(o,o)>.01){F=.05+.95*pow(1.-clamp(dot(o,m),0.,1.),5.);c+=T*(1.-F)*stanza(vW*o);}T*=F;if(T.g<.02)break;R=reflect(R,m);}
totalEmissiveRadiance+=min(c,vec3(5.))*(.8+.3*uK)+vec3(.002,.075,.026)*(1.+.6*uK)*(.5+.5*dot(n,-D));}`]]); };
      const segno = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: UV, fragmentShader: 'uniform float uTime,uK,uF;varying vec2 v;void main(){vec2 p=(v-.5)*2.2;float r=length(p),t=fract(uTime*.22+uF),e=fwidth(r);float an=smoothstep(e*1.6,0.,abs(r-.43-.05*uK))*(.5+.5*uK),eco=smoothstep(e*2.,0.,abs(r-.43-t*.5))*(1.-t)*(1.-t)*.55;gl_FragColor=vec4(vec3(1.,.66,.24)*(an+eco)*.8+vec3(.01,.5,.17)*exp(-r*r*7.)*.2*smoothstep(.08,.34,r)*(1.+.4*uK),1.);}' });
      const pietra = new THREE.Mesh(gemmaG, m), mont = new THREE.Mesh(fuso, oroG), mir = solo(new THREE.Mesh(segnoG, segno)); mir.renderOrder = 5; cor.add(pietra, mont); o.add(cor, mir);
      o.position.set(...shape.tips[s]); o.position.y -= .6; o.scale.setScalar(.001); tree.add(o); return { o, cor, mir, u, mats: [m, segno], m, s, id: p.id, k: 0, born: 0 }; });
    hover = -1; light(-1); shownAt = -1;
  }

  /* percorso acceso: dalla radice alla gemma scelta */
  const pathMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'attribute float aT;varying float vT;varying float vF;void main(){vT=aT;vec4 m=modelViewMatrix*vec4(position,1.);vF=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float uPulse;varying float vT;varying float vF;void main(){float p=exp(-pow((vT-uPulse)*11.,2.)),a=.2*pow(1.-vF,3.)*step(vT,uPulse)+.7*p;gl_FragColor=vec4(mix(vec3(1.,.5,.12),vec3(2.6,1.7,.7),p*vF),a);}' });
  const pathMesh = new THREE.Mesh(new THREE.BufferGeometry(), pathMat); pathMesh.visible = false; pathMesh.frustumCulled = false; pathMesh.renderOrder = 2; tree.add(pathMesh);
  function light(slot) { pathMesh.visible = slot >= 0; if (slot < 0) return; const { pts, r, t } = shape.path(slot), S = 11, P = [], N = [], T = [], X = [], tan = new THREE.Vector3(), n = new THREE.Vector3(.31, .2, .93), b = new THREE.Vector3(), a = new THREE.Vector3();
    pts.forEach((p, i) => { const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)]; tan.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); n.addScaledVector(tan, -n.dot(tan)).normalize(); b.crossVectors(tan, n); const R = r[i] * 1.22 + .005;
      for (let j = 0; j < S; j++) { const w = j / (S - 1) * 6.283185; a.copy(n).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); P.push(p[0] + a.x * R, p[1] + a.y * R, p[2] + a.z * R); N.push(a.x, a.y, a.z); T.push(t[i]); if (i < pts.length - 1 && j < S - 1) { const v = i * S + j; X.push(v, v + 1, v + S, v + 1, v + S + 1, v + S); } } });
    pathMesh.geometry.dispose(); const g = pathMesh.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(X); }

  /* bagliore leggero, poi vignettatura e grana contro le bande */
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 2 : 4 })), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .17, .45, 1.15);
  const lente = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uS: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D tDiffuse;uniform float uS;varying vec2 v;void main(){vec2 d=v-.5;float r=dot(d,d);vec2 o=d*r*.002;vec3 c=vec3(texture2D(tDiffuse,v-o).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v+o).b);c*=1.-.6*r;c+=(fract(sin(dot(gl_FragCoord.xy+uS,vec2(12.9898,78.233)))*43758.5453)-.5)/160.;gl_FragColor=vec4(c,1.);}' });
  // Un solo pixel non valido, allargato dal bagliore, annerirebbe lo schermo: qui viene azzerato.
  const pulito = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 v;void main(){vec3 c=texture2D(tDiffuse,v).rgb;if(!(c.r>-1e4&&c.r<1e4&&c.g>-1e4&&c.g<1e4&&c.b>-1e4&&c.b<1e4))c=vec3(0.);gl_FragColor=vec4(clamp(c,0.,40.),1.);}' });
  for (const p of [new RenderPass(scene, camera), pulito, bloom, new OutputPass(), lente]) composer.addPass(p);

  /* camera */
  let W = 1, H = 1, yaw = .35, pitch = .1, vy = 0, vp = 0, dist = 18.8, dTo = 18.8, home = 18.8, auto = 1, hover = -1, open = -1, saved = null, shownAt = -1, shift = [0, 0], shiftTo = [0, 0], focus = 0, focusTo = 0, alive = true, needs = true;
  const center = new THREE.Vector3(0, 1.5, 0), look = new THREE.Vector3(), gp = new THREE.Vector3(), pr = new THREE.Vector3();
  const resize = () => { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); composer.setPixelRatio(dpr); composer.setSize(W, H); uRis.value.set(W * dpr, H * dpr); U.uPx.value = dpr * clamp(H / 800, .7, 1.6); camera.aspect = W / H; const was = home; home = clamp(W / H < 1.12 ? 18.8 * 1.12 / (W / H) : 18.8, 18.8, 32); dTo *= home / was; dist *= home / was; { const k = Math.max(Math.min(1, dpr) * (small ? .5 : .62), 512 / Math.min(W, H)); pavimento.getRenderTarget().setSize(Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k))); } needs = true; };
  const world = (g, v) => v.copy(g.o.position).add(tree.position);
  const project = g => { world(g, pr).project(camera); return [(pr.x + 1) / 2 * W, (1 - pr.y) / 2 * H, pr.z]; };
  const near = (x, y, max) => { let b = -1, bd = 1e9; gems.forEach((g, i) => { const s = project(g), d = Math.hypot(s[0] - x, s[1] - y); if (d < max && d + s[2] * 400 < bd) { bd = d + s[2] * 400; b = i; } }); return b; };
  const setHover = i => { if (i === hover) return; hover = i; light(i < 0 ? (open >= 0 ? gems[open].s : -1) : gems[i].s); U.uPulse.value = calm ? 2 : 0; needs = true; onHover?.(i < 0 ? null : gems[i].id); };

  let mx = 0, my = 0, px = 0, py = 0, intro = calm ? 0 : 1; // la vista segue appena il mouse
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; } });
  const ptr = new Map(); let moved = 0, pinch = 0;
  const pos = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, pos(e)); moved = ptr.size > 1 ? 99 : 0; pinch = 0; vy = vp = 0; skip(); });
  canvas.addEventListener('pointermove', e => { const p = pos(e), o = ptr.get(e.pointerId);
    if (!o) { if (e.pointerType === 'mouse' && open < 0) { setHover(U.uGrow.value > 1.1 ? near(...p, 34) : -1); canvas.style.cursor = hover < 0 ? 'grab' : 'pointer'; } return; }
    const dx = p[0] - o[0], dy = p[1] - o[1]; moved += Math.abs(dx) + Math.abs(dy); ptr.set(e.pointerId, p);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) dTo = clamp(dTo * pinch / d, 2.3, home * 1.3); pinch = d; }
    else if (moved > 6) { vy = -dx * .0055; vp = dy * .0038; yaw += vy; pitch += vp; auto = 0; onIdle?.(); } needs = true; });
  const up = e => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); pinch = 0; if (!p || e.type === 'pointercancel' || moved > 6) return; vy = vp = 0;
    const i = near(...p, e.pointerType === 'mouse' ? 34 : 46);
    if (!calm) U.uKick.value = 0; if (i < 0) { setHover(-1); if (open >= 0) onPick?.(null); return; }
    if (e.pointerType !== 'mouse' && hover !== i && open < 0) return setHover(i);
    onPick?.(gems[i].id); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { if (!ptr.size && open < 0) setHover(-1); });
  canvas.addEventListener('wheel', e => { e.preventDefault(); skip(); if (open >= 0) return; dTo = clamp(dTo * Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * .0013), 2.3, home * 1.3); onIdle?.(); needs = true; }, { passive: false });

  let t0 = null, skipped = calm;
  function skip() { if (t0 != null && U.uGrow.value < 1.6) skipped = true; }
  const short = a => Math.atan2(Math.sin(a), Math.cos(a));
  function openProject(id, sh = [0, 0]) { const i = gems.findIndex(g => g.id === id); if (i < 0) return; if (open < 0) saved = { yaw, pitch, d: dTo }; open = i; hover = -1; vy = vp = 0; auto = 0; light(gems[i].s); U.uPulse.value = calm ? 2 : 0; if (!calm) { U.uKick.value = 0; } focusTo = 1; shiftTo = sh; skipped = true; const p = gems[i].o.position; yawTo = yaw + short(Math.atan2(p.x, p.z) + .25 - yaw); pitchTo = .08; dTo = W < 760 ? 6.4 : 5; needs = true; }
  function close() { if (open < 0) return; open = -1; light(-1); focusTo = 0; shiftTo = [0, 0]; yawTo = yaw + short(saved.yaw - yaw); pitchTo = saved.pitch; dTo = saved.d; back = 1; needs = true; }
  let mira = null, ombre = 0, fissa = false, yawTo = 0, pitchTo = 0, back = 0, last = 0, slow = 0, lastPos = new THREE.Vector3();

  function frame(now, force) {
    if (t0 == null) t0 = now; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; const t = (now - t0) / 1000; U.uTime.value = calm ? 0 : t;
    if (U.uGrow.value < 2) U.uGrow.value = skipped ? Math.min(2, U.uGrow.value + dt * 2.6) : t < 3.2 ? 1.05 * ease(clamp(t / 3.4, 0, 1)) + .0 : Math.min(2, U.uGrow.value + dt * .75);
    if (U.uPulse.value < 1.4) U.uPulse.value += dt * 1.15;
    U.uKick.value += dt; if (!calm) { intro = skipped ? intro * Math.exp(-dt * 3) : 1 - ease(clamp(t / 4.6, 0, 1)); px += (mx - px) * (1 - Math.exp(-dt * 3)); py += (my - py) * (1 - Math.exp(-dt * 3)); }
    const K = calm ? 1 : 1 - Math.exp(-dt * 4.2);
    if (open >= 0 || back) { yaw += (yawTo - yaw) * K; pitch += (pitchTo - pitch) * K; if (back && Math.abs(yawTo - yaw) < .01) { back = 0; auto = 1; } }
    else if (!ptr.size) { vy *= Math.exp(-dt * 3.2); vp *= Math.exp(-dt * 4); yaw += vy; pitch += vp; if (!calm) { auto = Math.min(1, auto + dt * .12); yaw += dt * .055 * auto * (hover < 0 ? 1 : 0); } }
    pitch = clamp(pitch, -.12, .85); dist += (dTo - dist) * K; focus += (focusTo - focus) * K; shift = shift.map((s, i) => s + (shiftTo[i] - s) * K);
    if (open >= 0) lastPos.copy(world(gems[open], gp)); const z = clamp((home - dist) / (home - 3.2), 0, 1); look.copy(center); look.y += z * .25; look.lerp(lastPos, focus); if (mira) look.set(...mira);
    const cy = yaw - 1.2 * intro - px * .22 * (1 - focus), cp = pitch + .3 * intro + py * .12 * (1 - focus), cd = dist * (1 - .28 * intro); camera.position.set(look.x + Math.sin(cy) * Math.cos(cp) * cd, look.y + Math.sin(cp) * cd, look.z + Math.cos(cy) * Math.cos(cp) * cd); camera.lookAt(look);
    camera.setViewOffset(W, H, shift[0], shift[1], W, H); camera.updateMatrixWorld(); chioma.geometry = dist > 9.5 ? lontana : vicina;
    gems.forEach((g, i) => { const on = i === hover || i === open, tgt = U.uGrow.value > 1.15 + i * .5 / gems.length ? 1 : 0; g.born += (tgt - g.born) * (calm ? 1 : 1 - Math.exp(-dt * 5)); g.k += ((on ? 1 : 0) - g.k) * (calm ? 1 : 1 - Math.exp(-dt * 8)); g.o.scale.setScalar(Math.max(.001, g.born * (1 + g.k * .22) * (gems.length > 20 ? .95 : 1.3))); g.u.uK.value = g.k; g.cor.rotation.set(calm ? 0 : .05 * Math.sin(t * .9 + i), i + (calm ? 0 : t * .45), calm ? 0 : .05 * Math.cos(t * .7 + i * 2)); g.mir.quaternion.copy(camera.quaternion); });
    for (let i = 0; i < FALL; i++) { const f = fd[i], c = (t * f.sp + f.ph) % 1, a = f.a + c * 2.2; dummy.position.set(Math.cos(a) * (f.r + c * .5), f.y - c * (f.y - SUOLO), Math.sin(a) * (f.r + c * .5)); dummy.rotation.set(1.2 + .8 * Math.sin(t * .8 + i), i * 2 + t * .5, .7 * Math.sin(t * 1.1 + i * 3)); dummy.scale.setScalar(f.s * Math.min(1, c * 12, (1 - c) * 10) * clamp(U.uGrow.value - .9, 0, 1)); dummy.updateMatrix(); fall.setMatrixAt(i, dummy.matrix); } if (FALL) fall.instanceMatrix.needsUpdate = true;
    cielo.position.copy(camera.position); volta.position.copy(camera.position); cadono(t, cy, cp); alone.quaternion.copy(camera.quaternion); alone.position.set(-Math.sin(cy) * 5, .3, -Math.cos(cy) * 5);
    if (U.uGrow.value < 2 ? ++ombre % 3 === 0 : !fissa) { renderer.shadowMap.needsUpdate = true; fissa = U.uGrow.value >= 2; if (fissa) corteccia.material = barkFisso; } // l'ombra si aggiorna solo mentre l'albero cresce
    lente.uniforms.uS.value = calm ? 0 : t % 1 * 60; composer.render(dt);
    if (!force && t > 6 && !calm) { slow = slow * .95 + dt * .05; if (slow > .03 && dpr > .8) { dpr = Math.max(.8, dpr * .8); slow = .016; resize(); } else if (slow > .03 && bloom.enabled) { bloom.enabled = false; slow = .016; } }
    const moving = Math.abs(dTo - dist) + Math.abs(focusTo - focus) * 9 + Math.abs(vy) * 50 + Math.abs(shiftTo[0] - shift[0]) + back; needs = moving > .01 || U.uGrow.value < 2 || gems.some(g => g.born < .99);
    api.onFrame?.();
  }
  let raf = 0; const loop = n => { raf = requestAnimationFrame(loop); if (!document.hidden && alive && (!calm || needs)) frame(n); };
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  corteccia.material = barkFisso; renderer.setRenderTarget(composer.renderTarget1); renderer.compile(scene, camera); renderer.setRenderTarget(null); corteccia.material = bark; // pronto prima che serva
  const api = { setProjects, openProject, close, frame, resize, skip, get info() { return renderer.info.render; }, start: () => { if (!raf) raf = requestAnimationFrame(loop); }, stop: () => { cancelAnimationFrame(raf); raf = 0; }, highlight: id => setHover(gems.findIndex(g => g.id === id)), at: id => { const g = gems.find(g => g.id === id); return g && project(g); }, setShift: s => { shiftTo = s; needs = true; }, max: shape.order.length, dove: id => world(gems.find(g => g.id === id), new THREE.Vector3()).toArray(), view: (y, p, d, m = null) => { yaw = y; pitch = p; dist = dTo = d; mira = m; } , get hasOpen() { return open >= 0; } };
  return api;
}
