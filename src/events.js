// 事件特效：每種棋型與動作都有自己的粒子演出
import * as THREE from 'three';
import { scene, tween, wait, ease, shake, time, calm } from './core.js';
import { emit as emit0, burst, bolt, temp, add, glint, stones, sameAt, shock } from './stones.js';
import { sfx } from './audio.js';
const V = THREE.Vector3, C = (r, g, b) => new THREE.Color(r, g, b), R = Math.random, TAU = Math.PI * 2, mid = (a) => (R() - 0.5) * a;
const GLOW = 0, STAR = 1, SHARD = 2, PETAL = 3; // 粒子形狀，對應 stones.js 的著色器
const FIRE = C(3.4, 1.15, 0.12), GOLD = C(3.2, 2, 0.5), AMBER = C(1.9, 1.05, 0.2), JADE = C(0.4, 3, 1.7), WIND = C(0.7, 2.6, 2.4), VOLT = C(1.5, 1.5, 4.6), ICE = C(0.6, 2, 4), ROSE = C(3.6, 0.6, 1.4), BLOOD = C(4, 0.5, 0.2), WHITE = C(2.6, 2.6, 2.8), ASH = C(0.8, 0.85, 1.1);
const emit = (x, y, z, vx, vy, vz, col, size, ...rest) => emit0(x, y, z, vx, vy, vz, col, size * 2.1, ...rest); // 對局鏡頭較遠，事件粒子放大
/** 落子衝擊波的顏色跟著事件走 */
export const TINTS = { 活三: WIND, 衝四: FIRE, 活四: VOLT, 雙三: GOLD, 四三: ICE, 雙四: BLOOD, 擋四: GOLD, 擋三: ICE, 破局: ROSE };
/** 每種事件的字樣顏色（上、下、光暈） */
export const LOOK = { 活三: ['#d8fff4', '#35c9b0', '#38ffd8'], 衝四: ['#fff0b8', '#ff5a1c', '#ff5a20'], 活四: ['#f1ecff', '#7d6bff', '#7a6bff'], 雙三: ['#fff3c4', '#1fbf86', '#ffd060'], 四三: ['#ffd27a', '#3f9cff', '#ff8a40'], 雙四: ['#ffe28a', '#d5162a', '#ff3018'], 擋四: ['#fffbe0', '#e0a030', '#ffc850'], 擋三: ['#f0fbff', '#4aa8f0', '#60c0ff'], 破局: ['#ffffff', '#e58ac8', '#ffb0f0'] };
/** 由棋型判斷結果選出這一手的事件；一手只演出最重要的一件 */
export function eventOf({ make, stop }) {
  if (make === '五連') return ''; if (make && make !== '活三') return make; if (stop === '五連') return '擋四'; if (['雙四', '四三', '雙三'].includes(stop)) return '破局'; if (make) return make; return stop === '活四' ? '擋三' : '';
}

// ── 工具 ──
// 事件當下棋盤壓暗，讓光效跳出來
const shade = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 16.4), new THREE.MeshBasicMaterial({ color: 0x0a0208, transparent: true, opacity: 0, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.05; shade.renderOrder = -1; shade.visible = false; scene.add(shade); let turn = 0;
function dim(v, sec) { const n = ++turn, from = shade.material.opacity; shade.visible = true; tween(sec, (_, k) => { if (n !== turn) return; shade.material.opacity = k < 0.12 ? from + (v - from) * (k / 0.12) : v * Math.min(1, (1 - k) / 0.45); if (k >= 1) shade.visible = false; }, ease.lin); }
/** 在 dur 秒內平均發射 total 顆，與畫面更新率無關 */
function stream(dur, total, fn, delay = 0) { let d = 0; total = Math.round(total * (calm ? 0.25 : 1)); return tween(dur, (_, k) => { const t = Math.floor(k * total); for (; d < t; d++) fn(d / total); }, ease.lin, delay); }
/** 線上同色棋子的範圍，允許中間空一格 */
function span(x, z, dx, dz, side) { const reach = (s) => { let far = 0, gap = 0; for (let k = 1; k <= 4; k++) { if (sameAt(x + dx * k * s, z + dz * k * s, side)) { far = k; gap = 0; } else if (++gap > 1) break; } return far; }; return [-reach(-1), reach(1)]; }
const empty = (x, z) => Math.abs(x) <= 7 && Math.abs(z) <= 7 && !stones.has((z + 7) * 15 + x + 7);
/** 這條線上再下一子就成五的空點 */
function winCells(x, z, dx, dz, side) { const out = []; for (let k = -4; k <= 4; k++) { const X = x + dx * k, Z = z + dz * k; if (!k || !empty(X, Z)) continue; let n = 1; for (const s of [-1, 1]) for (let i = 1; sameAt(X + dx * i * s, Z + dz * i * s, side); i++) n++; if (n >= 5) out.push([X, Z, k]); } return out; }
function each(e, l, fn, side = e.side) { const [lo, hi] = span(e.x, e.z, l[0], l[1], side); for (let k = lo; k <= hi; k++) { const o = sameAt(e.x + l[0] * k, e.z + l[1] * k, side); if (o) fn(o, k); } return [lo, hi]; }
const glow = (o, delay = 0, v = 1.7) => tween(1.1, (k) => (o.mesh.material.emissiveIntensity = (1 - k) * v), ease.out, delay);
function ring(x, z, col, from, to, dur, w = 0.08, delay = 0) { return wait(delay).then(() => temp(new THREE.RingGeometry(1 - w, 1, 56), new THREE.MeshBasicMaterial(add({ color: col })), x, 0.07, z, dur, (m, k) => { m.rotation.x = -Math.PI / 2; m.scale.setScalar(from + (to - from) * k); m.material.opacity = 1 - k; })); }
const slow = (s, sec) => { if (calm) return; time.scale = s; wait(sec, true).then(() => (time.scale = 1)); };

// ── 元素 ──
/** 火龍沿線竄到缺口，沿途留下火牆 */
function fire(e, l, col = FIRE) {
  const [lo, hi] = each(e, l, (o, k) => glow(o, 0.06 * Math.abs(k))), [dx, dz] = l, goals = winCells(e.x, e.z, dx, dz, e.side), g = goals[0], end = g ? g[2] : hi, start = end >= 0 ? Math.min(lo, 0) : Math.max(hi, 0), px = -dz, pz = dx;
  sfx.fire(); stream(0.5, 260, (u) => { const k = start + (end - start) * u, w = Math.sin(u * 16) * 0.28, X = e.x + dx * k + px * w, Z = e.z + dz * k + pz * w; emit(X + mid(0.2), 0.45 + mid(0.2), Z + mid(0.2), mid(1), 1 + R() * 2.2, mid(1), col, 0.3 + R() * 0.2, 0.35 + R() * 0.4, -2, GLOW, 1.5, 1); if (R() < 0.35) emit(X, 0.5, Z, mid(5), 2 + R() * 4, mid(5), GOLD, 0.09, 0.8, 9, STAR, 0.4); });
  stream(0.95, 260, (u) => { const k = Math.min(lo, end) + (Math.max(hi, end) - Math.min(lo, end)) * R(); emit(e.x + dx * k + mid(0.3), 0.25, e.z + dz * k + mid(0.3), mid(0.4), 1.6 + R() * 2.4 * (1 - u), mid(0.4), col, 0.22 + R() * 0.16, 0.3 + R() * 0.35, -1, GLOW, 1, 1); }, 0.2);
  if (g) wait(0.5).then(() => { burst(g[0], 0.3, g[1], 60, col, 3.6, 0.16, STAR); shake(0.25); for (let i = 0; i < 3; i++) ring(g[0], g[1], BLOOD, 1.5, 0.42, 0.42, 0.14, i * 0.24); });
}
/** 冰晶沿線一根根刺出 */
function ice(e, l, side) {
  sfx.ice(); each(e, l, (o, k) => { const d = 0.05 + Math.abs(k) * 0.08; glow(o, d, side === e.side ? 1 : 0); wait(d).then(() => { crystal(o.x, o.z); for (let i = 0; i < 16; i++) emit(o.x + mid(0.6), 0.3, o.z + mid(0.6), mid(3), 1.5 + R() * 3, mid(3), R() < 0.3 ? WHITE : ICE, 0.13 + R() * 0.1, 0.6 + R() * 0.6, 6, SHARD, 0.8); }); }, side);
  stream(1.1, 90, () => emit(e.x + mid(5), 2.4 + R(), e.z + mid(5), mid(0.5), -0.4, mid(0.5), WHITE, 0.07, 1.4, 0.6, STAR, 0.4), 0.2);
}
function crystal(x, z, col = ICE) { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + R(), h = 0.7 + R() * 0.8, geo = new THREE.ConeGeometry(0.1 + R() * 0.06, h, 5); geo.translate(0, h / 2, 0); temp(geo, new THREE.MeshBasicMaterial(add({ color: col, opacity: 0.6 })), x + Math.cos(a) * 0.46, 0.05, z + Math.sin(a) * 0.46, 1, (m, _, t) => { const g = Math.min(1, t * 6); m.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45); m.scale.set(g, g, g); m.material.opacity = 0.55 * Math.min(1, (1 - t) * 2.2); }); } }
function strike(x, z, col, delay = 0) { wait(delay).then(() => { sfx.thunder(); shake(0.3); const a = new V(x + mid(3), 11, z - 1 + mid(2)), b = new V(x, 0.1, z); bolt(a, b, col, 0.45, 0.08); bolt(a, b, WHITE, 0.25, 0.035); glint(x, z, col, 30); ring(x, z, col, 0.2, 1.9, 0.5, 0.12); for (let i = 0; i < 38; i++) { const q = R() * TAU, s = 2 + R() * 6; emit(x, 0.25, z, Math.cos(q) * s, 1 + R() * 5, Math.sin(q) * s, R() < 0.3 ? WHITE : col, 0.12, 0.35 + R() * 0.5, 12, STAR, 1.5); } }); }
function meteor(x, z, delay) { wait(delay).then(() => { const a = new V(x - 6, 13, z - 5), p = new V(); stream(0.42, 84, (u) => { p.copy(a).lerp(new V(x, 0.2, z), u * u); for (let i = R() < 0.5 ? 0 : 1; i < 2; i++) emit(p.x + mid(0.25), p.y + mid(0.25), p.z + mid(0.25), -1 + mid(1), 1.5 + mid(1), -1 + mid(1), i ? FIRE : GOLD, 0.34 - i * 0.07, 0.35 + R() * 0.2, 0, GLOW, 1, 1); }).then(() => { sfx.meteor(); shake(0.26); burst(x, 0.25, z, 34, FIRE, 4, 0.16, STAR); ring(x, z, BLOOD, 0.3, 2.1, 0.5, 0.2); glint(x, z, FIRE, 26); }); }); }

// ── 事件 ──
const FX = {
  活三(e) { // 旋風：三子被捲起的青色氣流串連
    const l = e.lines[0]; if (!l) return; sfx.wind(); const [lo, hi] = each(e, l, (o, k) => { glow(o, 0.08 * Math.abs(k), 1.1); ring(o.x, o.z, WIND, 0.4, 1, 0.6, 0.08, Math.abs(k) * 0.1); });
    stream(0.95, 300, (u) => { const k = lo + (hi - lo) * (0.5 - 0.5 * Math.cos(u * TAU)), a = u * 40, r = 0.6 + u * 0.7, cx = e.x + l[0] * k, cz = e.z + l[1] * k; emit(cx + Math.cos(a) * r, 0.2 + u * 1.7, cz + Math.sin(a) * r, -Math.sin(a) * 3, 0.8 + R(), Math.cos(a) * 3, R() < 0.3 ? JADE : WIND, 0.12 + R() * 0.1, 0.5 + R() * 0.4, 0, R() < 0.45 ? PETAL : GLOW, 1.4); });
  },
  衝四(e) { const l = e.lines.find((v) => v[2] >= 5); if (l) fire(e, l); },
  活四(e) { // 雙雷：兩端缺口同時落雷
    const l = e.lines.find((v) => v[2] >= 5); if (!l) return; slow(0.45, 0.3); const [lo, hi] = each(e, l, (o) => glow(o, 0, 2.2)), at = (k, y) => new V(e.x + l[0] * k, y, e.z + l[1] * k), w = winCells(e.x, e.z, l[0], l[1], e.side);
    w.forEach(([x, z], i) => { strike(x, z, VOLT, 0.12 + i * 0.13); strike(x, z, VOLT, 0.5 + i * 0.13); }); const a = at(w.length ? Math.min(lo, ...w.map((c) => c[2])) : lo, 0.5), b = at(w.length ? Math.max(hi, ...w.map((c) => c[2])) : hi, 0.5); bolt(a, b, VOLT, 1.1, 0.07); bolt(a, b, WHITE, 0.7, 0.03);
    stream(1, 150, () => { const p = a.clone().lerp(b, R()); emit(p.x, p.y, p.z, mid(4), R() * 3, mid(4), VOLT, 0.12, 0.3 + R() * 0.3, 0, STAR, 3); });
  },
  雙三(e) { // 雙龍：玉與金兩股螺旋由兩線匯入，綻放成花
    sfx.wind(); e.lines.slice(0, 2).forEach((l, i) => { const [lo, hi] = each(e, l, (o, k) => glow(o, 0.08 * Math.abs(k))), from = -lo > hi ? lo - 1.5 : hi + 1.5, col = i ? GOLD : JADE; stream(0.6, 230, (u) => { const k = from * (1 - u), a = u * 22 + (R() < 0.5 ? Math.PI : 0), s = Math.sin(a) * 0.42; emit(e.x + l[0] * k - l[1] * s, 0.75 + Math.cos(a) * 0.42, e.z + l[1] * k + l[0] * s, mid(0.5), mid(0.5), mid(0.5), col, 0.2, 0.5, 0, GLOW, 1); }); });
    wait(0.58).then(() => { sfx.bloom(); shake(0.35); ring(e.x, e.z, GOLD, 0.3, 4.2, 0.8, 0.05); ring(e.x, e.z, JADE, 0.3, 3, 0.8, 0.05, 0.1); glint(e.x, e.z, GOLD, 26); const n = calm ? 60 : 280; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = (0.35 + 0.65 * Math.abs(Math.cos(a * 4))) * (3.4 + R() * 1.2); emit(e.x, 0.4, e.z, Math.cos(a) * s, 1.4 + R() * 1.2, Math.sin(a) * s, i % 3 ? GOLD : JADE, 0.17, 0.9 + R() * 0.6, 1.6, PETAL, 1.1); } });
  },
  四三(e) { // 冰火：四的那條燃燒，三的那條結冰
    slow(0.5, 0.25); const a = e.lines.find((v) => v[2] >= 5), b = e.lines.find((v) => v[2] === 4); if (a) fire(e, a); if (b) ice(e, b, e.side);
    for (let i = 0; i < 90; i++) { const h = i & 1, q = R() * Math.PI + (h ? Math.PI : 0), s = 2.5 + R() * 4; emit(e.x, 0.5, e.z, Math.cos(q) * s, 2 + R() * 4, Math.sin(q) * s, h ? FIRE : ICE, 0.18, 0.6 + R() * 0.5, 7, h ? STAR : SHARD, 0.8); } ring(e.x, e.z, FIRE, 0.4, 3.4, 0.7, 0.07); ring(e.x, e.z, ICE, 0.4, 2.5, 0.7, 0.07, 0.08);
  },
  雙四(e) { // 流星雨：兩條線的每個點依序被隕石擊中
    slow(0.4, 0.35); const hits = new Map(); e.lines.filter((v) => v[2] >= 5).forEach((l) => { each(e, l, (o) => { glow(o, 0.3, 2.2); hits.set(o.x + ',' + o.z, [o.x, o.z]); }); winCells(e.x, e.z, l[0], l[1], e.side).forEach(([x, z]) => hits.set(x + ',' + z, [x, z])); }); hits.delete(e.x + ',' + e.z);
    [...hits.values()].slice(0, 9).forEach(([x, z], i) => meteor(x, z, i * 0.09)); wait(0.95).then(() => { shake(0.6); shock(e.x, e.z, BLOOD, 7); burst(e.x, 0.3, e.z, 120, GOLD, 6, 0.18, STAR); });
  },
  擋四(e) { // 金盾：盾牆升起，火花撞上後彈回
    sfx.shield(); shake(0.3); const l = e.foes.find((v) => v[2] === 7) || e.foes[0]; ring(e.x, e.z, GOLD, 0.4, 2.2, 0.6, 0.12); glint(e.x, e.z, GOLD, 24);
    temp(new THREE.IcosahedronGeometry(1.05, 1), new THREE.MeshBasicMaterial(add({ color: GOLD, wireframe: true })), e.x, 0.25, e.z, 1.05, (m, k, t) => { m.scale.setScalar(Math.min(1, t * 7) * (1 + t * 0.12)); m.rotation.y = t * 1.6; m.material.opacity = (1 - t) * 0.8; });
    if (!l) return; const s = sameAt(e.x + l[0], e.z + l[1], 1 - e.side) ? 1 : -1, dx = l[0] * s, dz = l[1] * s, n = Math.hypot(dx, dz);
    temp(new THREE.CircleGeometry(1.15, 6), new THREE.MeshBasicMaterial(add({ color: GOLD })), e.x + dx * 0.5, 0.8, e.z + dz * 0.5, 0.9, (m, _, t) => { m.rotation.y = Math.atan2(dx, dz); m.scale.setScalar(Math.min(1, t * 8)); m.material.opacity = 0.38 * (1 - t); });
    stream(0.35, 90, () => { const a = Math.atan2(dz, dx) + mid(2), v = 3 + R() * 5; emit(e.x + (dx / n) * 0.7, 0.4 + R() * 0.9, e.z + (dz / n) * 0.7, Math.cos(a) * v, 1 + R() * 4, Math.sin(a) * v, R() < 0.3 ? WHITE : GOLD, 0.13, 0.5 + R() * 0.5, 10, STAR, 0.6); });
  },
  擋三(e) { const l = e.foes[0]; crystal(e.x, e.z); if (l) ice(e, l, 1 - e.side); ring(e.x, e.z, ICE, 0.4, 1.8, 0.7, 0.1); }, // 冰封：對手的三子結霜
  破局(e) { // 碎鏡：從落點裂開，虹色碎片四散
    sfx.shatter(); shake(0.45); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + R() * 0.5, d = 1.8 + R() * 1.6; bolt(new V(e.x, 0.12, e.z), new V(e.x + Math.cos(a) * d, 0.12, e.z + Math.sin(a) * d), WHITE, 0.7, 0.025); }
    const hue = [WHITE, ROSE, VOLT, ICE, GOLD]; for (let i = 0; i < (calm ? 40 : 170); i++) { const a = R() * TAU, s = 2 + R() * 6; emit(e.x + Math.cos(a) * 0.4, 0.3, e.z + Math.sin(a) * 0.4, Math.cos(a) * s, 2 + R() * 5, Math.sin(a) * s, hue[i % 5], 0.16 + R() * 0.12, 0.7 + R() * 0.7, 9, SHARD, 0.5); } ring(e.x, e.z, ROSE, 0.3, 3.6, 0.7, 0.04);
  },
  五連(e) { // 雙金龍：貼著五子兩側盤旋，交叉升空後散成金粉；光量壓低，不遮住棋子與角色
    sfx.bloom(); const dx = e.to[0] - e.x, dz = e.to[1] - e.z, n = Math.hypot(dx, dz) || 1, px = -dz / n, pz = dx / n;
    stream(1.7, 620, (u) => { const s = R() < 0.5 ? 1 : -1, k = 0.5 + s * 0.62 * Math.cos(u * Math.PI * 1.15), a = u * 20, r = 0.75 + Math.sin(u * Math.PI) * 0.5, x = e.x + dx * k + px * Math.cos(a) * r * s, z = e.z + dz * k + pz * Math.cos(a) * r * s; emit(x + mid(0.16), 0.5 + u * u * 3.2 + Math.sin(a) * 0.35, z + mid(0.16), mid(0.5), 0.3 + R() * 0.5, mid(0.5), R() < 0.2 ? FIRE : AMBER, 0.085 + R() * 0.06, 0.55 + R() * 0.45, 0.4, R() < 0.3 ? STAR : GLOW, 0.8); });
    stream(1.4, 120, () => emit(e.x + dx * R() + mid(3), 3.4 + R(), e.z + dz * R() + mid(3), mid(0.6), -0.3, mid(0.6), AMBER, 0.05, 1.5, 0.5, STAR, 0.4), 1.2);
  },
  悔棋(e) { // 時光倒流：粒子逆時針收回原點
    sfx.rewind(); for (let i = 0; i < 3; i++) ring(e.x, e.z, i & 1 ? VOLT : WIND, 2.4 - i * 0.3, 0.2, 0.6, 0.05, i * 0.1); stream(0.5, 170, (u) => { const a = -u * 18 - R() * 0.6, r = 2.6 * (1 - u * 0.6), s = r / 0.42; emit(e.x + Math.cos(a) * r, 0.3 + R() * 0.5, e.z + Math.sin(a) * r, -Math.cos(a) * s + Math.sin(a) * 2, 0.6, -Math.sin(a) * s - Math.cos(a) * 2, R() < 0.5 ? VOLT : WIND, 0.15, 0.42, 0, R() < 0.4 ? STAR : GLOW); });
  },
  認輸() { sfx.fall(); stream(1.5, 190, () => emit(mid(15), 5 + R() * 3, mid(15), 0.8 + mid(1), -0.6, mid(1), R() < 0.25 ? ROSE : ASH, 0.17, 2 + R(), 0.5, PETAL, 0.3)); }, // 落花
};
/** 播放事件。x,z 落點；side 落子方；lines 己方棋型線、foes 被擋下的對手棋型線，格式 [dx, dz, 棋型等級] */
const DIM = { 活三: [0.35, 1.3], 衝四: [0.5, 1.5], 活四: [0.68, 1.6], 雙三: [0.6, 1.7], 四三: [0.62, 1.6], 雙四: [0.68, 1.9], 擋四: [0.45, 1.2], 擋三: [0.42, 1.3], 破局: [0.5, 1.3], 五連: [0.6, 3.6], 悔棋: [0.35, 0.9] };
export function play(kind, e = {}) { if (DIM[kind]) dim(...DIM[kind]); FX[kind]?.({ lines: [], foes: [], side: 0, x: 0, z: 0, ...e }); }
