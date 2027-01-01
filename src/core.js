// 渲染核心：相機運鏡、補間、後製
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { ScenePass, CinemaPass } from './post.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ease = {
  lin: (t) => t, in: (t) => t * t * t, out: (t) => 1 - (1 - t) ** 3, io: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  bounce: (t) => { const n = 7.56, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984; },
};
const tweens = new Set(), ticks = new Set();
export const time = { now: 0, scale: 1 };
export function tween(dur, fn, e = ease.out, delay = 0, real = false) {
  return new Promise((done) => tweens.add({ t: -delay, dur, fn, e, done, real }));
}
export const wait = (s, real) => tween(s, () => {}, ease.lin, 0, real);
export const onTick = (f) => { ticks.add(f); return () => ticks.delete(f); };

export const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(34, 1, 1, 300);
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.34;

export const composer = new EffectComposer(renderer);
renderer.shadowMap.autoUpdate = false;
export const scenePass = new ScenePass(scene, camera), cinema = new CinemaPass();
composer.addPass(scenePass);
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.5, 1.25);
{ const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); } // 泛光本來就模糊，半解析度即可
composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(cinema);

let quality = Math.min(devicePixelRatio || 1, 1.75);
export const view = { w: 1, h: 1, covered: false };

// 鏡頭：指定要框住的點與畫面上的安全矩形，自動解出距離與偏移
const V = THREE.Vector3;
const box = (x, y0, y1, z0, z1) => [-x, x].flatMap((a) => [y0, y1].flatMap((b) => [z0, z1].map((c) => new V(a, b, c))));
const BOARD = box(8.7, 0, 0, -8.7, 8.7), KING = box(2.6, -1.2, 5.6, -11, -11);
const px = (l, t, r, b) => ({ l: (l / view.w) * 2 - 1, r: 1 - (r / view.w) * 2, t: 1 - (t / view.h) * 2, b: (b / view.h) * 2 - 1 });
const wide = () => view.w > 860 && view.w > view.h;
const shots = {
  load: () => ({ dir: [0.1, 0.35, 1], tgt: [0, 2, -11], pts: KING, r: px(0, view.h * 0.3, 0, view.h * 0.3) }),
  menu: () => wide()
    ? { dir: [0.28, 0.2, 1], tgt: [0, 2, -11], pts: KING, r: px(view.w * 0.5, view.h * 0.16, view.w * 0.06, view.h * 0.2) }
    : { dir: [0.12, 0.2, 1], tgt: [0, 2, -11], pts: KING, r: px(20, view.h * 0.19, 20, Math.max(372, view.h * 0.55)) },
  game: () => ({ dir: [0, 1.35, 1], tgt: [0, 0, 0], pts: [...BOARD, new V(0, 4.6, -11)], r: wide() ? px(12, 56, 12, 158) : px(10, 60, 10, 176) }),
  learn: () => ({ dir: [0, 1.35, 1], tgt: [0, 0, 0], pts: [...BOARD, new V(0, 4.6, -11)], r: wide() ? px(Math.max(6 * view.w / 100, 56) + Math.min(430, view.w * 0.4) + 14, 46, 34, 40) : px(10, 70, 10, 300) }),
  duo: () => ({ dir: [0.1, 0.24, 1], tgt: [0, 1, -11], pts: box(6.1, -1.6, 4.4, -11, -11), r: wide() ? px(view.w * 0.44, view.h * 0.16, view.w * 0.04, view.h * 0.2) : px(14, 70, 14, Math.max(400, view.h * 0.52)) }),
  review: () => ({ dir: [0, 2.4, 1], tgt: [0, 0, 0], pts: BOARD, r: wide() ? px(24, 24, 446, 30) : px(8, 56, 8, view.h * 0.53) }),
  champ: () => ({ dir: [0.08, 0.2, 1], tgt: [0, 1.6, -11], pts: box(5.8, -1, 5.6, -11, -11), r: px(20, 60, 20, wide() ? 270 : view.h * 0.42) }),
  // 勝利：先用遠景同時拍到五子與角色（王冠要飛過來），再推近到五子
  win: () => ({ dir: [0.3, 0.62, 1], tgt: [winAt.x * 0.5, 0.5, (winAt.z - 11) / 2], pts: [...box(2.9, 0, 1.8, -2.9, 2.9).map((p) => p.add(winAt)), ...box(3, 0.6, 6.4, -11, -11)], r: px(24, 64, 24, view.h * 0.2) }),
  close: () => ({ dir: [0.42, 1.15, 1], tgt: winAt.toArray(), pts: box(3.1, 0, 2.4, -3.1, 3.1).map((p) => p.add(winAt)), r: px(20, 60, 20, wide() ? 290 : view.h * 0.42) }),
};
export const winAt = new V();
export const toScreen = (v) => { const q = v.clone().project(camera); return [((q.x + 1) / 2) * view.w, ((1 - q.y) / 2) * view.h]; };
const solver = new THREE.PerspectiveCamera(34, 1, 1, 300);
function solve(name) {
  const s = shots[name](), d = new V(...s.dir).normalize(), tgt = new V(...s.tgt);
  solver.aspect = view.w / view.h; solver.updateProjectionMatrix();
  let lo = 5, hi = 140, b;
  const bounds = (D) => {
    solver.position.copy(tgt).addScaledVector(d, D); solver.lookAt(tgt); solver.updateMatrixWorld();
    const o = { l: 9, r: -9, t: -9, b: 9, ok: true }, q = new V();
    for (const p of s.pts) { q.copy(p).project(solver); if (q.z > 1) o.ok = false; o.l = Math.min(o.l, q.x); o.r = Math.max(o.r, q.x); o.t = Math.max(o.t, q.y); o.b = Math.min(o.b, q.y); }
    return o;
  };
  for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; b = bounds(m); if (b.ok && b.r - b.l < s.r.r - s.r.l && b.t - b.b < s.r.t - s.r.b) hi = m; else lo = m; }
  b = bounds(hi);
  return { pos: tgt.clone().addScaledVector(d, hi), tgt, sx: (s.r.l + s.r.r - b.l - b.r) / 2, sy: (s.r.t + s.r.b - b.t - b.b) / 2 };
}
const cam = { pos: new V(0, 5, 10), tgt: new V(), sx: 0, sy: 0, name: 'load', orbit: 0, spin: 0, par: 0 };
let flight = 0;
export function fly(name, dur = 1.6) {
  const id = ++flight, a = { pos: cam.pos.clone(), tgt: cam.tgt.clone(), sx: cam.sx, sy: cam.sy, orbit: cam.orbit }, b = solve(name);
  cam.name = name; cam.spin = name === 'win' && !calm ? 0.09 : 0;
  const set = (k) => {
    if (id !== flight) return;
    cam.pos.lerpVectors(a.pos, b.pos, k); cam.tgt.lerpVectors(a.tgt, b.tgt, k); cam.sx = a.sx + (b.sx - a.sx) * k; cam.sy = a.sy + (b.sy - a.sy) * k;
    if (!cam.spin) cam.orbit = a.orbit * (1 - k);
  };
  if (!dur || calm) { set(1); return Promise.resolve(); }
  return tween(dur, set, ease.io, 0, true);
}
let trauma = 0; export const shake = (v) => { if (!calm) trauma = Math.min(1, trauma + v); };
export const pointer = { x: 0, y: 0 };
const par = { x: 0, y: 0 };
export function resize() {
  view.w = innerWidth; view.h = innerHeight; scenePass.setSamples(quality >= 1.4 ? 2 : 4); renderer.setPixelRatio(quality); renderer.setSize(view.w, view.h);
  composer.setPixelRatio(quality); composer.setSize(view.w, view.h); camera.aspect = view.w / view.h;
  const s = solve(cam.name); flight++; Object.assign(cam, { sx: s.sx, sy: s.sy }); cam.pos.copy(s.pos); cam.tgt.copy(s.tgt);
}
addEventListener('resize', resize);
addEventListener('pointermove', (e) => { lastInput = performance.now(); pointer.x = (e.clientX / view.w) * 2 - 1; pointer.y = 1 - (e.clientY / view.h) * 2; });

const tmp = new V(), Y = new V(0, 1, 0);
let last = 0, slow = 0, frames = 0, lastInput = 0, tickN = 0;
for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => (lastInput = performance.now()));
function frame(ms) {
  requestAnimationFrame(frame);
  // 高更新率螢幕上限約 60 fps；沒有動畫也沒有操作時降到 30 fps，省電降溫
  const idle = !tweens.size && !cam.spin && ms - lastInput > 4000; if (ms - last < (idle ? 29 : 12.5)) return;
  const raw = Math.min(0.05, (ms - last) / 1000 || 0.016), gap = ms - last; last = ms;
  const dt = raw * time.scale; time.now += dt;
  for (const w of tweens) {
    w.t += w.real ? raw : dt; if (w.t < 0) continue;
    const k = Math.min(1, w.t / w.dur); w.fn(w.e(k), k); if (k >= 1) { tweens.delete(w); w.done(); }
  }
  for (const f of ticks) f(dt, time.now);
  // 相機
  cam.orbit += cam.spin * raw; trauma = Math.max(0, trauma - raw * 1.8);
  const pk = calm ? 0 : cam.name === 'menu' ? 1 : cam.name === 'game' ? 0.35 : 0.1;
  par.x += (pointer.x * pk - par.x) * 0.05; par.y += (pointer.y * pk - par.y) * 0.05;
  const sh = trauma * trauma * 0.55, n = time.now * 40;
  tmp.copy(cam.pos).sub(cam.tgt).applyAxisAngle(Y, cam.orbit); camera.position.copy(cam.tgt).add(tmp);
  camera.position.x += par.x * 1.1 + Math.sin(n) * sh; camera.position.y += par.y * 0.6 + Math.cos(n * 1.3) * sh;
  camera.lookAt(cam.tgt); camera.rotateZ(Math.sin(n * 0.9) * sh * 0.03);
  camera.setViewOffset(view.w, view.h, (-cam.sx * view.w) / 2, (cam.sy * view.h) / 2, view.w, view.h);
  cinema.u.t.value = calm ? 0 : time.now % 10; cinema.u.ca.value = 0.016 + trauma * trauma * 0.13; // 重擊時色差瞬間加劇
  if (view.covered) { slow = frames = 0; return; } // 過場完全遮住時不算 3D，把效能讓給 logo 動畫
  if (tweens.size || tickN++ % 3 === 0) renderer.shadowMap.needsUpdate = true; // 陰影只在有東西移動時逐幀更新
  composer.render(dt);
  // 效能不足時自動降解析度
  if (gap < 200 && !idle) { slow += gap; if (++frames === 90) { if (slow / 90 > 27 && quality > 0.8) { quality = Math.max(0.75, quality * 0.75); resize(); } slow = frames = 0; } }
}
export function start(el) { el.prepend(renderer.domElement); resize(); requestAnimationFrame(frame); }
export const warm = () => renderer.compileAsync(scene, camera);
