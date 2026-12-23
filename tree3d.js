import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

// 🎄 Cây thông 3D kiểu hoạt hình dễ thương + quà treo (bấm để mở)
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
renderer.toneMapping = THREE.NoToneMapping; // giữ đúng màu pastel
wrap.appendChild(renderer.domElement);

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
// ===== Cây thông hoạt hình (dựng bằng code, không cần tải file) =====
const grad = new THREE.DataTexture(new Uint8Array([165, 165, 165, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const toon = c => new THREE.MeshToonMaterial({color: c, gradientMap: grad});
const flat = c => new THREE.MeshBasicMaterial({color: c});
// viền nét vẽ: bản sao lật mặt, phình ra theo pháp tuyến
function outline(mesh, t = .045, c = '#3f5a4c') {
  const m = new THREE.MeshBasicMaterial({color: c, side: THREE.BackSide});
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * ' + t.toFixed(3) + ';'); };
  m.customProgramCacheKey = () => 'ol' + t;
  const o = new THREE.Mesh(mesh.geometry, m); o.raycast = () => {}; mesh.add(o); return mesh;
}
// mỗi tầng tán: [đáy, đỉnh, bán kính, màu]
const TIERS = [[1.3, 4.05, 2.7, '#6fb596'], [2.55, 5.3, 2.2, '#8fce9b'], [3.95, 6.7, 1.72, '#a9dc9f']];
const PROF = [[0, .28], [.72, .08], [.95, .02], [1, .12], [.95, .2], [.76, .32], [.56, .52], [.36, .73], [.18, .9], [.07, .98], [0, 1]]; // [r, độ cao] theo tỉ lệ
function tierR(k, y) {
  const [y0, y1, R0] = TIERS[k], u = (y - y0) / (y1 - y0); if (u < .02 || u > 1) return 0;
  for (let i = 3; i < PROF.length - 1; i++) { const a = PROF[i], b = PROF[i + 1]; if (u <= b[1]) return R0 * (a[0] + (b[0] - a[0]) * Math.max(0, u - a[1]) / (b[1] - a[1])); }
  return 0;
}
const radiusAt = y => Math.max(tierR(0, y), tierR(1, y), tierR(2, y));
const onTier = (k, th, y, off = 0) => { const r = tierR(k, y) + off; return new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r); }; // th = π/2 là mặt trước
TIERS.forEach(([y0, y1, R0, col]) => {
  const g = new THREE.LatheGeometry(PROF.map(([r, u]) => new THREE.Vector2(r * R0, y0 + u * (y1 - y0))), 112);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // gợn sóng ở mép dưới
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = (y - y0) / (y1 - y0), w = Math.max(0, 1 - u / .42);
    p.setY(i, y - w * w * .3 * Math.abs(Math.sin(Math.atan2(x, z) * 6)) * Math.min(1, Math.hypot(x, z) / R0));
  }
  g.computeVertexNormals();
  tree.add(outline(new THREE.Mesh(g, toon(col))));
});
// gốc nâu
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.75, .58, 1.6, 32), toon('#a8705a')); trunk.position.y = .8; tree.add(outline(trunk, .045, '#5b3b30'));
// khuôn mặt
function stick(obj, k, th, y, off) { obj.position.copy(onTier(k, th, y, off)); obj.lookAt(obj.position.x * 2, y + .55, obj.position.z * 2); tree.add(obj); return obj; }
[-1, 1].forEach(d => {
  const eye = stick(new THREE.Mesh(new THREE.SphereGeometry(.13, 20, 16), flat('#2b2b33')), 2, Math.PI / 2 - d * .42, 5.12, .04); eye.scale.z = .5;
  const shine = new THREE.Mesh(new THREE.SphereGeometry(.042, 10, 8), flat('#ffffff')); shine.position.set(.04, .045, .13); eye.add(shine);
  const blush = stick(new THREE.Mesh(new THREE.SphereGeometry(.17, 20, 16), flat('#f7a1ae')), 2, Math.PI / 2 - d * .68, 4.86, .02); blush.scale.set(1, .6, .2);
});
const mouth = new THREE.Group(), arc = new THREE.Mesh(new THREE.TorusGeometry(.19, .038, 10, 32, Math.PI), flat('#2b2b33')); arc.rotation.z = Math.PI; mouth.add(arc); stick(mouth, 2, Math.PI / 2, 4.93, .08);
// dây trang trí màu kem, chạy chéo quanh từng tầng
[[0, 2.3, .32, 0], [1, 3.45, .34, Math.PI], [2, 4.42, .12, 0]].forEach(([k, yc, tilt, ph]) => {
  const pts = []; for (let i = 0; i < 96; i++) { const th = i / 96 * 6.2832; pts.push(onTier(k, th, yc + tilt * Math.cos(th + ph), .07)); }
  tree.add(outline(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, .055, 10, true), toon('#fff3d6')), .022, '#8a7a58'));
});
// bóng tròn nhiều màu ở mép tán
const BC = ['#f2718f', '#7fb4f0', '#ffd66b', '#66bfa0'];
let bi = 0;
[[0, 1.68, 9, .3], [1, 2.95, 8, .7], [2, 4.3, 5, .0]].forEach(([k, y, n, off]) => {
  for (let i = 0; i < n; i++) {
    const th = i / n * 6.2832 + off, b = new THREE.Mesh(new THREE.SphereGeometry(.25, 28, 20), toon(BC[bi++ % BC.length]));
    b.position.copy(onTier(k, th, y, .14)); tree.add(outline(b, .032));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, .1, 14), toon('#e9b44c')); cap.position.y = .28; b.add(cap);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), flat('#ffffff')); sh.position.set(-Math.sin(th) * .1 + Math.cos(th) * .19, .12, Math.cos(th) * .1 + Math.sin(th) * .19); b.add(sh);
  }
});
// ngôi sao
const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .3 : .58; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
starShape.closePath();
const starGeo = new THREE.ExtrudeGeometry(starShape, {depth: .14, bevelEnabled: true, bevelThickness: .09, bevelSize: .07, bevelSegments: 4}); starGeo.translate(0, 0, -.07);
const starObj = outline(new THREE.Mesh(starGeo, toon('#ffd873')), .03, '#b9822c'); starObj.position.y = 7.05; tree.add(starObj);
const starGlow = halo(starTex, C('#ffd27a'), 2.4, .45); starGlow.position.y = 7.05; tree.add(starGlow);
const statusEl = document.getElementById('treeStatus'); statusEl && statusEl.classList.add('hide');

// Ánh sáng nền
scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd8e8, 1.7));
const sunL = new THREE.DirectionalLight(0xffffff, 1.7); sunL.position.set(3, 8, 6); scene.add(sunL);
// nền tuyết nhận bóng của cây
{
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(170,190,220,.9)'); g.addColorStop(.55, 'rgba(120,140,175,.55)'); g.addColorStop(1, 'rgba(60,80,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const snow = new THREE.Mesh(new THREE.CircleGeometry(4.6, 64), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false}));
  snow.rotation.x = -Math.PI / 2; snow.position.y = .005; scene.add(snow);
}

// Đế cây: vòng sáng, bụi sáng, vòng hộp quà trang trí
const ring = new THREE.Mesh(new THREE.TorusGeometry(3.0, .025, 8, 120), new THREE.MeshBasicMaterial({color: C(T.ring), transparent: true, opacity: .9}));
ring.rotation.x = Math.PI / 2; ring.position.y = .04; tree.add(ring);
const floor = halo(glowTex, C(T.ring), 8, .22); floor.position.y = .05; tree.add(floor);
tree.add(makePoints(1800, (o) => {
  const a = Math.random() * 6.2832, r = .8 + Math.pow(Math.random(), .6) * 2.1;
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
const gifts = CFG.gifts || [];
const clickables = [], hung = [];
function emojiSprite(ch, size = .8) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.font = '92px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthTest: false}));
  s.scale.setScalar(size); s.renderOrder = 10; return s;
}
const strMat = new THREE.MeshBasicMaterial({color: 0xfff0c0});
const gm = c => toon(c);
function makeGift(gf, i) {
  const bc = ['#f2718f', '#ffd66b', '#7fb4f0', '#c9a3ee'][i % 4], rc = i % 4 === 1 ? '#f2718f' : '#fff6e0';
  const g = new THREE.Group(); g.userData = {kind: 'gift', index: i};
  const s = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .3, 5), strMat); s.position.y = -.15; g.add(s);
  const body = new THREE.Mesh(new THREE.BoxGeometry(.5, .42, .5), gm(bc)); body.position.y = -.51; g.add(body);
  const lid = new THREE.Group(); lid.position.y = -.29;
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(.56, .1, .56), gm(bc)));
  const bow = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), gm(rc)); bow.scale.y = .7; bow.position.y = .1; lid.add(bow);
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(.1, .11, .57), gm(rc)), new THREE.Mesh(new THREE.BoxGeometry(.57, .11, .1), gm(rc))); g.add(lid);
  const v1 = new THREE.Mesh(new THREE.BoxGeometry(.1, .43, .51), gm(rc)), v2 = new THREE.Mesh(new THREE.BoxGeometry(.51, .43, .1), gm(rc));
  v1.position.y = v2.position.y = -.51; g.add(v1, v2);
  const h = halo(glowTex, C('#ffd98a'), 1.6, .35); h.raycast = () => {}; h.position.y = -.46; g.add(h);
  g.scale.setScalar(1.05); Object.assign(g.userData, {lid, halo: h, icon: gf.icon}); return g;
}
function layoutGifts() {
  // [góc (độ, 90 = mặt trước), độ cao]: xếp so le, chừa khuôn mặt ở tầng trên
  const SPOT = [[122, 3.9], [58, 3.6], [100, 2.85], [146, 2.35], [34, 2.4], [70, 1.95], [235, 3.0], [305, 3.0]];
  gifts.slice(0, SPOT.length).forEach((gf, i) => {
    const g = makeGift(gf, i), a = SPOT[i][0] * Math.PI / 180, y = SPOT[i][1], r = Math.max(radiusAt(y - .5), radiusAt(y)) + .3;
    g.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.rotation.y = -a + Math.PI / 2; g.userData.ph = i;
    tree.add(g); hung.push(g); clickables.push(g);
  });
}
layoutGifts();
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

renderer.domElement.style.touchAction = 'none';

function resize() {
  const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h); camera.aspect = w / h;
  const th = Math.tan(camera.fov * Math.PI / 360);
  uniforms.uScale.value = h * renderer.getPixelRatio() / (2 * th);
  const D = Math.max(9, 10.6 / (2 * th), 3.7 / (th * camera.aspect));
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
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY];  });
renderer.domElement.addEventListener('pointerup', e => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) {
    const u = pick(e);
    if (u) window.onGiftClick?.(u.index);
  }
  down = null;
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
  ring.rotation.z = t * .1; starObj.rotation.y = Math.sin(t * .8) * .4; tree.rotation.y = Math.sin(t * .45) * .22; // lắc nhẹ để mặt cười luôn hướng ra trước
  sky.rotation.y = t * .004;
  controls.update();
  if (wrap.clientWidth) renderer.render(scene, camera);
})();
