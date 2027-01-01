// 棋子與特效：落子、粒子、閃電、連線、勝利演出
import * as THREE from 'three';
import { scene, renderer, onTick, tween, wait, ease, shake, time, calm, winAt } from './core.js';
import { ripple, radial, king, crownMesh } from './world.js';
import { sfx } from './audio.js';
const V = THREE.Vector3;
export const xz = (c) => [(c % 15) - 7, Math.floor(c / 15) - 7];
const GEO = new THREE.SphereGeometry(0.46, 30, 18); GEO.scale(1, 0.43, 1); const Y0 = 0.2;
const MAT = [
  new THREE.MeshPhysicalMaterial({ color: 0x0a090c, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.9, emissive: 0xff4a10, emissiveIntensity: 0 }),
  new THREE.MeshPhysicalMaterial({ color: 0xf3e8d3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0x38ffb8, emissiveIntensity: 0 }),
];
const TINT = [new THREE.Color(3.2, 0.85, 0.16), new THREE.Color(0.55, 3, 2), new THREE.Color(3, 1.9, 0.55)];
export const stones = new Map(); // cell -> {mesh, side, n}
const root = new THREE.Group(); scene.add(root);
// 盤上棋子用 InstancedMesh：每色一次繪製。mesh 只是帶位置與發光值的代理物件，動畫程式照常操作
const live = new Set(), inst = MAT.map((m) => {
  const mat = m.clone(), im = new THREE.InstancedMesh(GEO.clone(), mat, 240), em = new THREE.InstancedBufferAttribute(new Float32Array(240), 1); mat.emissiveIntensity = 1;
  mat.onBeforeCompile = (h) => { h.vertexShader = 'attribute float em; varying float vEm;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvEm=em;'); h.fragmentShader = 'varying float vEm;\n' + h.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vEm;'); };
  em.setUsage(THREE.DynamicDrawUsage); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.geometry.setAttribute('em', em); im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.count = 0; scene.add(im); return im;
});
onTick(() => { const n = [0, 0]; for (const s of live) { const i = n[s.side]++, o = inst[s.side]; s.mesh.updateMatrix(); o.setMatrixAt(i, s.mesh.matrix); o.geometry.attributes.em.array[i] = s.mesh.material.emissiveIntensity; } inst.forEach((o, i) => { o.count = n[i]; o.visible = n[i] > 0; o.instanceMatrix.needsUpdate = o.geometry.attributes.em.needsUpdate = true; }); });

// ── 粒子池 ──
const PN = 3200, P = { k: new Float32Array(PN), r: new Float32Array(PN), d: new Float32Array(PN), cool: new Float32Array(PN), pos: new Float32Array(PN * 3), col: new Float32Array(PN * 3), a: new Float32Array(PN), s: new Float32Array(PN), v: new Float32Array(PN * 3), life: new Float32Array(PN), max: new Float32Array(PN).fill(1), g: new Float32Array(PN), sz: new Float32Array(PN), i: 0 };
const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P.pos, 3)); pg.setAttribute('col', new THREE.BufferAttribute(P.col, 3)); pg.setAttribute('a', new THREE.BufferAttribute(P.a, 1)); pg.setAttribute('s', new THREE.BufferAttribute(P.s, 1)); pg.setAttribute('k', new THREE.BufferAttribute(P.k, 1)); pg.setAttribute('r', new THREE.BufferAttribute(P.r, 1));
const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } },
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // 發光但帶一點遮蓋力，亮木色上顏色才不會洗白
  vertexShader: 'uniform float h; attribute vec3 col; attribute float a,s,k,r; varying vec4 c; varying vec2 q; void main(){ c=vec4(col,a); q=vec2(k,r); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(260.,s*h*projectionMatrix[1][1]*.6/-m.z); }',
  fragmentShader: // 形狀 k：0 光點、1 火星、2 冰晶碎片、3 花瓣；r 為旋轉角
  `varying vec4 c; varying vec2 q; void main(){ vec2 p=(gl_PointCoord-.5)*2.; float s=sin(q.y),o=cos(q.y); vec2 v=mat2(o,s,-s,o)*p; float k;
    if(q.x<.5) k=pow(max(0.,1.-length(p)),1.8);
    else if(q.x<1.5) k=max(0.,1.-length(p))*min(3.,.09/(abs(v.x*v.y)*6.+.03));
    else if(q.x<2.5){ float d=abs(v.x)*2.4+abs(v.y); k=smoothstep(1.,.86,d)*(v.x>0.?.55:1.)+smoothstep(.12,.0,abs(d-.92))*.8; }
    else { float d=length(vec2(v.x*2.,v.y+v.x*v.x*1.2)); k=smoothstep(1.,.55,d)*(.55+.45*v.y); }
    gl_FragColor=vec4(c.rgb*k*c.a,min(1.,k)*c.a*.7); }` }));
pts.frustumCulled = false; scene.add(pts);
/** shape 形狀、drag 空氣阻力、cool 隨時間由黃轉紅（火焰） */
export function emit(x, y, z, vx, vy, vz, col, size, life, grav = 9, shape = 0, drag = 0, cool = 0) {
  P.fresh = true; const i = P.i++ % PN, j = i * 3; P.pos[j] = x; P.pos[j + 1] = y; P.pos[j + 2] = z; P.v[j] = vx; P.v[j + 1] = vy; P.v[j + 2] = vz; P.col[j] = col.r; P.col[j + 1] = col.g; P.col[j + 2] = col.b; P.life[i] = P.max[i] = life; P.g[i] = grav; P.sz[i] = size; P.k[i] = shape; P.r[i] = Math.random() * 6.28; P.d[i] = drag; P.cool[i] = cool;
}
onTick((dt) => {
  let alive = 0; if (!pts.visible && !P.fresh) return; P.fresh = false;
  for (let i = 0; i < PN; i++) { if (P.life[i] <= 0) { P.a[i] = 0; continue; } alive++; const j = i * 3; P.life[i] -= dt; P.v[j + 1] -= P.g[i] * dt; if (P.k[i] > 1) P.r[i] += (i & 1 ? 5 : -5) * dt; if (P.d[i]) { const f = Math.exp(-P.d[i] * dt); P.v[j] *= f; P.v[j + 1] *= f; P.v[j + 2] *= f; } if (P.cool[i]) { P.col[j + 1] *= 1 - Math.min(1, 2.6 * dt); P.col[j + 2] *= 1 - Math.min(1, 5 * dt); }
    for (let k = 0; k < 3; k++) P.pos[j + k] += P.v[j + k] * dt; if (P.pos[j + 1] < 0.05 && P.g[i] > 0 && Math.abs(P.pos[j]) < 8.7 && Math.abs(P.pos[j + 2]) < 8.7) { P.pos[j + 1] = 0.05; P.v[j + 1] *= -0.45; P.v[j] *= 0.7; P.v[j + 2] *= 0.7; }
    const k = Math.max(0, P.life[i] / P.max[i]); P.a[i] = k; P.s[i] = P.sz[i] * (0.4 + k * 0.6); }
  pts.visible = alive > 0; pts.material.uniforms.h.value = renderer.domElement.height; for (const n of ['position', 'a', 's', 'col', 'k', 'r']) pg.attributes[n].needsUpdate = true;
});
export function burst(x, y, z, n, col, sp, size = 0.13, shape = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = sp * (0.3 + Math.random()); emit(x, y, z, Math.cos(a) * s, 1.5 + Math.random() * sp * 1.1, Math.sin(a) * s, col, size * (0.5 + Math.random()), 0.5 + Math.random() * 0.8, 9, shape); } }

// ── 瞬時特效 ──
export const add = (o) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });
const flash = new THREE.PointLight(0xffffff, 0, 12, 1.6); scene.add(flash);
/** 短暫打亮周圍棋盤 */
export function glint(x, z, col, power) { flash.color.copy(col).multiplyScalar(0.3); flash.position.set(x, 1.4, z); tween(0.5, (k) => (flash.intensity = (1 - k) * power)); }
export function temp(geo, mat, x, y, z, dur, fn) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); return tween(dur, (k, r) => fn(m, k, r), ease.out).then(() => { scene.remove(m); geo.dispose(); mat.dispose(); }); }
export function shock(x, z, col, size) {
  temp(new THREE.RingGeometry(0.86, 1, 64), new THREE.MeshBasicMaterial(add({ color: col })), x, 0.06, z, 0.6, (m, k) => { m.rotation.x = -Math.PI / 2; m.scale.setScalar(0.4 + k * size); m.material.opacity = (1 - k) * 0.9; });
  temp(new THREE.CylinderGeometry(0.42, 0.42, 9, 24, 1, true), new THREE.MeshBasicMaterial(add({ color: col, alphaMap: beamTex() })), x, 4.5, z, 0.7, (m, k) => { m.scale.set(1 - k * 0.92, 1, 1 - k * 0.92); m.material.opacity = (1 - k) * 0.32; });
}
let _bt; function beamTex() { if (_bt) return _bt; const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, '#000'); g.addColorStop(1, '#fff'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); return (_bt = new THREE.CanvasTexture(c)); }
export function bolt(a, b, col, dur = 0.7, r = 0.045) {
  const mat = new THREE.MeshBasicMaterial(add({ color: col })), m = new THREE.Mesh(new THREE.BufferGeometry(), mat); scene.add(m); let n = -1;
  const len = a.distanceTo(b), seg = Math.max(5, Math.round(len * 2.4));
  return tween(dur, (_, k) => {
    const f = Math.floor(k * dur * 22); if (f !== n) { n = f; const p = []; for (let i = 0; i <= seg; i++) { const q = a.clone().lerp(b, i / seg); if (i && i < seg) q.add(new V((Math.random() - 0.5) * 0.45, Math.random() * 0.45, (Math.random() - 0.5) * 0.45)); p.push(q); } m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'catmullrom', 0.1), seg * 3, r * (1 - k * 0.6), 5); }
    mat.opacity = 1 - k * k;
  }, ease.lin).then(() => { scene.remove(m); m.geometry.dispose(); mat.dispose(); });
}

// ── 手數標籤 ──
const numTex = new Map();
function label(n, side) {
  const key = n + '|' + side; if (!numTex.has(key)) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = side ? '#23110f' : '#fbeccb'; x.font = `${n > 99 ? 54 : 68}px Lubri, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; numTex.set(key, t); }
  const m = new THREE.Mesh(LG, new THREE.MeshBasicMaterial({ map: numTex.get(key), transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.21; return m;
}
const LG = new THREE.PlaneGeometry(0.72, 0.72);
let numbers = false;
export function showNumbers(v) { numbers = v; for (const s of stones.values()) if (s.lab) s.lab.visible = v; }

function make(c, side, n) {
  const m = new THREE.Object3D(); m.material = { emissiveIntensity: 0 }; const [x, z] = xz(c); m.position.set(x, Y0, z); root.add(m);
  const s = { mesh: m, side, n, x, z }; if (n) { s.lab = label(n, side); s.lab.visible = numbers; m.add(s.lab); } live.add(s); stones.set(c, s); return s;
}
// 最後一手標記
const mark = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.19, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 0.2), transparent: true, depthWrite: false })); mark.rotation.x = -Math.PI / 2; mark.visible = false; scene.add(mark);
export function setMark(c) { mark.visible = c >= 0 && !numbers; if (c >= 0) { const [x, z] = xz(c); mark.position.set(x, 0.41, z); } }

/** 落子：from 為起點；power 1~3 依棋型威力放大；hit 在觸盤瞬間呼叫，用來播放事件特效 */
export async function drop(c, side, n, { from, power = 1, hit, tint, light = false } = {}) {
  const s = make(c, side, n), m = s.mesh, { x, z } = s, trail = TINT[side], col = tint || trail; mark.visible = false;
  if (light) { await tween(0.22, (k) => { m.position.y = Y0 + (1 - k) * 2.2; }, ease.in); ripple(x, z, side, 0.5); sfx.stone(side, 0.5); return s; }
  const a = from || new V(x * 0.6, 9, z + 5), b = new V(x, Y0, z), h = from ? 5.5 : 2.5;
  sfx.whoosh();
  await tween(from ? 0.5 : 0.4, (k) => {
    m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * h * (1 - k * 0.45);
    m.rotation.set((1 - k) * 13, 0, (1 - k) * 7); m.scale.setScalar(1 + (1 - k) * 0.5);
    for (let i = 0; i < 4; i++) emit(m.position.x + (Math.random() - 0.5) * 0.3, m.position.y, m.position.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5), Math.random(), (Math.random() - 0.5), trail, 0.16, 0.45, 0);
  }, (t) => t * t * (0.6 + 0.4 * t));
  if (stones.get(c) !== s) return s;
  m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.position.copy(b);
  sfx.stone(side, power); shake(0.28 + power * 0.14); ripple(x, z, side, power); shock(x, z, col, 1.6 + power * 1.2); burst(x, 0.25, z, 26 + power * 26, col, 2.6 + power);
  const L = flash; L.color.copy(col).multiplyScalar(0.35); L.position.set(x, 1.2, z); tween(0.55, (k) => (L.intensity = (1 - k) * 16 * (0.7 + power * 0.3)));
  tween(0.7, (k) => (m.material.emissiveIntensity = (1 - k) * 1.8));
  tween(0.28, (k) => m.scale.set(1 + Math.sin(k * Math.PI) * 0.14, 1 - Math.sin(k * Math.PI) * 0.3, 1 + Math.sin(k * Math.PI) * 0.14), ease.lin);
  // 衝擊波掃過時，鄰近棋子被震起
  if (!calm) for (const o of stones.values()) if (o !== s) { const d = Math.hypot(o.x - x, o.z - z); if (d < 7) { const amp = (0.42 * power) / (0.6 + d); tween(0.34, (k) => { o.mesh.position.y = Y0 + Math.sin(k * Math.PI) * amp; o.mesh.rotation.x = Math.sin(k * Math.PI * 2) * amp * 0.5; }, ease.lin, d / 9); } }
  hit?.(s);
  await wait(0.22); return s;
}
export const sameAt = (x, z, side) => { if (Math.abs(x) > 7 || Math.abs(z) > 7) return null; const s = stones.get((z + 7) * 15 + x + 7); return s && s.side === side ? s : null; };

export function lift(c) { const s = stones.get(c); if (!s) return; stones.delete(c); mark.visible = false; const x0 = s.x; tween(0.4, (k) => { s.mesh.position.set(x0, Y0 + k * 5, s.z); s.mesh.rotation.x = k * 6; s.mesh.scale.setScalar(1 - k); }, ease.in).then(() => dispose(s)); burst(s.x, 0.3, s.z, 14, TINT[2], 1.4, 0.09); }
function dispose(s) { live.delete(s); root.remove(s.mesh); s.lab?.material.dispose(); }
/** 清盤：棋子被龍捲風捲走 */
export function sweep(fast) {
  const list = [...stones.values()]; stones.clear(); mark.visible = false; ghost(-1); hint(-1); clearPv(); restoreCrown();
  if (fast || !list.length) { list.forEach(dispose); return Promise.resolve(); }
  sfx.whoosh(); return Promise.all(list.map((s) => { const r = Math.hypot(s.x, s.z), a = Math.atan2(s.z, s.x); return tween(0.85, (k) => { const R = r * (1 - k * 0.7), q = a + k * 5; s.mesh.position.set(Math.cos(q) * R, Y0 + k * k * 11, Math.sin(q) * R); s.mesh.rotation.set(k * 9, k * 4, 0); s.mesh.scale.setScalar(1 - k * 0.8); }, ease.in, r * 0.03).then(() => dispose(s)); }));
}
/** 直接擺出盤面（評析用），回傳是否只多一手 */
export function setBoard(moves, n) {
  for (const [c, s] of stones) { const i = moves.indexOf(c); if (i < 0 || i >= n) { stones.delete(c); dispose(s); } else { s.mesh.position.set(s.x, Y0, s.z); s.mesh.rotation.set(0, 0, 0); s.mesh.material.emissiveIntensity = 0; s.mesh.scale.setScalar(1); } }
  for (let i = 0; i < n; i++) if (!stones.has(moves[i])) { if (i === n - 1) drop(moves[i], i & 1, i + 1, { light: true }); else make(moves[i], i & 1, i + 1); }
  setMark(n ? moves[n - 1] : -1);
}

// ── 預覽、提示、推演 ──
const gm = [0, 1].map((s) => { const m = new THREE.Mesh(GEO, MAT[s].clone()); m.material.transparent = true; m.material.opacity = 0.55; m.visible = false; scene.add(m); return m; });
export function ghost(c, side = 0) { gm.forEach((m, i) => { m.visible = c >= 0 && i === side; if (m.visible) { const [x, z] = xz(c); m.position.set(x, Y0 + 0.12, z); } }); }
const hr = new THREE.Group(); hr.visible = false; scene.add(hr);
for (const [r, w] of [[0.4, 0.07], [0.58, 0.03]]) { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 48), new THREE.MeshBasicMaterial(add({ color: TINT[2] }))); m.rotation.x = -Math.PI / 2; hr.add(m); }
onTick((dt, t) => { if (hr.visible) hr.scale.setScalar(1 + Math.sin(t * 5) * 0.09); gm.forEach((m) => m.visible && (m.position.y = Y0 + 0.14 + Math.sin(t * 4) * 0.05)); });
export function hint(c) { hr.visible = c >= 0; if (c >= 0) { const [x, z] = xz(c); hr.position.set(x, 0.07, z); } }
let pv = []; let pvId = 0;
export function clearPv() { pvId++; pv.forEach((m) => { scene.remove(m); m.material.dispose(); }); pv = []; }
export async function showPv(cells, side) {
  clearPv(); const id = pvId;
  for (let i = 0; i < cells.length; i++) { if (id !== pvId) return; const s = (side + i) & 1, m = new THREE.Mesh(GEO, MAT[s].clone()); m.material.transparent = true; m.material.opacity = 0.72; const [x, z] = xz(cells[i]); m.position.set(x, Y0, z); m.add(label(i + 1, s)); scene.add(m); pv.push(m); sfx.stone(s, 0.4); ripple(x, z, 2, 0.5); await tween(0.38, (k) => m.scale.setScalar(Math.max(0.01, k)), ease.back); }
}

// ── 勝利演出 ──
let stolen = null;
export function restoreCrown() { if (stolen) { scene.remove(stolen); stolen = null; } if (king.crown) king.crown.visible = true; }
export async function victory(line, side, stealCrown, good = stealCrown) {
  const S = line.map((c) => stones.get(c)), mid = S[Math.floor(S.length / 2)], col = TINT[side]; mark.visible = false; winAt.set(mid.x, 0, mid.z);
  if (!calm) time.scale = 0.3; await wait(0.45, true); time.scale = 1; sfx.win(!!good);
  for (let i = 0; i < S.length; i++) {
    if (stones.get(line[0]) !== S[0]) return; // 已換到別的盤面
    const s = S[i]; ripple(s.x, s.z, side, 3); shock(s.x, s.z, col, 3.5); burst(s.x, 0.4, s.z, 50, col, 3.6); shake(0.3); sfx.zap();
    if (i) bolt(new V(S[i - 1].x, 1.3, S[i - 1].z), new V(s.x, 1.3, s.z), col, 1.6, 0.07);
    tween(0.6, (k) => { s.mesh.position.y = Y0 + k * 1.0; s.mesh.material.emissiveIntensity = k * 0.55; }, ease.back); await wait(0.15);
  }
  const live = () => stones.get(line[0]) === S[0];
  const stop = onTick((dt, t) => { if (!live()) return stop(); S.forEach((s, i) => { s.mesh.position.y = Y0 + 1 + Math.sin(t * 2.4 + i * 0.6) * 0.14; s.mesh.rotation.y += dt; s.mesh.material.emissiveIntensity = 0.5 + Math.sin(t * 2.4 + i * 0.6) * 0.15; if (Math.random() < dt * 7) emit(s.x + (Math.random() - 0.5) * 0.7, 0.4, s.z + (Math.random() - 0.5) * 0.7, 0, 1.4 + Math.random(), 0, col, 0.13, 1.3, -0.4); }); });
  if (stealCrown) { // 玩家獲勝：王冠從機靈王頭上飛到勝利之子
    const c = crownMesh(), a = king.crown.getWorldPosition(new V()); c.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); if (m.material.metalness > 0.5) { m.material.emissive = new THREE.Color(0xffa028); m.material.emissiveIntensity = 1.1; } } }); // 縮小後環境反射不足，自己帶一點金光
    king.crown.visible = false; stolen = c; scene.add(c);
    tween(1.4, (k) => { c.position.lerpVectors(a, new V(mid.x, 1.55, mid.z), k); c.position.y += Math.sin(k * Math.PI) * 6; c.rotation.y = k * 14; c.scale.setScalar(1 - k * 0.5); if (Math.random() < 0.8) emit(c.position.x + (Math.random() - 0.5), c.position.y + 0.3, c.position.z, 0, 0.3, 0, TINT[2], 0.16, 0.6, 1, 1); }, ease.io).then(() => { if (stolen !== c) return; burst(mid.x, 2, mid.z, 120, TINT[2], 4.5, 0.16); shake(0.5); sfx.stone(1, 3); const st = onTick(() => { if (stolen !== c) return st(); c.position.y = mid.mesh.position.y + 0.22; c.rotation.y += 0.01; }); });
  }
  fireworks(live);
}
async function fireworks(live) { for (let i = 0; i < 7 && live(); i++) { const x = (Math.random() - 0.5) * 16, y = 6 + Math.random() * 4, z = -6 - Math.random() * 6, c = TINT[i % 3]; for (let k = 0; k < 90; k++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), s = 4 + Math.random(); emit(x, y, z, Math.cos(a) * r * s, u * s, Math.sin(a) * r * s, c, 0.17, 1.2 + Math.random() * 0.5, 2.5); } sfx.boom(); await wait(0.42); } }
