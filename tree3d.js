import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/meshopt_decoder.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

// 🎄 Cây thông 3D: cành lá kim + quả cầu kim loại + sao + vòng quà + quà treo (bấm để mở)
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
renderer.localClippingEnabled = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
wrap.appendChild(renderer.domElement);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; // phản chiếu cho kim loại

const TREE_ENV = .55, TREE_TINT = .78, TREE_SAT = 1.55;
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
// ===== Cây thông: mô hình 3D (.glb) =====
let radiusAt = y => R * Math.max(0, 1 - y / H); // bán kính tán cây theo độ cao (sẽ đo lại từ mô hình sau khi tải)
let modelReady = false; const statusEl = document.getElementById('treeStatus');
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('assets/christmas-tree.glb?v=11', gltf => {
  const model = gltf.scene;
  let box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
  model.scale.multiplyScalar(H / size.y); model.updateMatrixWorld(true);
  box.setFromObject(model); model.position.y -= box.min.y; model.updateMatrixWorld(true);
  // lấy toạ độ đỉnh trong hệ thế giới
  const pts = []; const v = new THREE.Vector3();
  model.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.envMapIntensity = TREE_ENV; m.color.setScalar(TREE_TINT); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if (diffuseColor.g > diffuseColor.r*1.15 && diffuseColor.g > diffuseColor.b*1.2) discard;\n float lum = dot(diffuseColor.rgb, vec3(.299,.587,.114)); diffuseColor.rgb = clamp(mix(vec3(lum), diffuseColor.rgb, TREE_SAT), 0., 1.);'.replace('TREE_SAT', TREE_SAT.toFixed(2))); }; });
    const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i += 2) pts.push(v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld).clone()); });
  // căn thân cây vào trục giữa (dựa vào tâm của phần giữa cây)
  let cx = 0, cz = 0, n = 0; for (const p of pts) if (p.y > H * .4 && p.y < H * .75) { cx += p.x; cz += p.z; n++; }
  if (n) { model.position.x -= cx / n; model.position.z -= cz / n; for (const p of pts) { p.x -= cx / n; p.z -= cz / n; } }
  // đo hình dáng tán: bán kính (phân vị 92%) theo từng dải độ cao
  const bins = 48, arr = Array.from({length: bins}, () => []);
  for (const p of pts) { const b = Math.min(bins - 1, Math.max(0, Math.floor(p.y / H * bins))); arr[b].push(Math.hypot(p.x, p.z)); }
  const prof = arr.map(a => { if (a.length < 8) return 0; a.sort((x, y) => x - y); return a[Math.floor(a.length * .92)]; });
  for (let i = prof.length - 2; i >= 0; i--) if (!prof[i]) prof[i] = prof[i + 1];
  for (let i = 1; i < prof.length; i++) prof[i] = Math.min(prof[i], prof[i - 1] || prof[i]); // giữ dạng thu hẹp dần lên đỉnh
  radiusAt = y => { const f = Math.min(bins - 1.001, Math.max(0, y / H * bins - .5)), i = Math.floor(f); return prof[i] + (prof[i + 1] - prof[i]) * (f - i); };
  addDetail(model); tree.add(model); modelReady = true; layoutGifts(); statusEl && statusEl.classList.add('hide');
}, ev => { if (statusEl) statusEl.textContent = 'Đang tải cây thông… ' + Math.min(99, Math.round(ev.loaded / (ev.total || 31208184) * 100)) + '%'; },
err => { console.warn('Không tải được cây 3D:', err); if (statusEl) { statusEl.classList.add('err'); statusEl.textContent = 'Không tải được cây 3D (' + ((err && err.message) || 'lỗi mạng') + '). Hãy tải lại trang.'; } layoutGifts(); });


// ===== Chi tiết thêm: lá kim, sao 3D, đèn LED =====
const STAR_Y = 6.45; // phần trên mức này của mô hình gốc (sao cũ) bị cắt, thay bằng sao mới
function addDetail(model) {
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), STAR_Y);
  model.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.clippingPlanes = [clip]; }); });
  // mặt nạ màu xanh lấy từ texture để chỉ mọc lá kim trên cành (không mọc lên bóng/quà)
  let mask = null, tw = 0, th = 0;
  model.traverse(o => { const im = o.isMesh && o.material.map && o.material.map.image; if (im && !mask) {
    tw = th = 512; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0, 512, 512); mask = x.getImageData(0, 0, 512, 512).data; } });
  // một cụm lá kim: nhiều kim mảnh xoè hình nan quạt
  const pos = [], NE = 9;
  for (let k = 0; k < NE; k++) {
    const a = k / NE * 6.2832 + rnd(-.2, .2), tl = .5 + .5 * ((k * 7) % 5) / 4, len = .11 + .06 * tl, spread = .55 + .5 * tl;
    const dx = Math.cos(a) * spread, dz = Math.sin(a) * spread, dy = 1, w = .006;
    const bx = (k % 3 - 1) * .01, by = .02 * (k % 4);
    pos.push(bx - w, by, 0, bx + w, by, 0, bx + dx * len, by + dy * len, dz * len);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .6, metalness: 0, side: THREE.DoubleSide});
  const cands = [], v = new THREE.Vector3(), nrm = new THREE.Vector3(), nm = new THREE.Matrix3();
  model.traverse(o => { if (!o.isMesh || !mask) return;
    const pa = o.geometry.attributes.position, na = o.geometry.attributes.normal, ua = o.geometry.attributes.uv; if (!na || !ua) return;
    nm.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < pa.count; i += 2) {
      v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); if (v.y < .5 || v.y > STAR_Y - .15) continue;
      const px = Math.min(tw - 1, Math.floor((ua.getX(i) % 1 + 1) % 1 * tw)), py = Math.min(th - 1, Math.floor((1 - (ua.getY(i) % 1 + 1) % 1) * th)), j = (py * tw + px) * 4;
      const r = mask[j], gg = mask[j + 1], b = mask[j + 2]; if (!(gg > r * 1.15 && gg > b * 1.2)) continue;
      nrm.fromBufferAttribute(na, i).applyMatrix3(nm).normalize();
      cands.push([v.x, v.y, v.z, nrm.x, nrm.y, nrm.z]);
    } });
  const N = Math.min(26000, cands.length);
  const im = new THREE.InstancedMesh(g, mat, N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const c = cands[(Math.random() * cands.length) | 0];
    nrm.set(c[3] + rnd(-.35, .35), c[4] + .3, c[5] + rnd(-.35, .35)).normalize(); // hơi chếch lên như lá thật
    q.setFromUnitVectors(up, nrm); sc.setScalar(rnd(.7, 1.15));
    m4.compose(v.set(c[0], c[1], c[2]), q, sc); im.setMatrixAt(i, m4);
    im.setColorAt(i, col.setHSL(rnd(.3, .38), rnd(.55, .7), rnd(.035, .1)));
  }
  im.castShadow = false; im.frustumCulled = false; tree.add(im);
  im.matrixAutoUpdate = true;
  addStar(); addLEDs();
}
function addStar() {
  const sh = new THREE.Shape(), n = 5, ro = .62, ri = .27;
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, r = i % 2 ? ri : ro; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {depth: .16, bevelEnabled: true, bevelThickness: .09, bevelSize: .06, bevelSegments: 3}); geo.translate(0, 0, -.08);
  const star = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: 0xf2b630, metalness: .9, roughness: .28, emissive: 0xc88a10, emissiveIntensity: .35}));
  star.position.y = STAR_Y + .55; star.castShadow = true;
  const stem = new THREE.Mesh(new THREE.ConeGeometry(.09, .6, 8), star.material); stem.position.y = STAR_Y + .05;
  const gl = halo(starTex, C('#ffd27a'), 2.6, .6); gl.position.y = STAR_Y + .55;
  const g = new THREE.Group(); g.add(star, stem, gl); tree.add(g);
  starObj = star;
}
let starObj = null;
function addLEDs() {
  const cols = ['#fff1c8', '#ffd27a', '#ff5a4d', '#fff1c8', '#ffe9a8'];
  const pts = []; const turns = 7, steps = 900;
  for (let i = 0; i < steps; i++) {
    const t = i / steps, y = .9 + t * (STAR_Y - 1.3), a = t * turns * 6.2832, swag = Math.abs(Math.sin(a / 2)) * .25;
    const r = radiusAt(y) * .98 + .12; pts.push([Math.cos(a) * r, y - swag, Math.sin(a) * r]);
  }
  tree.add(makePoints(pts.length, (o, i) => { const p = pts[i]; o.p.set(p[0], p[1], p[2]); o.c = tmp.copy(C(cols[i % cols.length])).multiplyScalar(1.4); o.s = (i % 3 === 0) ? .2 : .13; }));
  // dây đèn
  const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({color: 0xc9a14a, transparent: true, opacity: .55})); tree.add(wire);
}

// Ánh sáng nền
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a1a22, .35));
const sunL = new THREE.DirectionalLight(0xfff0e0, 1.25); sunL.position.set(4, 9, 6); sunL.castShadow = true;
sunL.shadow.mapSize.set(1024, 1024); Object.assign(sunL.shadow.camera, {left: -5.5, right: 5.5, top: 9, bottom: -2, near: .5, far: 28}); sunL.shadow.bias = -.0008; sunL.shadow.normalBias = .03; scene.add(sunL);
const rim = new THREE.DirectionalLight(0x7fb0ff, .9); rim.position.set(-6, 5, -7); scene.add(rim);
// nền tuyết nhận bóng của cây
{
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, 'rgba(170,190,220,.9)'); g.addColorStop(.55, 'rgba(120,140,175,.55)'); g.addColorStop(1, 'rgba(60,80,120,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const snow = new THREE.Mesh(new THREE.CircleGeometry(4.6, 64), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false}));
  snow.rotation.x = -Math.PI / 2; snow.position.y = .005; scene.add(snow);
  const shadowPlane = new THREE.Mesh(new THREE.CircleGeometry(4.6, 48), new THREE.ShadowMaterial({opacity: .55}));
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.y = .02; shadowPlane.receiveShadow = true; scene.add(shadowPlane);
}
const warmL = new THREE.PointLight(C('#ffd9a0'), 5, 14); warmL.position.set(0, 4, 5); scene.add(warmL);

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
function layoutGifts() {
const order = gifts.map((g, i) => ['gift', i]);
const N = order.length, gcd = (a, b) => b ? gcd(b, a % b) : a;
let stepL = Math.max(1, Math.round(N * .38)); while (gcd(stepL, N) !== 1) stepL++;
order.forEach(([kind, i], k) => {
  const g = makeGift(gifts[i], i);
  // góc chia đều quanh cây; độ cao so le để hai món cạnh nhau không chồng lên nhau
  const level = (k * stepL) % N / Math.max(1, N - 1);
  const y = 2.3 + level * (H - 4.1), a = (k / N) * 6.2832 + .4, r = radiusAt(y) * .85 + .55;
  g.position.set(Math.cos(a) * r, y, Math.sin(a) * r); g.rotation.y = -a + Math.PI / 2;
  g.userData.base = g.position.clone(); g.userData.dir = new THREE.Vector3(Math.cos(a), rnd(-.2, .5), Math.sin(a)).multiplyScalar(rnd(1.2, 2.2)); g.userData.ph = k;
  tree.add(g); hung.push(g); clickables.push(g);
});
}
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
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; controls.autoRotate = false; });
renderer.domElement.addEventListener('pointerup', e => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) {
    const u = pick(e);
    if (u) window.onGiftClick?.(u.index);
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
  ring.rotation.z = t * .1; if (starObj) starObj.rotation.y = Math.sin(t * .8) * .5;
  sky.rotation.y = t * .004;
  controls.update();
  if (wrap.clientWidth) renderer.render(scene, camera);
})();
