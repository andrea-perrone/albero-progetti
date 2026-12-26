// Lo spazio attorno all'albero: nebulosa, stelle, salto a velocità luce, pianeta, buco nero, comete, orbite, asteroidi.
import * as THREE from 'three';
import { rng } from './shape.js';

export const CIANO = new THREE.Color('#19dcff'), MAGENTA = new THREE.Color('#ff2fa8');
const RUMORE = `
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64)*p*2.03+7.1;a*=.5;}return s;}`;
const TINTE = 'const vec3 CI=vec3(.03,.62,1.),MA=vec3(1.,.06,.42),AM=vec3(1.,.5,.08);';

export function createSpace({ renderer, scene, tree, U, small, calm }) {
  const R = rng(77), v3 = () => { const z = R() * 2 - 1, a = R() * 6.2832, s = Math.sqrt(1 - z * z); return [Math.cos(a) * s, z, Math.sin(a) * s]; };
  const glow = (geo, vertexShader, fragmentShader, parent = scene, o = {}) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: U, vertexShader, fragmentShader: TINTE + fragmentShader, ...o })); m.frustumCulled = false; parent.add(m); return m; };
  const punti = (attr, vertexShader, fragmentShader, parent = scene) => { const g = new THREE.BufferGeometry(); for (const [k, [a, n]] of Object.entries(attr)) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: TINTE + vertexShader, fragmentShader })); m.frustumCulled = false; parent.add(m); return m; };
  const UV = 'varying vec2 v;varying vec3 P;void main(){v=uv;P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

  /* nebulosa: calcolata una volta, poi fatta fluire nello shader del cielo */
  const w = small ? 1024 : 2048, rt = new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType }); rt.texture.wrapS = THREE.RepeatWrapping;
  { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;${RUMORE}${TINTE}
void main(){float a=v.x*6.2831853,b=(v.y-.5)*3.1415926;vec3 d=vec3(cos(a)*cos(b),sin(b),sin(a)*cos(b)),p=d*2.2+20.;
vec3 q=p+1.7*vec3(fbm(p+3.),fbm(p+9.),fbm(p+17.));float f=fbm(q*1.3),g=fbm(q*2.1+11.),l=fbm(q*3.4+31.);
float t=dot(d,normalize(vec3(.35,.9,.25))),via=exp(-t*t*4.5);
vec3 c=vec3(.0025,.004,.014)+vec3(.01,.016,.06)*via;
c+=CI*vec3(.5,.55,.6)*.34*pow(smoothstep(.42,.85,f),1.6)*(.25+via);
c+=mix(MA,vec3(.45,.08,1.),smoothstep(.35,.65,l))*.42*pow(smoothstep(.46,.84,g),1.7)*(.2+via);
c+=vec3(1.,.75,.6)*.3*pow(smoothstep(.5,.8,f*.5+g*.5),3.)*via;
c*=mix(1.,.16,smoothstep(.5,.72,l)*via);gl_FragColor=vec4(c,1.);}` }))); renderer.setRenderTarget(rt); renderer.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.setRenderTarget(null); }
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: Object.assign({ tN: { value: rt.texture } }, U), vertexShader: UV, fragmentShader: `uniform sampler2D tN;uniform float uTime,uWarp;varying vec2 v;
void main(){float k=6.2831853;vec2 d=vec2(.010*sin(v.y*14.+uTime*.11),.012*sin(v.x*k*2.+uTime*.09)*sin(v.y*3.14));vec3 a=texture2D(tN,v+d).rgb,b=texture2D(tN,v-d*1.6+vec2(uTime*.0006,0.)).rgb;
vec3 c=mix(a,b,.5+.5*sin(uTime*.13+v.x*k));gl_FragColor=vec4(c*(1.05+.3*sin(uTime*.23+v.x*k*2.)+.9*uWarp),1.);}` }));
  cielo.renderOrder = -10; cielo.frustumCulled = false; scene.add(cielo);

  /* stelle, a profondità diverse: ruotando si sente la distanza */
  { const p = [], s = []; for (let i = 0; i < (small ? 2600 : 6500); i++) { const d = v3(), r = 20 + R() * 32; p.push(d[0] * r, d[1] * r, d[2] * r); s.push(Math.pow(R(), 9), R(), R()); }
    punti({ position: [p, 3], aS: [s, 3] }, 'attribute vec3 aS;uniform float uTime,uPx;varying vec3 c;varying float g;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float t=.62+.38*sin(uTime*(.6+aS.y*3.)+aS.z*40.);g=aS.x;c=mix(mix(vec3(.55,.8,1.),vec3(1.,.93,.86),aS.z),MA,step(.93,aS.y)*.7)*t*(.45+3.2*aS.x);gl_PointSize=uPx*(1.5+9.*aS.x);gl_Position=projectionMatrix*m;}',
      'varying vec3 c;varying float g;void main(){vec2 p=abs(gl_PointCoord-.5);float d=length(p),a=smoothstep(.5,.0,d);a=mix(a,a*a*a+.5*smoothstep(.5,0.,p.x+p.y*14.)+.5*smoothstep(.5,0.,p.y+p.x*14.),smoothstep(.1,.4,g));gl_FragColor=vec4(c*a,1.);}'); }

  /* salto a velocità luce: scie nello spazio della camera */
  if (!calm) { const A = [], E = [], X = [], n = small ? 260 : 620; for (let i = 0; i < n; i++) { const a = R() * 6.2832, r = 3.6 + Math.pow(R(), .7) * 20, z = R() * 60, q = R(); for (const e of [[0, -1], [0, 1], [1, -1], [1, 1]]) { A.push(a, r, z, q); E.push(...e); } const k = i * 4; X.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2)); g.setIndex(X);
    glow(g, TINTE + 'attribute vec4 aA;attribute vec2 aE;uniform float uTravel,uWarp;varying vec3 c;varying float k;void main(){float z=mod(aA.z+uTravel*(.6+.8*aA.w),60.),h=z-60.;float l=.12+9.*uWarp;vec2 d=vec2(cos(aA.x),sin(aA.x));vec3 p=vec3(d*aA.y+vec2(-d.y,d.x)*aE.y*(.008+.012*uWarp),h-aE.x*l);k=1.-aE.x;c=mix(mix(CI,vec3(.8,.9,1.),aA.w),MA,step(.74,aA.w))*smoothstep(0.,14.,z)*smoothstep(60.,54.,z)*(.35+2.6*uWarp);gl_Position=projectionMatrix*vec4(p,1.);}', 'varying vec3 c;varying float k;void main(){gl_FragColor=vec4(c*k,1.);}'); }

  /* pianeta con anelli */
  const LUCE = 'const vec3 L=vec3(.62,.42,.66);', pianeta = new THREE.Group(); pianeta.position.set(-17, 5, -20); pianeta.rotation.set(.42, 0, -.36); scene.add(pianeta);
  const globo = new THREE.Mesh(new THREE.SphereGeometry(3.5, 64, 48), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 p,n,w,e;void main(){p=position;n=normalize(normalMatrix*normal);w=normalize(mat3(modelMatrix)*normal);vec4 m=modelViewMatrix*vec4(position,1.);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: `uniform float uTime;varying vec3 p,n,w,e;${RUMORE}${TINTE}${LUCE}
void main(){vec3 q=p*.55+9.;float a=fbm(q*vec3(1.,3.2,1.)+vec3(uTime*.02,0.,0.)),b=fbm(vec3(q.x,p.y*2.4+a*2.6,q.z)+uTime*.015);vec3 c=mix(vec3(.015,.03,.12),vec3(.16,.04,.36),smoothstep(.3,.6,b));c=mix(c,CI*.7,smoothstep(.55,.72,b));c=mix(c,MA*.8,smoothstep(.6,.8,a)*.8);
float d=smoothstep(-.18,.9,dot(normalize(w),normalize(L))),f=pow(1.-clamp(dot(normalize(n),normalize(e)),0.,1.),3.);gl_FragColor=vec4(c*(.05+1.25*d)+CI*f*(.2+1.7*d),1.);}` })); pianeta.add(globo);
  { const g = new THREE.RingGeometry(4.5, 7.6, 160, 1); const m = glow(g, UV, `uniform float uTime;varying vec3 P;${RUMORE}void main(){float r=length(P.xy),k=(r-4.5)/3.1,a=atan(P.y,P.x);float f=.25+.75*n3(vec3(r*9.,3.,1.)),g=n3(vec3(r*30.,cos(a-uTime*.05)*6.,sin(a-uTime*.05)*6.));f*=.6+.6*g;f*=smoothstep(0.,.05,k)*smoothstep(1.,.85,k)*(1.-.9*smoothstep(.03,.0,abs(k-.56)));gl_FragColor=vec4(mix(MA*.7,CI,k)*f*.55,1.);}`, pianeta); m.rotation.x = Math.PI / 2; }

  /* buco nero con disco di accrescimento */
  const buco = new THREE.Group(); buco.position.set(17, 3.4, 19); scene.add(buco); const disco = new THREE.Group(); disco.rotation.set(1.36, .16, 0); buco.add(disco);
  buco.add(new THREE.Mesh(new THREE.SphereGeometry(1.35, 48, 32), new THREE.MeshBasicMaterial({ color: 0, fog: false })));
  glow(new THREE.RingGeometry(1.5, 5, 160, 1), UV, `uniform float uTime;varying vec3 P;${RUMORE}void main(){float r=length(P.xy),k=clamp((r-1.5)/3.5,0.,1.),a=atan(P.y,P.x)+7./r-uTime*1.1/pow(r,.8);float f=fbm(vec3(cos(a)*2.4,sin(a)*2.4,r*2.2));f=pow(smoothstep(.2,.8,f),1.4)*pow(max(0.,1.-k),1.7)*smoothstep(0.,.04,k);gl_FragColor=vec4(mix(vec3(1.,.8,.55),mix(AM,MA,smoothstep(.2,.8,k)),smoothstep(0.,.3,k))*f*4.5,1.);}`, disco);
  const lente = glow(new THREE.RingGeometry(1.33, 2.3, 96, 1), UV, 'uniform float uTime;varying vec3 P;void main(){float k=max(0.,(length(P.xy)-1.33)/.97);gl_FragColor=vec4((vec3(1.,.82,.6)*exp(-k*26.)*3.+AM*exp(-k*5.)*.7)*(.85+.15*sin(uTime*2.+atan(P.y,P.x)*3.)),1.);}', buco);

  /* comete */
  if (!calm) { const A = [], B = [], K = []; for (let i = 0; i < (small ? 4 : 8); i++) { const d = v3(), e = v3(), a = d.map((x, j) => x * 24 + (j === 1 ? 7 : 0)), b = a.map((x, j) => x + e[j] * 26), s = R(); for (let k = 0; k < 90; k++) { A.push(...a); B.push(...b); K.push(k / 90, s); } }
    punti({ position: [A, 3], aB: [B, 3], aK: [K, 2] }, 'attribute vec3 aB;attribute vec2 aK;uniform float uTime,uPx;varying vec3 c;void main(){float T=6.+aK.y*9.,s=fract(uTime/T+aK.y*7.)*T/1.9-aK.x*.2,o=step(0.,s)*step(s,1.);vec4 m=modelViewMatrix*vec4(mix(position,aB,s),1.);float f=pow(1.-aK.x,2.);c=mix(CI,vec3(1.),f*f)*f*o*sin(s*3.1416)*1.6;gl_PointSize=uPx*(1.+5.*f);gl_Position=projectionMatrix*m;}', 'varying vec3 c;void main(){gl_FragColor=vec4(c*smoothstep(.5,0.,length(gl_PointCoord-.5)),1.);}'); }

  /* piattaforma olografica sotto le radici */
  { const m = glow(new THREE.CircleGeometry(7, 96), UV, `uniform float uTime,uGrow,uKick;varying vec3 P;
float hx(vec2 p){p*=2.6;vec2 s=vec2(1.,1.732),a=mod(p,s)-s*.5,b=mod(p-s*.5,s)-s*.5,g=dot(a,a)<dot(b,b)?a:b;g=abs(g);return max(dot(g,normalize(s)),g.x);}
void main(){float r=length(P.xy),a=atan(P.y,P.x),e=fwidth(r)*1.4;float h=smoothstep(.455,.495,hx(P.xy));float o=0.;for(float i=1.;i<4.;i++){float R=1.7*i;o+=smoothstep(e+.012,0.,abs(r-R))*(.35+.65*step(.32,fract(a*(2.+i)/6.2831853+uTime*.05*(mod(i,2.)*2.-1.))));}
float w=exp(-pow((r-mod(uTime*1.5,9.))*1.7,2.)),k=exp(-pow((r-uKick*7.)*1.5,2.))*smoothstep(1.3,.0,uKick),s=pow(fract(a/6.2831853-uTime*.09),7.);
vec3 c=CI*(h*(.05+.55*w+1.8*k+.2*s)+o*.75+.05*s)+mix(CI,MA,.75)*(.32*exp(-r*r*.45)+.12*w+.5*k);gl_FragColor=vec4(c*smoothstep(7.,2.6,r)*smoothstep(.0,.35,uGrow+.12),1.);}`, tree); m.rotation.x = -Math.PI / 2; m.position.y = -2.95; m.renderOrder = -1; }

  /* orbite con satelliti */
  const orbite = [[4.15, .2, .1, .5], [4.75, -.3, -.12, -.34], [5.4, .1, .34, .24]].map(([r, x, z, vel], i) => { const g = new THREE.Group(), s = new THREE.Group(); g.rotation.set(x, 0, z); g.position.y = .5; tree.add(g); g.add(s);
    const m = glow(new THREE.TorusGeometry(r, .011, 5, 260), UV, `uniform float uTime,uGrow;varying vec2 v;void main(){float f=fract(${vel > 0 ? 'v.x' : '1.-v.x'});gl_FragColor=vec4(${i === 1 ? 'MA' : 'CI'}*(.12+3.*pow(f,9.))*smoothstep(1.,1.8,uGrow),1.);}`, s); m.rotation.x = Math.PI / 2;
    const sat = new THREE.Mesh(new THREE.OctahedronGeometry(.075), new THREE.MeshBasicMaterial({ color: (i === 1 ? MAGENTA : CIANO).clone().multiplyScalar(3), fog: false })); sat.position.x = r; s.add(sat); return { s, sat, vel }; });

  /* particelle che salgono a spirale lungo il tronco */
  { const p = [], s = []; for (let i = 0; i < (small ? 500 : 1500); i++) { p.push(R() * 6.2832, R() * 7, Math.pow(R(), 1.5)); s.push(R(), R()); }
    punti({ position: [p, 3], aS: [s, 2] }, 'attribute vec2 aS;uniform float uTime,uGrow,uPx,uWarp;varying vec3 c;void main(){float y=mod(position.y+uTime*(.22+aS.x*.5),7.),h=y-2.9,a=position.x+uTime*(.25+.5*aS.y)+h*.9,r=.5+.17*pow(abs(h+.5),1.75)+position.z*(1.+.7*max(0.,h));vec4 m=modelViewMatrix*vec4(cos(a)*r,h,sin(a)*r,1.);c=mix(CI,MA,smoothstep(-1.,3.2,h+aS.x*1.6-.8))*smoothstep(0.,.8,y)*smoothstep(7.,5.4,y)*(.5+2.*pow(aS.y,6.))*smoothstep(.2,1.2,uGrow);gl_PointSize=uPx*(1.6+3.6*pow(aS.y,5.))*9./-m.z;gl_Position=projectionMatrix*m;}', 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,.05,d),1.);}', tree); }

  /* asteroidi in orbita attorno alle radici */
  const N = small ? 34 : 80, geoA = new THREE.IcosahedronGeometry(1, 1); { const p = geoA.attributes.position, f = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(2)).join(); if (!f.has(k)) f.set(k, .72 + R() * .5); const s = f.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s, p.getZ(i) * s); } geoA.computeVertexNormals(); }
  const sassi = new THREE.InstancedMesh(geoA, new THREE.MeshStandardMaterial({ color: '#7480ab', metalness: .3, roughness: .6, flatShading: true }), N), dati = [...Array(N)].map(() => ({ a: R() * 6.28, r: 4.3 + Math.pow(R(), 1.4) * 4.2, y: -2.5 + (R() - .5) * 1.1, s: .03 + Math.pow(R(), 4) * .2, v: .05 + R() * .07, g: R() * 6 })), d = new THREE.Object3D(); sassi.frustumCulled = false; tree.add(sassi);

  /* onda d'urto: parte quando si tocca l'albero o si apre un progetto */
  const onda = glow(new THREE.SphereGeometry(1, 48, 32), 'varying float f;void main(){vec4 m=modelViewMatrix*vec4(position,1.);f=1.-abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', 'uniform float uKick;varying float f;void main(){gl_FragColor=vec4(mix(CI,MA,f)*pow(max(0.,f),5.)*.9*pow(max(0.,1.-uKick/1.3),2.),1.);}', tree);

  return { update(camera, t) {
    cielo.position.copy(camera.position); lente.quaternion.copy(camera.quaternion);
    globo.rotation.y = t * .05; for (const o of orbite) { o.s.rotation.y = -t * o.vel; o.sat.rotation.y = t * 3; }
    dati.forEach((q, i) => { const a = q.a + t * q.v; d.position.set(Math.cos(a) * q.r, q.y + Math.sin(t * .5 + q.g) * .12, Math.sin(a) * q.r); d.rotation.set(t * .3 + q.g, t * .2 + q.g * 2, 0); d.scale.setScalar(q.s); d.updateMatrix(); sassi.setMatrixAt(i, d.matrix); }); sassi.instanceMatrix.needsUpdate = true;
    const k = U.uKick.value; onda.visible = k < 1.3; onda.scale.setScalar(.4 + k * 7);
  } };
}
