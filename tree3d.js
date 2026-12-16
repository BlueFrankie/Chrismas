import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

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
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
wrap.appendChild(renderer.domElement);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; // phản chiếu cho kim loại

const H = 7.2, R = 2.7, rnd = (a, b) => a + Math.random() * (b - a);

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
// ===== Cây thông 3D: cành lá kim + quả cầu kim loại + sao + đế vàng =====
const TIERS = 7, TREE_BOTTOM = .95;
function radiusAt(y, withTier = true) {
  if (y >= H) return 0; const t = Math.max(0, (y - TREE_BOTTOM) / (H - TREE_BOTTOM));
  let r = R * Math.pow(1 - t, .92); if (withTier) { const f = ((1 - t) * TIERS) % 1; r *= .74 + .26 * f; } return r;
}
// Hình một nhánh thông (thân + lá kim hai bên) vẽ bằng canvas, dùng làm "thẻ" cành
function sprigTexture() {
  const W = 384, Hh = 768, c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d'); x.lineCap = 'round';
  const cx = W / 2;
  x.strokeStyle = '#4a3320'; x.lineWidth = 6; x.beginPath(); x.moveTo(cx, Hh); x.lineTo(cx, 20); x.stroke();
  const greens = ['#1a3a2c', '#234636', '#2c5442', '#376250', '#467561', '#58896f'];
  for (let y = Hh - 4; y > 26; y -= 3.6) {
    const t = 1 - y / Hh, len = (1 - t * .7) * 178 * (.8 + Math.random() * .4);
    for (const side of [-1, 1]) {
      const ang = .42 + Math.random() * .4, ex = cx + side * Math.sin(ang) * len, ey = y - Math.cos(ang) * len * .5;
      x.strokeStyle = greens[(Math.random() * greens.length) | 0]; x.lineWidth = 2 + Math.random() * 1.6;
      x.beginPath(); x.moveTo(cx, y); x.quadraticCurveTo(cx + side * len * .55, y - len * .06, ex, ey); x.stroke();
      if (Math.random() < .3) { x.strokeStyle = '#b9cdbd'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(ex - side * 8, ey + 3); x.lineTo(ex, ey); x.stroke(); }
    }
  }
  // tối ở gốc cành (gần thân), sáng dần ra ngọn: tạo cảm giác chiều sâu
  x.globalCompositeOperation = 'source-atop';
  const g = x.createLinearGradient(0, Hh, 0, 0); g.addColorStop(0, 'rgba(2,12,10,.72)'); g.addColorStop(.45, 'rgba(2,12,10,.22)'); g.addColorStop(1, 'rgba(210,230,220,.06)');
  x.fillStyle = g; x.fillRect(0, 0, W, Hh);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const foliage = new THREE.Group(); tree.add(foliage);
const coreMat = new THREE.MeshStandardMaterial({color: 0x0f2620, roughness: 1, flatShading: true});
for (let i = 0; i < TIERS; i++) {
  const tb = i / TIERS, yb = TREE_BOTTOM + (H - TREE_BOTTOM) * tb, h = (H - TREE_BOTTOM) / TIERS * 1.7, r = radiusAt(yb + .05, false) * .5 + .1;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14, 1), coreMat); cone.receiveShadow = true; cone.position.y = yb + h / 2 - .2; foliage.add(cone);
}
const NS = 3400, sprigGeo = new THREE.PlaneGeometry(1, 1, 1, 8); sprigGeo.translate(0, .5, 0);
{ const ps = sprigGeo.attributes.position; for (let i = 0; i < ps.count; i++) { const t = ps.getY(i); ps.setZ(i, -.3 * t * t); } sprigGeo.computeVertexNormals(); } // cành cong rủ xuống
const sprigs = new THREE.InstancedMesh(sprigGeo, new THREE.MeshStandardMaterial({map: sprigTexture(), alphaTest: .45, side: THREE.DoubleSide, roughness: .85, metalness: 0, envMapIntensity: .25}), NS);
{
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), z = new THREE.Vector3(), xv = new THREE.Vector3(), m = new THREE.Matrix4(), qq = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < NS; i++) {
    const y0 = TREE_BOTTOM + .55 + (H - TREE_BOTTOM - .8) * (1 - Math.pow(Math.random(), .75)), a = Math.random() * 6.2832;
    const L = Math.max(.4, radiusAt(y0) * rnd(.75, 1.1) + .2);
    const pitch = Math.min(rnd(.18, .55), Math.asin(Math.min(1, Math.max(0, (y0 - 1.0 - .22 * L) / L))));
    d.set(Math.cos(a) * Math.cos(pitch), -Math.sin(pitch), Math.sin(a) * Math.cos(pitch));
    z.copy(up).addScaledVector(d, -up.dot(d)).normalize();
    const roll = Math.random() < .65 ? rnd(-.5, .5) : rnd(-1.5, 1.5); z.applyAxisAngle(d, roll); xv.crossVectors(d, z).normalize();
    m.makeBasis(xv, d, z); qq.setFromRotationMatrix(m); p.set(0, y0, 0); s.set(L * rnd(.55, .8), L, L * .9);
    m.compose(p, qq, s); sprigs.setMatrixAt(i, m);
    sprigs.setColorAt(i, (() => { const v = rnd(.34, .62); return col.setRGB(v * rnd(.85, 1), v, v * rnd(.9, 1.05)); })());
  }
}
sprigs.frustumCulled = false; sprigs.castShadow = true; sprigs.receiveShadow = true; foliage.add(sprigs);

// Đế vàng (kiểu chậu loe) + thân cây
const gold = new THREE.MeshStandardMaterial({color: 0xc9a14a, metalness: 1, roughness: .28});
const pot = new THREE.Mesh(new THREE.LatheGeometry([[.0, 0], [1.05, 0], [1.05, .06], [.9, .2], [.7, .5], [.55, .8], [.5, .98], [.0, .98]].map(([r, y]) => new THREE.Vector2(r, y)), 36), gold);
tree.add(pot);

// Đèn dây nhỏ xoắn quanh cây (lấp lánh)
const fairy = T.lights.map(C);
tree.add(makePoints(320, (o, i) => {
  const u = i / 320, y = 1.3 + u * (H - 2.2), a = u * 10 * Math.PI * 2 + rnd(-.05, .05), r = radiusAt(y) + .12;
  o.p.set(Math.cos(a) * r, y, Math.sin(a) * r); o.c = tmp.copy(fairy[i % fairy.length]); o.s = rnd(.06, .1);
}));

// Quả cầu kim loại bóng (đỏ + vàng, có hoa văn) và nắp vàng
function baubleTexture(base, l1, l2) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 512, 256); x.lineCap = 'round';
  for (let k = 0; k < 9; k++) { x.strokeStyle = k % 2 ? l1 : l2; x.lineWidth = 3 + Math.random() * 3; x.beginPath();
    for (let u = 0; u <= 512; u += 8) { const yy = 40 + k * 22 + Math.sin(u / 30 + k) * 14; u ? x.lineTo(u, yy) : x.moveTo(u, yy); } x.stroke(); }
  for (let k = 0; k < 40; k++) { x.fillStyle = l1; x.beginPath(); x.arc(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 3, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}
const ballGeo = new THREE.SphereGeometry(1, 32, 24);
const redTex = baubleTexture('#9a0f1e', '#e6c176', '#f7dd9a'), goldTex = baubleTexture('#cfa24f', '#9c1b24', '#f3e0a4');
const NBALL = 44, balls = [new THREE.InstancedMesh(ballGeo, new THREE.MeshStandardMaterial({map: redTex, metalness: .85, roughness: .16, envMapIntensity: 1.5}), NBALL / 2),
  new THREE.InstancedMesh(ballGeo, new THREE.MeshStandardMaterial({map: goldTex, metalness: .9, roughness: .2, envMapIntensity: 1.5}), NBALL / 2)];
const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.2, .24, .3, 12), gold, NBALL);
{
  const m = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), cq = new THREE.Quaternion();
  for (let i = 0; i < NBALL; i++) {
    const y = rnd(1.3, H - 1.1), a = Math.random() * 6.2832, r = radiusAt(y) * .98 + .2, sz = rnd(.15, .3);
    p.set(Math.cos(a) * r, y, Math.sin(a) * r); e.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); qq.setFromEuler(e); s.setScalar(sz);
    m.compose(p, qq, s); balls[i % 2].setMatrixAt(i >> 1, m);
    p.y += sz * 1.02; s.setScalar(sz); m.compose(p, cq, s); caps.setMatrixAt(i, m);
  }
}
balls.forEach(b => { b.frustumCulled = false; b.castShadow = true; tree.add(b); }); caps.frustumCulled = false; tree.add(caps);

// Ngôi sao vàng kim loại trên đỉnh
const sh = new THREE.Shape();
for (let i = 0; i < 10; i++) { const rr = i % 2 ? .24 : .55, a = Math.PI / 2 + i * Math.PI / 5; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: .16, bevelEnabled: true, bevelSize: .04, bevelThickness: .05, bevelSegments: 2}), new THREE.MeshStandardMaterial({color: 0xffd45a, metalness: 1, roughness: .22, emissive: 0x6b4500, emissiveIntensity: .6}));
star.position.set(0, H + .1, -.08); tree.add(star);
const topStar = halo(starTex, C(T.glow), 2.0, .8); topStar.position.y = H + .1; tree.add(topStar);

// Ánh sáng nền
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x2a1a22, .55));
const sunL = new THREE.DirectionalLight(0xfff0e0, 1.6); sunL.position.set(4, 9, 6); sunL.castShadow = true;
sunL.shadow.mapSize.set(1024, 1024); Object.assign(sunL.shadow.camera, {left: -5.5, right: 5.5, top: 9, bottom: -2, near: .5, far: 28}); sunL.shadow.bias = -.0008; sunL.shadow.normalBias = .03; scene.add(sunL);
const rim = new THREE.DirectionalLight(0x7fb0ff, .9); rim.position.set(-6, 5, -7); scene.add(rim);
// nền tuyết nhận bóng của cây
{
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(170,190,220,.9)'); g.addColorStop(.55, 'rgba(120,140,175,.55)'); g.addColorStop(1, 'rgba(60,80,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const snow = new THREE.Mesh(new THREE.CircleGeometry(5.6, 64), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false}));
  snow.rotation.x = -Math.PI / 2; snow.position.y = .005; scene.add(snow);
  const shadowPlane = new THREE.Mesh(new THREE.CircleGeometry(5.6, 48), new THREE.ShadowMaterial({opacity: .55}));
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.y = .02; shadowPlane.receiveShadow = true; scene.add(shadowPlane);
}
const warmL = new THREE.PointLight(C(T.glow), 14, 14); warmL.position.set(0, 4, 5); scene.add(warmL);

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
const gm = (c, e = .12) => new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: e, roughness: .45, metalness: .15});
function makeGift(gf, i) {
  const bc = ['#e11d48', '#f5b301'][i % 2], rc = i % 2 ? '#ffffff' : '#ffe59c';
  const g = new THREE.Group(); g.userData = {kind: 'gift', index: i};
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .3, 5), strMat); s.position.y = -.15; g.add(s);
  const body = new THREE.Mesh(new THREE.BoxGeometry(.5, .42, .5), gm(bc)); body.position.y = -.51; g.add(body);
  const lid = new THREE.Group(); lid.position.y = -.29;
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(.56, .1, .56), gm(bc)));
  const bow = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), gm(rc, .25)); bow.scale.y = .7; bow.position.y = .1; lid.add(bow);
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(.1, .11, .57), gm(rc, .25)), new THREE.Mesh(new THREE.BoxGeometry(.57, .11, .1), gm(rc, .25))); g.add(lid);
  const v1 = new THREE.Mesh(new THREE.BoxGeometry(.1, .43, .51), gm(rc, .25)), v2 = new THREE.Mesh(new THREE.BoxGeometry(.51, .43, .1), gm(rc, .25));
  v1.position.y = v2.position.y = -.51; g.add(v1, v2);
  const h = halo(glowTex, C('#ffd98a'), 2.0, .4); h.position.y = -.46; g.add(h);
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
  const y = 2.4 + level * (H - 3.1), a = (k / N) * 6.2832 + .4, r = radiusAt(y) * .85 + .55;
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
controls.target.set(0, 3.6, 0); controls.enablePan = false; controls.enableDamping = true;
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
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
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
  }
  down = null; clearTimeout(resize.t); resize.t = setTimeout(() => controls.autoRotate = true, 2500);
});
renderer.domElement.addEventListener('pointermove', e => { renderer.domElement.style.cursor = pick(e) ? 'pointer' : 'grab'; });

const clock = new THREE.Clock();
(function loop() {
  requestAnimationFrame(loop);
  const t = clock.getElapsedTime(); uniforms.uTime.value = t;
  hung.forEach(g => {
    g.rotation.z = Math.sin(t * 1.2 + g.userData.ph) * .05;
    if (g.userData.kind === 'gift' && !g.userData.open) g.userData.halo.material.opacity = .35 + .15 * Math.sin(t * 2 + g.userData.ph);
  });
  ring.rotation.z = t * .1;
  sky.rotation.y = t * .004;
  star.rotation.y = t * .6; topStar.scale.setScalar(2 + .2 * Math.sin(t * 2));
  controls.update();
  if (wrap.clientWidth) renderer.render(scene, camera);
})();
