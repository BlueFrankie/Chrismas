import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const wrap = document.getElementById('tree');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
camera.position.set(0, 4.2, 12);
const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
wrap.appendChild(renderer.domElement);

// Ánh sáng
scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x1a2a3a, 1.0));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(5, 9, 7); scene.add(sun);
const warm = new THREE.PointLight(0xffd27a, 18, 9); warm.position.set(0, 4.2, 2.2); scene.add(warm);

const tree = new THREE.Group(); scene.add(tree);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: .6, metalness: 0, ...o});

// Tuyết nền + thân cây
const snow = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.9, .3, 48), std(0xf2f8ff, {roughness: .9}));
snow.position.y = -.15; tree.add(snow);
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 1.1, 14), std(0x6b4423, {roughness: .9}));
trunk.position.y = .5; tree.add(trunk);

// Các tầng thông: [đáy y, bán kính, cao]
const tiers = [[.7, 2.5, 2.3], [1.8, 2.0, 2.1], [2.9, 1.55, 1.9], [3.9, 1.1, 1.7], [4.8, .65, 1.4]];
const greens = [0x145a32, 0x17683a, 0x1b7a43, 0x1f8a4c, 0x27a05a];
tiers.forEach(([yb, r, h], i) => {
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 22, 1), std(greens[i], {flatShading: true, roughness: .85}));
  cone.position.y = yb + h / 2; cone.rotation.y = i * .5; tree.add(cone);
  // cụm tuyết ở mép tầng
  const n = Math.round(r * 9);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * .2;
    const s = new THREE.Mesh(new THREE.SphereGeometry(.13 + Math.random() * .08, 8, 6), std(0xffffff, {roughness: 1}));
    s.scale.y = .55; s.position.set(Math.cos(a) * r * .96, yb + .06, Math.sin(a) * r * .96); tree.add(s);
  }
});
const TOP = 6.2;
const radiusAt = y => { // bán kính bao quanh tán cây tại độ cao y
  for (let i = tiers.length - 1; i >= 0; i--) {
    const [yb, r, h] = tiers[i];
    if (y >= yb && y <= yb + h) return r * (1 - (y - yb) / h);
  }
  return 0;
};
const surface = (yb, r, h, t, a, out = 0) => {
  const rad = r * (1 - t) + out;
  return new THREE.Vector3(Math.cos(a) * rad, yb + t * h, Math.sin(a) * rad);
};

// Sao trên đỉnh
const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) {
  const rr = i % 2 ? .26 : .6, a = Math.PI / 2 + i * Math.PI / 5;
  i ? starShape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : starShape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
}
const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, {depth: .18, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2}),
  std(0xffd84a, {emissive: 0xffb300, emissiveIntensity: .7, metalness: .5, roughness: .3}));
star.position.set(0, TOP + .15, -.09); tree.add(star);

// Dây kim tuyến xoắn quanh cây (vàng + bạc)
function garland(color, turns, y0, y1, extra, phase) {
  const pts = [];
  for (let i = 0; i <= 160; i++) {
    const u = i / 160, y = y0 + u * (y1 - y0), a = phase + u * turns * Math.PI * 2;
    const rad = radiusAt(y) + extra + Math.sin(u * 60) * .03;
    pts.push(new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad));
  }
  tree.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, .045, 6), std(color, {metalness: .8, roughness: .25})));
}
garland(0xffd24a, 4.2, 1.0, 5.8, .1, 0);
garland(0xe8eef5, 3.4, 1.2, 5.4, .13, 2);

// Đèn nhỏ (đứng yên, không nhấp nháy)
const lightCols = [0xff6b6b, 0xffe066, 0x74c0fc, 0x8ce99a];
for (let i = 0; i < 70; i++) {
  const u = i / 70, y = 1.1 + u * 4.5, a = u * 9 * Math.PI * 2 + 1;
  const m = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 8), new THREE.MeshBasicMaterial({color: lightCols[i % 4]}));
  m.position.set(Math.cos(a) * (radiusAt(y) + .07), y, Math.sin(a) * (radiusAt(y) + .07)); tree.add(m);
}

// Bóng trang trí, nhiều màu, có nắp vàng
const baubleCols = [0xe0405a, 0xffc93c, 0x3b8ed8, 0xc9d6e2, 0xb45fd6, 0xff8a5c];
function bauble(pos, size, color) {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(size, 20, 16), std(color, {metalness: .85, roughness: .18}));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(size * .22, size * .22, size * .3, 10), std(0xffd24a, {metalness: .8, roughness: .3}));
  cap.position.y = size * 1.05; g.add(ball, cap); g.position.copy(pos); tree.add(g);
}
for (let i = 0; i < 60; i++) {
  const [yb, r, h] = tiers[i % tiers.length];
  const p = surface(yb, r, h, .1 + Math.random() * .6, Math.random() * Math.PI * 2, .13);
  bauble(p, .1 + Math.random() * .08, baubleCols[i % baubleCols.length]);
}
// Kẹo gậy
function cane(pos, ry) {
  const g = new THREE.Group();
  const path = new THREE.CurvePath();
  path.add(new THREE.LineCurve3(new THREE.Vector3(0, -.3, 0), new THREE.Vector3(0, .15, 0)));
  path.add(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, .15, 0), new THREE.Vector3(0, .32, 0), new THREE.Vector3(.14, .3, 0)));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(path, 24, .035, 8), std(0xffffff, {roughness: .4}));
  g.add(tube);
  for (let k = 0; k < 5; k++) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .05, 8), std(0xe0405a));
    band.position.y = -.25 + k * .09; g.add(band);
  }
  g.position.copy(pos); g.rotation.y = ry; tree.add(g);
}
for (let i = 0; i < 10; i++) {
  const [yb, r, h] = tiers[i % tiers.length];
  const a = Math.random() * 6.28;
  cane(surface(yb, r, h, .15 + Math.random() * .5, a, .18), -a + Math.PI / 2);
}

// Quà dưới gốc cây (trang trí)
function box(w, h, d, c, rc) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(c)));
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w * .16, h + .01, d + .01), std(rc)), r2 = new THREE.Mesh(new THREE.BoxGeometry(w + .01, h + .01, d * .16), std(rc));
  g.add(r1, r2);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * .14, 10, 8), std(rc)); bow.position.y = h / 2 + .03; bow.scale.y = .7; g.add(bow);
  return g;
}
[[-1.9, 1.2, .8, .6, .7, 0xe0405a, 0xffe066, .3], [-1.2, 2.2, .6, .5, .6, 0x3b8ed8, 0xffffff, -.4], [1.9, 1.6, .9, .7, .8, 0xb45fd6, 0xffe066, .5], [1.3, 2.4, .5, .45, .5, 0xffc93c, 0xe0405a, 0], [.3, 3.0, .7, .55, .6, 0x2fae64, 0xffffff, .2]]
  .forEach(([x, z, w, h, d, c, rc, ry]) => { const b = box(w, h, d, c, rc); b.position.set(x, h / 2, z); b.rotation.y = ry; tree.add(b); });

// Quà treo trên cây (bấm để mở)
const gifts = (typeof CONFIG !== 'undefined' && CONFIG.gifts) || [];
const giftCols = [[0xe0405a, 0xffe066], [0x3b8ed8, 0xffffff], [0xffc93c, 0xe0405a], [0xb45fd6, 0xffe066]];
const giftObjs = [];
function emojiSprite(ch) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.font = '96px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthTest: false}));
  s.scale.setScalar(.7); s.renderOrder = 10; return s;
}
gifts.forEach((gf, i) => {
  const [bc, rc] = giftCols[i % 4];
  const g = new THREE.Group(); g.userData.index = i;
  const string = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .25, 5), std(0xfff3a0)); string.position.y = -.125; g.add(string);
  const body = new THREE.Mesh(new THREE.BoxGeometry(.5, .42, .5), std(bc)); body.position.y = -.25 - .21; g.add(body);
  const lid = new THREE.Group(); lid.position.y = -.25;
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(.56, .1, .56), std(bc)));
  const lr = new THREE.Mesh(new THREE.BoxGeometry(.1, .11, .57), std(rc)); const lr2 = new THREE.Mesh(new THREE.BoxGeometry(.57, .11, .1), std(rc));
  lid.add(lr, lr2); g.add(lid);
  const v1 = new THREE.Mesh(new THREE.BoxGeometry(.1, .43, .51), std(rc)), v2 = new THREE.Mesh(new THREE.BoxGeometry(.51, .43, .1), std(rc));
  v1.position.y = v2.position.y = -.46; g.add(v1, v2);
  const t = [.3, .42, .3, .45, .28, .4, .35, .42][i % 8], k = [0, 1, 2, 3, 4, 1, 2, 0][i % 8];
  const [yb, r, h] = tiers[k % tiers.length];
  const a = i * 2.4 + .6;
  g.position.copy(surface(yb, r, h, t, a, .32)).y += .35;
  g.rotation.y = -a + Math.PI / 2;
  g.userData.lid = lid; g.userData.icon = gf.icon; g.userData.base = g.rotation.y;
  g.scale.setScalar(1.45); tree.add(g); giftObjs.push(g);
});
window.Tree3D = {
  markOpened(i) {
    const g = giftObjs[i]; if (!g || g.userData.open) return;
    g.userData.open = true; g.userData.lid.position.y += .28; g.userData.lid.rotation.z = .5;
    const s = emojiSprite(g.userData.icon); s.position.set(0, -.2, .45); g.add(s);
  }
};

// Điều khiển: kéo để xoay, tự xoay chậm
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 3.1, 0); controls.enablePan = false; controls.enableDamping = true;
controls.minPolarAngle = .9; controls.maxPolarAngle = 1.75; controls.minDistance = 7; controls.maxDistance = 17;
controls.autoRotate = true; controls.autoRotateSpeed = 1.2;
renderer.domElement.style.touchAction = 'pan-y';

function resize() {
  const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h); camera.aspect = w / h;
  const D = Math.max(11, 3.9 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
  camera.position.sub(controls.target).setLength(D).add(controls.target); camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(wrap); resize();

// Bấm vào quà
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let down = null;
function pick(e) {
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(giftObjs, true)[0]; if (!hit) return -1;
  let o = hit.object; while (o && o.userData.index === undefined) o = o.parent; return o ? o.userData.index : -1;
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
  const t = clock.getElapsedTime();
  giftObjs.forEach((g, i) => g.rotation.z = Math.sin(t * 1.3 + i) * .06);
  star.rotation.y = Math.sin(t * .8) * .35;
  controls.update();
  if (wrap.clientWidth) renderer.render(scene, camera);
})();
