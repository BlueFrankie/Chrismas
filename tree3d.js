import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

// 🎄 Cây thông kết từ ánh sáng: hàng nghìn hạt phát sáng + dải ruy băng vàng + quà treo
const wrap = document.getElementById('tree');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .1, 200);
camera.position.set(0, 3.8, 11);
const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
wrap.appendChild(renderer.domElement);

const COL = {green: new THREE.Color('#0f9a62'), lime: new THREE.Color('#34d46f'), gold: new THREE.Color('#f5c86b'),
  warm: new THREE.Color('#fff1c2'), red: new THREE.Color('#ff4d63'), glow: new THREE.Color('#ffdf8e'), teal: new THREE.Color('#2fd1b0')};
const H = 6.6, R = 2.5;
const rnd = (a, b) => a + Math.random() * (b - a);

// Texture phát sáng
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
function halo(tex, color, scale, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false}));
  s.scale.setScalar(scale); return s;
}

// Shader hạt sáng (to theo đơn vị thế giới, lấp lánh theo thời gian)
const uniforms = {uTime: {value: 0}, uScale: {value: 600}};
function pointsMat(drift = 0) {
  return new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize; attribute float aPhase; attribute vec3 aColor; uniform float uTime; uniform float uScale;
      varying vec3 vColor; varying float vTw;
      void main(){
        vec3 p = position;
        ${drift ? 'p.y = mod(p.y + uTime*' + drift.toFixed(3) + '*(0.5+aPhase*0.15), ' + H.toFixed(2) + '); p.x += sin(uTime*.6+aPhase)*.12;' : ''}
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        vTw = .55 + .45*sin(uTime*(1.2+aPhase*.35) + aPhase*6.2831);
        vColor = aColor;
        gl_PointSize = aSize * uScale / -mv.z * (.8+.4*vTw);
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
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n);
  const o = {p: new THREE.Vector3(), c: COL.green, s: .05};
  for (let i = 0; i < n; i++) {
    fill(o, i); pos.set([o.p.x, o.p.y, o.p.z], i * 3); col.set([o.c.r, o.c.g, o.c.b], i * 3); size[i] = o.s; ph[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
  const pt = new THREE.Points(g, pointsMat(drift)); pt.frustumCulled = false; return pt;
}

const tree = new THREE.Group(); scene.add(tree);
const tmp = new THREE.Color();

// Bán kính tán cây theo độ cao, có các tầng cành rủ xuống
const TIERS = 6;
function radiusAt(y, withTier = true) {
  const t = 1 - y / H; if (t <= 0) return 0;
  let r = R * Math.pow(Math.max(0, y > H ? 0 : (H - y) / H), .95);
  if (withTier) { const f = ((H - y) / H * TIERS) % 1; r *= .72 + .28 * f; }
  return r;
}

// 1) Thân tán cây: ~16.000 hạt xanh, điểm xuyết vàng / đỏ / trắng ấm
tree.add(makePoints(24000, (o, i) => {
  const y = H * (1 - Math.sqrt(Math.random())) * .985 + .15;
  const a = Math.random() * 6.2832, r = radiusAt(y) * (.25 + .75 * Math.pow(Math.random(), .45));
  o.p.set(Math.cos(a) * r, y - (r / R) * .25, Math.sin(a) * r);
  const k = Math.random();
  if (k < .045) { o.c = tmp.copy(COL.gold); o.s = rnd(.06, .11); }
  else if (k < .06) { o.c = tmp.copy(COL.warm); o.s = rnd(.06, .1); }
  else if (k < .075) { o.c = tmp.copy(COL.red); o.s = rnd(.06, .1); }
  else { o.c = tmp.copy(COL.green).lerp(COL.lime, Math.random() * (.35 + .5 * (y / H))).multiplyScalar(rnd(.55, 1)); o.s = rnd(.045, .09); }
}));

// 2) Dải ruy băng vàng phát sáng xoắn quanh cây
const RIB_TURNS = 4.6;
const ribbonPoint = (u, out) => {
  const y = .5 + u * (H - 1.1), a = u * RIB_TURNS * Math.PI * 2 + .6;
  const r = radiusAt(y, false) * (.98 + .14 * Math.sin(u * 14)) + .25;
  return out.set(Math.cos(a) * r, y, Math.sin(a) * r);
};
const rp = new THREE.Vector3();
tree.add(makePoints(7000, (o, i) => {
  ribbonPoint(i / 7000, rp); o.p.copy(rp).add(new THREE.Vector3(rnd(-.04, .04), rnd(-.04, .04), rnd(-.04, .04)));
  o.c = tmp.copy(COL.gold).lerp(COL.warm, Math.random() * .5); o.s = rnd(.05, .1);
}));
const ribbonCurve = new THREE.CatmullRomCurve3(Array.from({length: 400}, (_, i) => ribbonPoint(i / 399, new THREE.Vector3())));
tree.add(new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 800, .018, 5), new THREE.MeshBasicMaterial({color: 0xffe9a8, transparent: true, opacity: .85})));

// 3) Vòng sáng + bụi vàng ở chân cây
tree.add(makePoints(1800, (o, i) => {
  const a = Math.random() * 6.2832, r = 1.2 + Math.pow(Math.random(), .6) * 2.3;
  o.p.set(Math.cos(a) * r, rnd(0, .12), Math.sin(a) * r); o.c = tmp.copy(COL.gold).lerp(COL.warm, Math.random() * .4); o.s = rnd(.04, .09);
}));
const floor = halo(glowTex, COL.gold, 7, .3); floor.material.rotation = 0; floor.position.y = .05; tree.add(floor);

// 4) Ngôi sao trên đỉnh
const topStar = halo(starTex, COL.glow, 2.4); topStar.position.y = H + .25; tree.add(topStar);
const topCore = halo(glowTex, 0xffffff, .7); topCore.position.y = H + .25; tree.add(topCore);

// 5) Đồ trang trí: quả cầu và ngôi sao phát sáng bám theo tán cây
const orn = [0xf5c86b, 0xff4d63, 0x34d399, 0xfef08a, 0x7dd3fc];
const ornaments = [];
for (let i = 0; i < 46; i++) {
  const y = rnd(.8, H - 1), a = Math.random() * 6.2832, r = radiusAt(y) * .93 + .05, c = orn[i % orn.length];
  const g = new THREE.Group(); g.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
  if (i % 5 === 4) { g.add(halo(starTex, c, .75)); }
  else {
    const s = rnd(.07, .12);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(s, 14, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(c).lerp(new THREE.Color(0xffffff), .25)})));
    g.add(halo(glowTex, c, s * 7, .8));
  }
  g.userData.ph = Math.random() * 6; tree.add(g); ornaments.push(g);
}

// 6) Bầu trời sao + bụi sáng bay lên
const sky = makePoints(2200, (o, i) => {
  const v = new THREE.Vector3(rnd(-1, 1), rnd(-.4, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(18, 45));
  o.p.copy(v); const k = Math.random();
  o.c = k < .55 ? tmp.copy(COL.warm).multiplyScalar(.7) : k < .8 ? tmp.copy(COL.gold) : tmp.copy(COL.teal).multiplyScalar(.8); o.s = rnd(.08, .26);
});
scene.add(sky);
const dust = makePoints(500, (o) => {
  const a = Math.random() * 6.2832, r = rnd(.6, 5);
  o.p.set(Math.cos(a) * r, rnd(0, H), Math.sin(a) * r); o.c = tmp.copy(COL.gold).lerp(COL.warm, Math.random()); o.s = rnd(.03, .07);
}, .16);
scene.add(dust);

// 7) Quà treo trên cây (bấm để mở)
scene.add(new THREE.HemisphereLight(0xcffff0, 0x142a20, 1.1));
const key = new THREE.PointLight(0xffd88a, 26, 14); key.position.set(2, 4.5, 5); scene.add(key);
const gifts = (typeof CONFIG !== 'undefined' && CONFIG.gifts) || [];
const giftCols = [['#e03e52', '#ffe59c'], ['#12a58f', '#fff3c4'], ['#eaf2f6', '#e03e52'], ['#f5c86b', '#c82841']];
const giftObjs = [];
function emojiSprite(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.font = '92px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthTest: false}));
  s.scale.setScalar(.8); s.renderOrder = 10; return s;
}
const mat = (c, e = .35) => new THREE.MeshStandardMaterial({color: c, emissive: c, emissiveIntensity: e, roughness: .45, metalness: .15});
gifts.forEach((gf, i) => {
  const [bc, rc] = giftCols[i % 4];
  const g = new THREE.Group(); g.userData.index = i;
  const string = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .28, 5), new THREE.MeshBasicMaterial({color: 0xffe59c})); string.position.y = -.14; g.add(string);
  const body = new THREE.Mesh(new THREE.BoxGeometry(.5, .42, .5), mat(bc)); body.position.y = -.5; g.add(body);
  const lid = new THREE.Group(); lid.position.y = -.28;
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(.56, .1, .56), mat(bc)));
  const bow = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), mat(rc, .6)); bow.scale.y = .7; bow.position.y = .1; lid.add(bow);
  const l1 = new THREE.Mesh(new THREE.BoxGeometry(.1, .11, .57), mat(rc, .6)), l2 = new THREE.Mesh(new THREE.BoxGeometry(.57, .11, .1), mat(rc, .6));
  lid.add(l1, l2); g.add(lid);
  const v1 = new THREE.Mesh(new THREE.BoxGeometry(.1, .43, .51), mat(rc, .6)), v2 = new THREE.Mesh(new THREE.BoxGeometry(.51, .43, .1), mat(rc, .6));
  v1.position.y = v2.position.y = -.5; g.add(v1, v2);
  const h = halo(glowTex, COL.glow, 1.6, .55); h.position.y = -.45; g.add(h);
  const n = Math.max(gifts.length, 6);
  const y = .9 + ((i * .618) % 1) * (H - 2.7), a = i * 2.4 + .5, r = radiusAt(y) * .9 + .4;
  g.position.set(Math.cos(a) * r, y + .5, Math.sin(a) * r); g.rotation.y = -a + Math.PI / 2;
  g.scale.setScalar(1.35); g.userData.lid = lid; g.userData.icon = gf.icon; g.userData.halo = h;
  tree.add(g); giftObjs.push(g);
});
window.Tree3D = {
  markOpened(i) {
    const g = giftObjs[i]; if (!g || g.userData.open) return;
    g.userData.open = true; g.userData.lid.position.y += .3; g.userData.lid.rotation.z = .5;
    g.userData.halo.material.opacity = .15;
    const s = emojiSprite(g.userData.icon); s.position.set(0, -.15, .5); g.add(s);
  }
};

// Điều khiển
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.9, 0); controls.enablePan = false; controls.enableDamping = true;
controls.minPolarAngle = .95; controls.maxPolarAngle = 1.75; controls.minDistance = 7; controls.maxDistance = 18;
controls.autoRotate = true; controls.autoRotateSpeed = 1;
renderer.domElement.style.touchAction = 'pan-y';

function resize() {
  const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h); camera.aspect = w / h;
  uniforms.uScale.value = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
  const D = Math.max(10, 3.2 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
  camera.position.sub(controls.target).setLength(D).add(controls.target); camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(wrap); resize();

// Bấm vào quà
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hits = ray.intersectObjects(giftObjs, true).filter(h => h.object.userData.index === undefined || true);
  for (const hit of hits) { let o = hit.object; while (o && o.userData.index === undefined) o = o.parent; if (o) return o.userData.index; }
  return -1;
}
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; controls.autoRotate = false; });
renderer.domElement.addEventListener('pointerup', e => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { const i = pick(e); if (i >= 0 && window.onGiftClick) window.onGiftClick(i); }
  down = null; clearTimeout(resize.t); resize.t = setTimeout(() => controls.autoRotate = true, 2500);
});
renderer.domElement.addEventListener('pointermove', e => { renderer.domElement.style.cursor = pick(e) >= 0 ? 'pointer' : 'grab'; });

const clock = new THREE.Clock();
(function loop() {
  requestAnimationFrame(loop);
  const t = clock.getElapsedTime(); uniforms.uTime.value = t;
  giftObjs.forEach((g, i) => { g.rotation.z = Math.sin(t * 1.2 + i) * .05; if (!g.userData.open) g.userData.halo.material.opacity = .45 + .2 * Math.sin(t * 2 + i); });
  ornaments.forEach(o => o.scale.setScalar(.9 + .15 * Math.sin(t * 2 + o.userData.ph)));
  topStar.material.rotation = Math.sin(t * .5) * .2; topStar.scale.setScalar(2.3 + .25 * Math.sin(t * 2));
  sky.rotation.y = t * .004;
  controls.update();
  if (wrap.clientWidth) renderer.render(scene, camera);
})();
