import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

// 🎄 Cây thông ánh sáng: hạt sáng + quả cầu 3D + vòng quà + ảnh polaroid & quà treo
const wrap = document.getElementById('tree'), root = document.getElementById('s-tree');
const CFG = (typeof CONFIG !== 'undefined') ? CONFIG : {};
const THEMES = {
  rose: {
    leaf: ['#0b5a3a', '#1f9a62'], lights: ['#ffa3c4', '#ffe6ee', '#ffd9a8', '#ffffff'], baubles: ['#f472b6', '#fde68a', '#fff1f2', '#fb7185', '#e9cdb0', '#c026d3'],
    gifts: ['#be185d', '#f472b6', '#fef3c7', '#fff1f2'], ribbon: '#ffe3b0', glow: '#ffd2e0', ring: '#ffd9a0', aurora: ['#ff3d6a', '#ff8a7a', '#0f7a52']
  },
  emerald: {
    leaf: ['#0b6a43', '#34d46f'], lights: ['#f5c86b', '#fff1c2', '#ff4d63', '#7df0b2'], baubles: ['#f5c86b', '#e03e52', '#34d399', '#fef08a', '#7dd3fc'],
    gifts: ['#c82841', '#0f766e', '#e6eef2', '#f5c86b'], ribbon: '#ffe59c', glow: '#ffdf8e', ring: '#f5c86b', aurora: ['#22d3ee', '#34d399', '#0f7a52']
  }
};
const T = THEMES[CFG.theme] || THEMES.rose;
['--a1', '--a2', '--a3'].forEach((v, i) => root.style.setProperty(v, T.aurora[i]));
const C = s => new THREE.Color(s);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .1, 300);
camera.position.set(0, 4.5, 15);
const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
wrap.appendChild(renderer.domElement);

const H = 6.6, R = 2.5, rnd = (a, b) => a + Math.random() * (b - a);

function glowTexture(spikes) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  if (spikes) for (const rot of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
    x.save(); x.translate(64, 64); x.rotate(rot);
    const l = x.createLinearGradient(-64, 0, 64, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, 'rgba(255,255,255,' + (rot % (Math.PI / 2) ? .35 : .9) + ')'); l.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = l; x.fillRect(-64, -1.6, 128, 3.2); x.restore();
  }
  return new THREE.CanvasTexture(c);
}
const glowTex = glowTexture(false), starTex = glowTexture(true);
const halo = (tex, color, scale, opacity = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false}));
  s.scale.setScalar(scale); return s;
};

// Hạt sáng (kích thước theo đơn vị thế giới, lấp lánh, có thể "phân tán")
const uniforms = {uTime: {value: 0}, uScale: {value: 600}, uScatter: {value: 0}};
function pointsMat(drift = 0) {
  return new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize; attribute float aPhase; attribute vec3 aColor; attribute vec3 aDir;
      uniform float uTime; uniform float uScale; uniform float uScatter;
      varying vec3 vColor; varying float vTw;
      void main(){
        vec3 p = position + aDir * uScatter;
        ${drift ? 'p.y = mod(p.y + uTime*' + drift.toFixed(3) + '*(0.5+aPhase*0.15), ' + H.toFixed(2) + '); p.x += sin(uTime*.6+aPhase)*.12;' : ''}
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        vTw = .55 + .45*sin(uTime*(1.2+aPhase*.35) + aPhase*6.2831);
        vColor = aColor;
        gl_PointSize = min(aSize * uScale / -mv.z * (.8+.4*vTw), 26.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vTw;
      void main(){
        float d = length(gl_PointCoord-.5);
        float a = smoothstep(.5,.0,d); a = a*a*(1.0+1.4*vTw);
        gl_FragColor = vec4(vColor*a, a);
      }`
  });
}
function makePoints(n, fill, drift) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), dir = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n);
  const o = {p: new THREE.Vector3(), c: new THREE.Color(), s: .05, d: new THREE.Vector3()};
  for (let i = 0; i < n; i++) {
    o.d.set(0, 0, 0); fill(o, i);
    pos.set([o.p.x, o.p.y, o.p.z], i * 3); col.set([o.c.r, o.c.g, o.c.b], i * 3); dir.set([o.d.x, o.d.y, o.d.z], i * 3); size[i] = o.s; ph[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  const pt = new THREE.Points(g, pointsMat(drift)); pt.frustumCulled = false; return pt;
}
const scatterDir = (o, k = 1) => o.d.set(rnd(-1, 1), rnd(-.5, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 7) * k);

const tree = new THREE.Group(); scene.add(tree);
const tmp = new THREE.Color();
const TIERS = 6;
function radiusAt(y, withTier = true) {
  if (y >= H) return 0;
  let r = R * Math.pow(Math.max(0, (H - y) / H), .95);
  if (withTier) { const f = ((H - y) / H * TIERS) % 1; r *= .72 + .28 * f; }
  return r;
}

// Tán cây: hạt xanh + ánh đèn nhỏ
const lightCols = T.lights.map(C);
tree.add(makePoints(26000, (o) => {
  const y = H * (1 - Math.sqrt(Math.random())) * .985 + .15;
  const a = Math.random() * 6.2832, r = radiusAt(y) * (.25 + .75 * Math.pow(Math.random(), .45));
  o.p.set(Math.cos(a) * r, y - (r / R) * .25, Math.sin(a) * r); scatterDir(o);
  if (Math.random() < .13) { o.c = tmp.copy(lightCols[(Math.random() * lightCols.length) | 0]); o.s = rnd(.05, .1); }
  else { o.c = tmp.copy(C(T.leaf[0])).lerp(C(T.leaf[1]), Math.random() * (.3 + .6 * (y / H))).multiplyScalar(rnd(.6, 1)); o.s = rnd(.045, .09); }
}));

// Thân cây: lõi tối + hàng trăm cành thông rủ xuống (không còn là các khối nón nhẵn)
const solid = new THREE.Group();
const coreMat = new THREE.MeshStandardMaterial({color: C(T.leaf[0]).multiplyScalar(.45), roughness: 1, flatShading: true});
for (let i = 0; i < TIERS; i++) {
  const yb = H * (1 - (i + 1) / TIERS) + .35, r = radiusAt(yb + .02, false) * .5 + .1, h = H / TIERS * 1.45;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14, 1), coreMat); cone.position.y = yb + h / 2 - .1; solid.add(cone);
}
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.28, .45, 1.2, 12), new THREE.MeshStandardMaterial({color: 0x4a2f1c, roughness: .95})); trunk.position.y = .45; solid.add(trunk);
const NF = 1100, frondGeo = new THREE.ConeGeometry(.16, 1, 5, 1);
frondGeo.translate(0, .5, 0); // gốc cành ở gốc toạ độ, đầu cành hướng +Y
const fronds = new THREE.InstancedMesh(frondGeo, new THREE.MeshStandardMaterial({roughness: .92, metalness: 0, flatShading: true, emissive: C(T.leaf[0]), emissiveIntensity: .25}), NF);
const up = new THREE.Vector3(0, 1, 0), fq = new THREE.Quaternion(), fd = new THREE.Vector3(), fm = new THREE.Matrix4(), fp = new THREE.Vector3(), fs = new THREE.Vector3(), fc = new THREE.Color();
for (let i = 0; i < NF; i++) {
  const y0 = rnd(.8, H - .35), a = Math.random() * 6.2832, pitch = rnd(.28, .55);
  const len = Math.max(.35, radiusAt(y0) * rnd(.82, 1.08) + .15);
  fd.set(Math.cos(a) * Math.cos(pitch), -Math.sin(pitch), Math.sin(a) * Math.cos(pitch));
  fq.setFromUnitVectors(up, fd); fp.set(0, y0, 0); fs.set(1 + rnd(-.2, .4), len, rnd(.25, .5));
  fm.compose(fp, fq, fs); fronds.setMatrixAt(i, fm);
  fronds.setColorAt(i, fc.copy(C(T.leaf[0])).lerp(C(T.leaf[1]), Math.random() * (.25 + .5 * (y0 / H))).multiplyScalar(rnd(.7, 1.15)));
}
fronds.frustumCulled = false; solid.add(fronds);
tree.add(solid);

// Dây sáng mảnh xoắn quanh cây
const ribbonPoint = (u, out) => {
  const y = .5 + u * (H - 1.1), a = u * 4.6 * Math.PI * 2 + .6, r = radiusAt(y, false) * (.98 + .12 * Math.sin(u * 14)) + .22;
  return out.set(Math.cos(a) * r, y, Math.sin(a) * r);
};
const rp = new THREE.Vector3();
tree.add(makePoints(6000, (o, i) => {
  ribbonPoint(i / 6000, rp); o.p.copy(rp).add(new THREE.Vector3(rnd(-.03, .03), rnd(-.03, .03), rnd(-.03, .03))); scatterDir(o, .8);
  o.c = tmp.copy(C(T.ribbon)).lerp(C('#ffffff'), Math.random() * .4); o.s = rnd(.04, .08);
}));
const ribbonCurve = new THREE.CatmullRomCurve3(Array.from({length: 400}, (_, i) => ribbonPoint(i / 399, new THREE.Vector3())));
const ribbonMesh = new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 800, .012, 5), new THREE.MeshBasicMaterial({color: C(T.ribbon), transparent: true, opacity: .8}));
tree.add(ribbonMesh);

// Ánh sáng nền
scene.add(new THREE.HemisphereLight(0xffffff, 0x2a1a22, 1.5));
const sunL = new THREE.DirectionalLight(0xffffff, 2.2); sunL.position.set(4, 7, 8); scene.add(sunL);
const warmL = new THREE.PointLight(C(T.glow), 30, 16); warmL.position.set(0, 4, 5); scene.add(warmL);

// Quả cầu trang trí 3D (instanced, ~130 quả)
const NB = 80, bGeo = new THREE.SphereGeometry(1, 18, 14);
const baubles = new THREE.InstancedMesh(bGeo, new THREE.MeshStandardMaterial({roughness: .22, metalness: .35}), NB);
const bData = []; const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
for (let i = 0; i < NB; i++) {
  const y = rnd(.6, H - .9), a = Math.random() * 6.2832, r = Math.max(radiusAt(y), radiusAt(y, false) * .8) + .22, s = rnd(.07, .14);
  const d = {p: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), s, d: new THREE.Vector3(rnd(-1, 1), rnd(-.3, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(2, 6)), ph: Math.random() * 6};
  bData.push(d); baubles.setColorAt(i, C(T.baubles[i % T.baubles.length]));
}
baubles.frustumCulled = false; tree.add(baubles);
const placeBaubles = (scat, t) => {
  bData.forEach((d, i) => {
    pv.copy(d.p).addScaledVector(d.d, scat); sc.setScalar(d.s * (1 + .08 * Math.sin(t * 2 + d.ph)));
    mtx.compose(pv, q, sc); baubles.setMatrixAt(i, mtx);
  });
  baubles.instanceMatrix.needsUpdate = true;
};

// Đế cây: vòng sáng, bụi sáng, vòng hộp quà trang trí
const ring = new THREE.Mesh(new THREE.TorusGeometry(3.9, .03, 8, 120), new THREE.MeshBasicMaterial({color: C(T.ring), transparent: true, opacity: .9}));
ring.rotation.x = Math.PI / 2; ring.position.y = .04; tree.add(ring);
const floor = halo(glowTex, C(T.ring), 11, .22); floor.position.y = .05; tree.add(floor);
tree.add(makePoints(1800, (o) => {
  const a = Math.random() * 6.2832, r = 1 + Math.pow(Math.random(), .6) * 2.9;
  o.p.set(Math.cos(a) * r, rnd(0, .1), Math.sin(a) * r); o.c = tmp.copy(C(T.ring)).lerp(C('#ffffff'), Math.random() * .4); o.s = rnd(.04, .08);
}));
const bm = c => new THREE.MeshStandardMaterial({color: c, roughness: .5, metalness: .1, emissive: c, emissiveIntensity: .12});
function giftBox(w, h, d, c, rc) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bm(c)));
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w * .16, h + .01, d + .01), bm(rc)), r2 = new THREE.Mesh(new THREE.BoxGeometry(w + .01, h + .01, d * .16), bm(rc));
  const bow = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * .15, 10, 8), bm(rc)); bow.position.y = h / 2 + .03; bow.scale.y = .7;
  g.add(r1, r2, bow); return g;
}
for (let k = 0; k < 9; k++) {
  const a = (k / 9) * 6.2832 + rnd(-.1, .1), r = 3.3 + rnd(-.1, .3), s = rnd(.4, .7), h = s * rnd(.7, 1);
  const g = giftBox(s, h, s, T.gifts[k % T.gifts.length], T.gifts[(k + 2) % T.gifts.length] === T.gifts[k % T.gifts.length] ? '#ffffff' : T.gifts[(k + 2) % T.gifts.length]);
  g.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); g.rotation.y = rnd(0, 3); tree.add(g);
}

// Ngôi sao 3D trên đỉnh
const sh = new THREE.Shape();
for (let i = 0; i < 10; i++) { const rr = i % 2 ? .24 : .55, a = Math.PI / 2 + i * Math.PI / 5; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: .16, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2}),
  new THREE.MeshStandardMaterial({color: 0xffe08a, emissive: 0xffc247, emissiveIntensity: 1, roughness: .3, metalness: .4}));
star.position.set(0, H + .3, -.08); tree.add(star);
const topStar = halo(starTex, C(T.glow), 2.6); topStar.position.y = H + .3; tree.add(topStar);

// Bầu trời sao + bụi bay lên
const sky = makePoints(2200, (o) => {
  o.p.set(rnd(-1, 1), rnd(-.3, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(18, 50));
  const k = Math.random(); o.c = k < .6 ? tmp.copy(C('#ffffff')).multiplyScalar(.6) : tmp.copy(C(T.glow)).multiplyScalar(.9); o.s = rnd(.08, .24);
});
scene.add(sky);
scene.add(makePoints(500, (o) => {
  const a = Math.random() * 6.2832, r = rnd(.6, 5.5); o.p.set(Math.cos(a) * r, rnd(0, H), Math.sin(a) * r);
  o.c = tmp.copy(C(T.ring)).lerp(C('#ffffff'), Math.random()); o.s = rnd(.03, .07);
}, .16));

// ===== Treo ảnh + treo quà (xen kẽ quanh cây) =====
const gifts = CFG.gifts || [], mems = CFG.memories || [];
const clickables = [], hung = [];
function emojiSprite(ch, size = .8) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.font = '92px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthTest: false}));
  s.scale.setScalar(size); s.renderOrder = 10; return s;
}
const strMat = new THREE.MeshBasicMaterial({color: 0xfff0c0});
const gm = (c, e = .35) => new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: e, roughness: .45, metalness: .15});
function makeGift(gf, i) {
  const bc = ['#e11d48', '#f5b301'][i % 2], rc = i % 2 ? '#ffffff' : '#ffe59c';
  const g = new THREE.Group(); g.userData = {kind: 'gift', index: i};
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .3, 5), strMat); s.position.y = -.15; g.add(s);
  const body = new THREE.Mesh(new THREE.BoxGeometry(.5, .42, .5), gm(bc)); body.position.y = -.51; g.add(body);
  const lid = new THREE.Group(); lid.position.y = -.29;
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(.56, .1, .56), gm(bc)));
  const bow = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), gm(rc, .6)); bow.scale.y = .7; bow.position.y = .1; lid.add(bow);
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(.1, .11, .57), gm(rc, .6)), new THREE.Mesh(new THREE.BoxGeometry(.57, .11, .1), gm(rc, .6))); g.add(lid);
  const v1 = new THREE.Mesh(new THREE.BoxGeometry(.1, .43, .51), gm(rc, .6)), v2 = new THREE.Mesh(new THREE.BoxGeometry(.51, .43, .1), gm(rc, .6));
  v1.position.y = v2.position.y = -.51; g.add(v1, v2);
  const h = halo(glowTex, C('#ffe9a0'), 2.6, .7); h.position.y = -.46; g.add(h);
  g.scale.setScalar(1.05); Object.assign(g.userData, {lid, halo: h, icon: gf.icon}); return g;
}
function placeholderTexture(m) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#ffd1dc'); g.addColorStop(1, '#ff9fb8'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.font = '120px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(m.emoji || '💖', 128, 138);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makePhoto(m, i) {
  const g = new THREE.Group(); g.userData = {kind: 'photo', index: i};
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .4, 5), strMat); s.position.y = -.2; g.add(s);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(.96, 1.16, .04), new THREE.MeshBasicMaterial({color: 0xfdf6e8})); fr.position.y = -.4 - .58; g.add(fr);
  const pm = new THREE.MeshBasicMaterial({map: placeholderTexture(m)});
  const ph = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), pm); ph.position.set(0, -.4 - .5, .025); g.add(ph);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8), new THREE.MeshBasicMaterial({color: 0xf3e9d6})); back.position.set(0, -.4 - .5, -.025); back.rotation.y = Math.PI; g.add(back);
  const h = halo(glowTex, C(T.glow), 1.7, .12); h.position.y = -.98; h.raycast = () => {}; g.add(h);
  g.scale.setScalar(.72);
  if (m.img) new THREE.TextureLoader().load(m.img, tex => { // cắt ảnh vuông ở giữa
    tex.colorSpace = THREE.SRGBColorSpace; const w = tex.image.width, hh = tex.image.height;
    if (w > hh) { tex.repeat.x = hh / w; tex.offset.x = (1 - tex.repeat.x) / 2; } else { tex.repeat.y = w / hh; tex.offset.y = (1 - tex.repeat.y) / 2; }
    pm.map = tex; pm.needsUpdate = true; g.userData.loaded = true;
  }, undefined, () => {});
  return g;
}
const order = []; for (let k = 0; k < Math.max(gifts.length, mems.length); k++) { if (k < mems.length) order.push(['photo', k]); if (k < gifts.length) order.push(['gift', k]); }
const N = order.length, gcd = (a, b) => b ? gcd(b, a % b) : a;
let stepL = Math.max(1, Math.round(N * .38)); while (gcd(stepL, N) !== 1) stepL++;
order.forEach(([kind, i], k) => {
  const g = kind === 'gift' ? makeGift(gifts[i], i) : makePhoto(mems[i], i);
  // góc chia đều quanh cây; độ cao so le để hai món cạnh nhau không chồng lên nhau
  const level = (k * stepL) % N / Math.max(1, N - 1);
  const y = 2.3 + level * (H - 2.7), a = (k / N) * 6.2832 + .4, r = radiusAt(y) * .95 + .6;
  g.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.rotation.y = -a + Math.PI / 2;
  g.userData.base = g.position.clone(); g.userData.dir = new THREE.Vector3(Math.cos(a), rnd(-.2, .5), Math.sin(a)).multiplyScalar(rnd(1.2, 2.2)); g.userData.ph = k;
  tree.add(g); hung.push(g); clickables.push(g);
});
window.Tree3D = {
  screenPos(kind, i) { // toạ độ trên màn hình của một quà/ảnh (dùng để kiểm thử)
    const g = hung.find(o => o.userData.kind === kind && o.userData.index === i); if (!g) return null;
    const v = new THREE.Vector3(0, kind === 'gift' ? -.5 : -.98, 0); g.localToWorld(v); v.project(camera);
    const r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  },
  markOpened(i) {
    const g = hung.find(o => o.userData.kind === 'gift' && o.userData.index === i); if (!g || g.userData.open) return;
    g.userData.open = true; g.userData.lid.position.y += .3; g.userData.lid.rotation.z = .5; g.userData.halo.material.opacity = .15;
    const s = emojiSprite(g.userData.icon); s.position.set(0, -.15, .5); g.add(s);
  }
};

// Điều khiển
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.7, 0); controls.enablePan = false; controls.enableDamping = true;
controls.minPolarAngle = .95; controls.maxPolarAngle = 1.75; controls.minDistance = 8; controls.maxDistance = 26;
controls.autoRotate = true; controls.autoRotateSpeed = .8;
renderer.domElement.style.touchAction = 'none';

function resize() {
  const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h); camera.aspect = w / h;
  const th = Math.tan(camera.fov * Math.PI / 360);
  uniforms.uScale.value = h * renderer.getPixelRatio() / (2 * th);
  const D = Math.max(9, 12.8 / (2 * th), 4.6 / (th * camera.aspect));
  camera.position.sub(controls.target).setLength(D).add(controls.target); camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(wrap); resize();

// Chạm: bấm quà/ảnh để mở, bấm khoảng trống để phân tán ánh sáng
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null, scatterTarget = 0;
function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  for (const hit of ray.intersectObjects(clickables, true)) { let o = hit.object; while (o && !o.userData.kind) o = o.parent; if (o) return o.userData; }
  return null;
}
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; controls.autoRotate = false; });
renderer.domElement.addEventListener('pointerup', e => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) {
    const u = pick(e);
    if (u) (u.kind === 'gift' ? window.onGiftClick : window.onPhotoClick)?.(u.index);
    else scatterTarget = scatterTarget ? 0 : 1;
  }
  down = null; clearTimeout(resize.t); resize.t = setTimeout(() => controls.autoRotate = true, 2500);
});
renderer.domElement.addEventListener('pointermove', e => { renderer.domElement.style.cursor = pick(e) ? 'pointer' : 'grab'; });

const clock = new THREE.Clock(); let scat = 0;
(function loop() {
  requestAnimationFrame(loop);
  const t = clock.getElapsedTime(); uniforms.uTime.value = t;
  scat += (scatterTarget - scat) * .045; const e = scat * scat * (3 - 2 * scat); uniforms.uScatter.value = e;
  placeBaubles(e, t);
  hung.forEach(g => {
    g.position.copy(g.userData.base).addScaledVector(g.userData.dir, e);
    g.rotation.z = Math.sin(t * 1.2 + g.userData.ph) * .05;
    if (g.userData.kind === 'gift' && !g.userData.open) g.userData.halo.material.opacity = .6 + .25 * Math.sin(t * 2 + g.userData.ph);
  });
  ribbonMesh.material.opacity = .8 * (1 - e); solid.scale.setScalar(Math.max(.001, 1 - e * 1.1)); solid.visible = e < .95;
  ring.rotation.z = t * .1;
  topStar.material.rotation = Math.sin(t * .5) * .2; topStar.scale.setScalar(2.5 + .25 * Math.sin(t * 2));
  star.rotation.y = Math.sin(t * .8) * .4;
  sky.rotation.y = t * .004;
  controls.update();
  if (wrap.clientWidth) renderer.render(scene, camera);
})();
