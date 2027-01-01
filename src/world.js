// 場景：月洞門、木棋盤、機靈王角色
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { scene, onTick, tween, ease, time, calm, pointer } from './core.js';
const V = THREE.Vector3;
export const GOLD = new THREE.MeshStandardMaterial({ color: 0xf2b23e, metalness: 1, roughness: 0.24, envMapIntensity: 4, emissive: 0x4a2200, emissiveIntensity: 0.7 });
const LACQ = new THREE.MeshPhysicalMaterial({ color: 0x9c1c14, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.12 });
const mesh = (g, m, p = [0, 0, 0], parent = scene) => { const o = new THREE.Mesh(g, m); o.position.set(...p); parent.add(o); return o; };

// 把群組內靜止不動的同材質網格合併，減少繪製呼叫
function bake(g, only) {
  const by = new Map(); for (const m of [...g.children]) if (m.isMesh && (!only || m.material === only)) by.has(m.material) ? by.get(m.material).push(m) : by.set(m.material, [m]);
  for (const [mat, list] of by) { if (list.length < 2) continue; const geo = mergeGeometries(list.map((m) => { m.updateMatrix(); const q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); q.deleteAttribute('uv'); return q.applyMatrix4(m.matrix); })); const o = new THREE.Mesh(geo, mat); o.castShadow = list.some((m) => m.castShadow); list.forEach((m) => { g.remove(m); m.geometry.dispose(); }); g.add(o); }
}
export function buildSky() {
  mesh(new THREE.SphereGeometry(140, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 }, nz: { value: noiseTex() } },
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform float t;
      uniform sampler2D nz; float fb(vec2 v){ return texture2D(nz,v/8.).r; }
      void main(){ vec2 q=vec2(p.x*3.,p.y*7.); float c=fb(q+vec2(t*.02,0.)+fb(q*1.6-t*.015)*1.4);
        float g=exp(-pow(length(p.xy-vec2(0.,.12))*1.9,2.))*step(p.z,0.);
        vec3 a=mix(vec3(.012,.004,.010),vec3(.060,.012,.022),smoothstep(-.5,.5,p.y));
        a+=vec3(.20,.035,.022)*g; a+=vec3(.16,.045,.028)*smoothstep(.52,.85,c)*(.35+g);
        gl_FragColor=vec4(a,1.); }`,
  })).renderOrder = 10; // 最後畫，被棋盤遮住的部分就不必計算
  // 地面
  const f = mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: 0x1c070b, roughness: 0.42, metalness: 0.35, transparent: true, alphaMap: radial() }), [0, -3.2, -4]);
  f.rotation.x = -Math.PI / 2; f.receiveShadow = true;
  // 月洞門
  const gate = new THREE.Group(); gate.position.set(0, 4.2, -17); scene.add(gate);
  mesh(new THREE.TorusGeometry(9.4, 0.26, 20, 160), GOLD, [0, 0, 0], gate);
  mesh(new THREE.TorusGeometry(8.5, 0.05, 8, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.35, 0.4) }), [0, 0, 0], gate);
  const ring = new THREE.Group(); gate.add(ring);
  const bk = new THREE.MeshPhysicalMaterial({ color: 0x0b0a0d, roughness: 0.2, clearcoat: 1 }), wh = new THREE.MeshPhysicalMaterial({ color: 0xf4ead6, roughness: 0.3, clearcoat: 1 });
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2, s = mesh(new THREE.SphereGeometry(0.4, 20, 14), i & 1 ? bk : wh, [Math.cos(a) * 10.6, Math.sin(a) * 10.6, 0], ring); s.scale.z = 0.45; } bake(ring);
  // 遠處漂浮的巨大棋子
  const far = [];
  for (let i = 0; i < 16; i++) {
    const u = (i / 15) * 2 - 1, s = mesh(new THREE.SphereGeometry(1 + (i % 3) * 0.7, 28, 18), i & 1 ? bk : wh, [u * 34 + Math.sign(u) * 5, -1 + ((i * 7) % 15), -24 - ((i * 5) % 11)]);
    s.scale.y = 0.45; s.rotation.set(i, i * 2, 0); far.push(s);
  }
  // 金塵
  const n = 420, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 50; pos[i * 3 + 1] = Math.random() * 18 - 3; pos[i * 3 + 2] = Math.random() * 40 - 28; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffc86a, size: 0.09, map: radial(), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); dust.frustumCulled = false; scene.add(dust);
  const dt0 = { value: 0 }; dust.material.onBeforeCompile = (h) => { h.uniforms.t = dt0; h.vertexShader = 'uniform float t;\n' + h.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.y=mod(position.y+3.+t*.25,18.)-3.;'); };
  onTick((dt, t) => {
    ring.rotation.z = t * 0.05; far.forEach((s, i) => { s.rotation.x += dt * 0.12; s.position.y += Math.sin(t * 0.4 + i) * dt * 0.15; });
    dt0.value = t;
  });
  // 燈光
  const sun = new THREE.DirectionalLight(0xffe6c4, 2.1); sun.position.set(-7, 16, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 15, bottom: -13, near: 1, far: 45 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; scene.add(sun);
  for (const [c, x] of [[0xff5a30, 8], [0xffb050, -8]]) { const l = new THREE.SpotLight(c, 130, 40, 0.3, 0.6); l.position.set(x, 6, -18); l.target.position.set(0, 2.6, -11); scene.add(l, l.target); } // 只打角色輪廓，不掃到棋盤
}
function noiseTex() { // 預先算好的可拼接雲霧雜訊，取代逐像素 fbm
  const n = 256, d = new Uint8Array(n * n * 4), lat = [8, 16, 32].map((k) => Float32Array.from({ length: k * k }, Math.random)), sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0; [8, 16, 32].forEach((k, o) => { const u = (x / n) * k, w = (y / n) * k, i = u | 0, j = w | 0, a = sm(u - i), b = sm(w - j), L = lat[o], g = (X, Y) => L[(Y % k) * k + (X % k)]; v += [0.5, 0.3, 0.2][o] * ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b); }); const q = (y * n + x) * 4; d[q] = d[q + 1] = d[q + 2] = v * 255; d[q + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
let _rad; export function radial() {
  if (_rad) return _rad; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.4, '#777'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (_rad = new THREE.CanvasTexture(c));
}

const FULL = 17.4;
function boardTexture() {
  const S = 2048, k = S / FULL, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), at = (v) => (v + FULL / 2) * k;
  // 木紋：沿 y 方向的細長年輪線，彎曲幅度由低頻正弦疊加
  const grain = (n, dark, light, amp) => { for (let i = 0; i < n; i++) {
    const X = Math.random() * S, ph = X * 0.004, w = 0.6 + Math.random() ** 3 * 7; x.strokeStyle = `rgba(${Math.random() < 0.62 ? dark : light},${0.05 + Math.random() * 0.16})`; x.lineWidth = w; x.beginPath();
    for (let y = -20; y <= S + 40; y += 40) x.lineTo(X + Math.sin(y * 0.0021 + ph) * amp + Math.sin(y * 0.0056 + ph * 2.3) * amp * 0.3, y); x.stroke();
  } };
  x.fillStyle = '#5a2f17'; x.fillRect(0, 0, S, S); grain(420, '28,10,3', '150,88,44', 12);
  const a = at(-7.62), w = 15.24 * k; x.save(); x.beginPath(); x.rect(a, a, w, w); x.clip();
  x.fillStyle = '#d29a55'; x.fillRect(a, a, w, w);
  for (let i = 0; i < 26; i++) { const X = Math.random() * S, r = 60 + Math.random() * 200, g = x.createLinearGradient(X - r, 0, X + r, 0), col = i & 1 ? '236,190,120' : '160,98,44'; g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.5, `rgba(${col},.2)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(X - r, 0, r * 2, S); }
  grain(620, '122,68,26', '246,206,140', 26); x.restore();
  x.strokeStyle = '#f0b64a'; x.lineWidth = 9; x.strokeRect(a, a, w, w);
  x.strokeStyle = '#2e1608'; x.lineCap = 'round';
  for (let i = -7; i <= 7; i++) { x.lineWidth = Math.abs(i) === 7 ? 6 : 3.4; x.beginPath(); x.moveTo(at(i), at(-7)); x.lineTo(at(i), at(7)); x.moveTo(at(-7), at(i)); x.lineTo(at(7), at(i)); x.stroke(); }
  x.fillStyle = '#2e1608'; for (const [i, j] of [[0, 0], [-4, -4], [4, -4], [-4, 4], [4, 4]]) { x.beginPath(); x.arc(at(i), at(j), 12, 0, 7); x.fill(); }
  x.fillStyle = '#f7cf7f'; x.font = '46px Lubri, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 15; i++) { x.fillText('ABCDEFGHIJKLMNO'[i], at(i - 7), at(8.17)); x.fillText(String(15 - i), at(-8.17), at(i - 7)); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const RIP = 8;
export const grid = { ripples: Array.from({ length: RIP }, () => new THREE.Vector4(0, 0, -99, 0)), hover: new THREE.Vector3(99, 99, 0), i: 0 };
export const ripple = (x, z, kind, power = 1) => grid.ripples[grid.i++ % RIP].set(x, z, time.now, kind + power * 0.1);
export function buildBoard() {
  const g = new THREE.Group(); scene.add(g);
  const top = mesh(new THREE.PlaneGeometry(FULL, FULL), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.5, envMapIntensity: 0.8 }), [0, 0, 0], g);
  top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
  const b = mesh(new THREE.BoxGeometry(FULL, 1.3, FULL), new THREE.MeshStandardMaterial({ color: 0x5a2f17, roughness: 0.42 }), [0, -0.69, 0], g); b.castShadow = b.receiveShadow = true;
  for (const y of [-0.05, -1.26]) for (let i = 0; i < 4; i++) { const e = mesh(new THREE.BoxGeometry(FULL + 0.16, 0.09, 0.09), GOLD, [0, y, 0], g); e.rotation.y = (i * Math.PI) / 2; e.position.x = Math.sin(e.rotation.y) * (FULL / 2); e.position.z = Math.cos(e.rotation.y) * (FULL / 2); }
  for (const i of [-1, 1]) for (const j of [-1, 1]) mesh(new THREE.SphereGeometry(0.95, 24, 16), GOLD, [i * 7.3, -2.2, j * 7.3], g);
  bake(g, GOLD);
  // 發光格線層：落子衝擊波沿著棋盤線擴散
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { r: { value: grid.ripples }, h: { value: grid.hover }, t: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p=vec2(position.x,-position.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; uniform vec4 r[${RIP}]; uniform vec3 h; uniform float t;
      void main(){ vec2 d=abs(fract(p+.5)-.5); float inb=step(max(abs(p.x),abs(p.y)),7.04);
        float ln=max((1.-smoothstep(0.,.07,d.x)),(1.-smoothstep(0.,.07,d.y)))*inb; float nd=(1.-smoothstep(0.,.2,length(d)))*inb; vec3 c=vec3(0.);
        for(int i=0;i<${RIP};i++){ float a=t-r[i].z; if(a<0.||a>2.4) continue; float kd=floor(r[i].w+.001), pw=fract(r[i].w+.001)*10.; float R=length(p-r[i].xy);
          float f=a*(8.+pw); float b=exp(-pow((R-f)*1.5,2.))*exp(-a*1.5); float tail=exp(-abs(R-f)*.9)*step(R,f)*exp(-a*2.2)*.5;
          vec3 k=kd<.5?vec3(1.,.32,.06):kd<1.5?vec3(.25,1.,.72):vec3(1.,.72,.2);
          c+=k*(b*(ln*2.6+nd*3.+.16)+tail*(ln*1.3+nd*1.5))*(.55+pw*.45); }
        float q=max((1.-smoothstep(0.,.06,abs(p.x-h.x)))*step(abs(p.y),7.)*exp(-abs(p.y-h.y)*.32),(1.-smoothstep(0.,.06,abs(p.y-h.y)))*step(abs(p.x),7.)*exp(-abs(p.x-h.x)*.32));
        c+=vec3(1.,.8,.4)*q*h.z*1.2; gl_FragColor=vec4(c,1.); }`,
  });
  const o = mesh(new THREE.PlaneGeometry(15.2, 15.2), m, [0, 0.015, 0], g); o.rotation.x = -Math.PI / 2; o.renderOrder = 1;
  onTick((dt, t) => (m.uniforms.t.value = t));
}

// ── 機靈王 ──────────────────────────────
const POR = new THREE.MeshPhysicalMaterial({ color: 0xf0e4cf, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15 });
const INK = new THREE.MeshPhysicalMaterial({ color: 0x120a0a, roughness: 0.15, clearcoat: 1 });
const A = 2.35, B = 2.02, C = 2.15;
const surf = (yaw, pitch, out = 0) => new V((A + out) * Math.sin(yaw) * Math.cos(pitch), (B + out) * Math.sin(pitch), (C + out) * Math.cos(yaw) * Math.cos(pitch));
const MOODS = { // eye 開合, 眉高, 眉角(正=怒), 嘴, 手
  idle: [1, 0.62, 0, 'smile', 'rest'], think: [0.75, 0.66, 0.22, 'flat', 'chin'], happy: [0.28, 0.72, -0.15, 'grin', 'up'], shock: [1.35, 0.85, -0.35, 'o', 'up'],
  smug: [0.6, 0.6, 0.28, 'smile', 'rest'], sad: [0.7, 0.6, -0.5, 'frown', 'rest'], fierce: [0.85, 0.52, 0.5, 'grin', 'up'], sleepy: [0.13, 0.6, -0.12, 'o', 'rest'],
};
const rig = () => ({ g: new THREE.Group(), head: new THREE.Group(), mood: 'idle', look: new V(0, 0, 8), follow: true, crown: null, throwHand: 0, hop: 0 });
export const king = rig(), duo = [rig(), rig()]; // duo[0] 小黑、duo[1] 小白
/** 切換場上角色：'king' 或 'duo' */
export function cast(who) { king.g.visible = who === 'king'; duo.forEach((c) => { c.g.visible = who === 'duo'; c.crown.visible = false; c.hat.visible = true; }); }
const CREAM = new THREE.MeshPhysicalMaterial({ color: 0xf6ecd8, roughness: 0.25, clearcoat: 1 }), OBS = new THREE.MeshPhysicalMaterial({ color: 0x17131a, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 2 });
const SKIN = { king: { body: () => POR, ink: () => INK, cape: 0xa81e14, x: 0 }, black: { body: () => OBS, ink: () => CREAM, cape: 0xb3261a, x: -3.35, dark: true }, white: { body: () => POR, ink: () => INK, cape: 0x1f8a68, x: 3.35 } };
function hatFor(kind) {
  const h = new THREE.Group(); if (kind === 'black') { // 小黑：紅頭帶與髮髻
    const red = new THREE.MeshPhysicalMaterial({ color: 0xd0281a, roughness: 0.45, sheen: 1 }), b = mesh(new THREE.TorusGeometry(1.6, 0.15, 12, 64), red, [0, 1.42, 0], h); b.rotation.x = Math.PI / 2; b.scale.set(1.03, 0.95, 1.5);
    for (const [x, z] of [[1.75, 0.6], [2.0, 0.25]]) { const t = mesh(new THREE.CapsuleGeometry(0.13, 0.75, 6, 12), red, [x, 1.0 + z * 0.3, -0.35], h); t.rotation.z = z; t.scale.z = 0.4; }
    mesh(new THREE.SphereGeometry(0.62, 32, 20), OBS, [0, 2.4, 0], h).castShadow = true; const r = mesh(new THREE.TorusGeometry(0.42, 0.11, 10, 32), GOLD, [0, 1.98, 0], h); r.rotation.x = Math.PI / 2;
  } else { // 小白：頭頂一株玉芽
    const leaf = new THREE.MeshPhysicalMaterial({ color: 0x2fa878, roughness: 0.25, clearcoat: 1 }); mesh(new THREE.CapsuleGeometry(0.09, 0.5, 6, 12), leaf, [0, 2.2, 0], h);
    for (const s of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.62, 28, 18), leaf, [s * 0.55, 2.68, 0], h); l.scale.set(1, 0.24, 0.55); l.rotation.z = s * 0.5; l.castShadow = true; }
  } bake(h); return h;
}
export function crownMesh() {
  const g = new THREE.Group(), n = 210, pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, z = Math.abs(((i / n) * 7) % 1 - 0.5) * 2, top = 0.4 + (1 - z) * 0.8, r = 1.08 + top * 0.16; pos.push(Math.cos(a) * 1.08, 0, Math.sin(a) * 1.08, Math.cos(a) * r, top, Math.sin(a) * r); if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const gm = GOLD.clone(); gm.side = THREE.DoubleSide; mesh(geo, gm, [0, 0, 0], g).castShadow = true;
  const t = mesh(new THREE.TorusGeometry(1.1, 0.1, 12, 64), GOLD, [0, 0.02, 0], g); t.rotation.x = Math.PI / 2;
  const ruby = new THREE.MeshPhysicalMaterial({ color: 0xd8200f, roughness: 0.08, clearcoat: 1, emissive: 0x7a0a04 }), jade = new THREE.MeshPhysicalMaterial({ color: 0x2fae80, roughness: 0.08, clearcoat: 1, emissive: 0x064a30 });
  for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * Math.PI * 2; mesh(new THREE.SphereGeometry(0.13, 16, 12), GOLD, [Math.cos(a) * 1.27, 1.24, Math.sin(a) * 1.27], g); const b = a; const j = mesh(new THREE.OctahedronGeometry(0.13), i & 1 ? jade : ruby, [Math.cos(b) * 1.13, 0.24, Math.sin(b) * 1.13], g); j.rotation.y = -b; }
  mesh(new THREE.SphereGeometry(1.0, 32, 16, 0, 7, 0, 1.5), LACQ, [0, 0.05, 0], g).scale.y = 0.72;
  bake(g); return g;
}
// 嘴：一條貼著臉曲面的唇線加內裡。所有表情都是同一張嘴的參數，切換時連續變形，不會疊出兩張嘴
const MOUTH = { smile: [0.26, 0.12, -0.26, -0.26], frown: [0.24, -0.2, 0.24, 0.24], flat: [0.22, 0, 0, 0], o: [0.15, -0.05, 0.18, -0.18], grin: [0.38, 0.13, -0.03, -0.38] }; // 半寬, 嘴角高, 上唇弧, 下唇弧
function buildMouth(face, ink, color) {
  const N = 28, R = 8, W = 5, r = 0.05, cur = [0, 0, 0, 0], dyn = (n, idx, col) => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3)); if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g; };
  const grid = (rows, cols) => { const q = []; for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) { const a = i * cols + j, b = a + cols; q.push(a, b, a + 1, b, b + 1, a + 1); } return q; };
  const shade = new Float32Array((N + 1) * W * 3); for (let i = 0; i <= N; i++) for (let j = 0; j < W; j++) shade.fill(0.3 + (0.9 * j) / (W - 1), (i * W + j) * 3, (i * W + j) * 3 + 3);
  const add = (g, m) => { const o = mesh(g, m, [0, 0, 0], face); o.frustumCulled = false; return g; };
  const lips = [0, 1].map(() => add(dyn((N + 1) * (R + 1), grid(N + 1, R + 1)), ink)), inner = add(dyn((N + 1) * W, grid(N + 1, W).reverse(), shade), new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, vertexColors: true, side: THREE.DoubleSide })), caps = [-1, 1].map(() => mesh(new THREE.SphereGeometry(r, 14, 10), ink, [0, 0, 0], face));
  const at = (x, y, out) => surf(x / 2.2, -0.2 + y / B, out), norm = (p) => new V(p.x / (A * A), p.y / (B * B), p.z / (C * C)).normalize(), pt = (i, h) => { const a = (i / N - 0.5) * Math.PI; return [cur[0] * Math.sin(a), cur[1] + h * Math.cos(a)]; }, t = new V(), b = new V(), d = new V();
  const draw = () => {
    lips.forEach((g, l) => { const P = g.attributes.position, Q = g.attributes.normal, line = []; for (let i = 0; i <= N; i++) line.push(at(...pt(i, cur[2 + l]), 0.012));
      for (let i = 0; i <= N; i++) { const p = line[i], n = norm(p); t.subVectors(line[Math.min(N, i + 1)], line[Math.max(0, i - 1)]).normalize(); b.crossVectors(n, t).normalize(); for (let j = 0; j <= R; j++) { const a = (j / R) * Math.PI * 2; d.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)); const v = i * (R + 1) + j; P.setXYZ(v, p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); Q.setXYZ(v, d.x, d.y, d.z); } }
      P.needsUpdate = Q.needsUpdate = true; if (!l) { caps[0].position.copy(line[0]); caps[1].position.copy(line[N]); } });
    const P = inner.attributes.position, Q = inner.attributes.normal; for (let i = 0; i <= N; i++) for (let j = 0; j < W; j++) { const p = at(...pt(i, cur[2] + ((cur[3] - cur[2]) * j) / (W - 1)), 0.022), n = norm(p); P.setXYZ(i * W + j, p.x, p.y, p.z); Q.setXYZ(i * W + j, n.x, n.y, n.z); } P.needsUpdate = Q.needsUpdate = true;
  };
  MOUTH.smile.forEach((v, i) => (cur[i] = v)); draw();
  return (name, k) => { const m = MOUTH[name]; let moved = 0; for (let i = 0; i < 4; i++) { const s = (m[i] - cur[i]) * k; cur[i] += s; moved = Math.max(moved, Math.abs(s)); } if (moved > 1e-4) draw(); };
}
export function buildChar(c = king, kind = 'king') {
  const K = SKIN[kind], POR = K.body(), INK = K.ink();
  const { g, head } = c; g.position.set(K.x, K.x ? 0.74 : 1.55, -11); if (K.x) g.scale.setScalar(0.82); scene.add(g); g.add(head);
  const body = mesh(new THREE.SphereGeometry(1, 64, 48), POR, [0, 0, 0], head); body.scale.set(A, B, C); body.castShadow = true;
  const face = new THREE.Group(); head.add(face);
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); face.add(e); const b = mesh(new THREE.SphereGeometry(1, 32, 24), INK, [0, 0, 0], e); b.scale.set(0.27, 0.4, 0.12); const wm = new THREE.MeshBasicMaterial({ color: 0xffffff }); if (K.dark) { const pu = mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshBasicMaterial({ color: 0x0c080c }), [0, -0.02, 0.05], e); pu.scale.y = 1.35; } mesh(new THREE.SphereGeometry(K.dark ? 0.06 : 0.085, 12, 10), wm, K.dark ? [-0.05, 0.07, 0.19] : [-0.08, 0.16, 0.1], e); if (!K.dark) mesh(new THREE.SphereGeometry(0.04, 10, 8), wm, [0.08, -0.13, 0.11], e); e.userData.s = s; return e; });
  const brows = [-1, 1].map((s) => { const b = mesh(new THREE.CapsuleGeometry(0.075, 0.42, 6, 12), INK, [0, 0, 0], face); b.userData.s = s; return b; });
  const ck = new THREE.MeshBasicMaterial({ color: 0xe0503a, transparent: true, opacity: 0.6, alphaMap: radial(), depthWrite: false });
  for (const s of [-1, 1]) { const c = mesh(new THREE.CircleGeometry(0.42, 24), ck, [0, 0, 0], face); c.position.copy(surf(s * 0.66, -0.12, 0.05)); c.rotation.y = s * 0.66; }
  const talk = buildMouth(face, INK, K.dark ? 0xe0503a : 0xa81e14);
  // 披風與領
  const cape = mesh(new THREE.LatheGeometry([[1.9, 0.75], [2.5, 0.1], [2.75, -0.9], [3.15, -2.2], [3.5, -3.2]].map((p) => new THREE.Vector2(...p)), 48, Math.PI * 0.62, Math.PI * 0.76), new THREE.MeshPhysicalMaterial({ color: K.cape, roughness: 0.5, sheen: 1, sheenColor: K.cape, side: THREE.DoubleSide }), [0, 0, 0], g); cape.castShadow = true;
  const cushion = mesh(new THREE.SphereGeometry(1, 48, 24), LACQ, [0, -2.55, 0], g); cushion.scale.set(3, 0.75, 2.7); cushion.receiveShadow = true;
  const cord = mesh(new THREE.TorusGeometry(2.98, 0.09, 10, 80), GOLD, [0, -2.55, 0], g); cord.rotation.x = Math.PI / 2; cord.scale.y = 0.9;
  const plinth = mesh(new THREE.CylinderGeometry(3.4, 3.7, 1.6, 8), LACQ, [0, -4, 0], g); plinth.receiveShadow = true;
  const hands = [-1, 1].map((s) => { const h = mesh(new THREE.SphereGeometry(0.48, 28, 20), POR, [s * 2.7, -0.9, 1.2], g); h.castShadow = true; h.userData.s = s; return h; });
  c.hands = hands;
  c.crown = crownMesh(); head.add(c.crown); c.crown.position.set(0, 1.72, 0); c.crown.rotation.x = -0.08; if (kind !== 'king') { c.hat = hatFor(kind); head.add(c.hat); c.crown.visible = g.visible = false; }

  let blink = 2, eo = 1, bh = 0.62, ba = 0, yaw = 0, pitch = 0; const tgt = new V(), hv = new V();
  onTick((dt, t) => {
    if (!g.visible) return;
    const M = MOODS[c.mood], k = 1 - Math.exp(-dt * 10); blink -= dt; if (blink < -0.13) blink = 1.8 + Math.random() * 3.5;
    eo += ((blink < 0 && M[0] > 0.3 ? 0.08 : M[0]) - eo) * Math.min(1, k * 2.4); bh += (M[1] - bh) * k; ba += (M[2] - ba) * k;
    tgt.copy(c.look); if (c.follow) tgt.set(pointer.x * 9, 3 + pointer.y * 5, 8); if (c.mood === 'think') tgt.set(Math.sin(t * 0.9) * 4, 0, -2 + Math.cos(t * 0.7) * 3);
    const dx = tgt.x - g.position.x, dy = tgt.y - g.position.y, dz = Math.max(3, tgt.z - g.position.z);
    yaw += (THREE.MathUtils.clamp(Math.atan2(dx, dz), -0.7, 0.7) - yaw) * k * 0.5; pitch += (THREE.MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.4) - pitch) * k * 0.5;
    for (const e of eyes) { const y = e.userData.s * 0.33 + yaw * 0.3, p = 0.2 + pitch * 0.25; e.position.copy(surf(y, p, 0)); e.rotation.set(-p, y, 0); e.scale.y = eo; }
    for (const b of brows) { const y = b.userData.s * 0.34 + yaw * 0.25; b.position.copy(surf(y, bh - 0.04 + pitch * 0.2, 0.02)); b.rotation.set(0, y, Math.PI / 2 + b.userData.s * ba); }
    talk(M[3], k);
    const br = Math.sin(t * 1.7) * 0.045, jump = c.mood === 'happy' && !calm ? Math.abs(Math.sin(t * 7)) * 0.45 : 0;
    head.rotation.set(-pitch * 0.55 + 0.04, yaw * 0.75, c.mood === 'think' ? Math.sin(t * 1.3) * 0.09 : Math.sin(t * 0.8) * 0.025);
    head.position.y = br + jump + c.hop; head.scale.set(1 - br * 0.3, 1 + br * 0.4, 1 - br * 0.3);
    for (const h of hands) {
      const s = h.userData.s, w = Math.sin(t * 1.7 + s) * 0.08; hv.set(s * 2.75, -1.1 + w, 1.3);
      if (M[4] === 'chin' && s > 0) hv.set(0.95, -1.15 + w, 2.3); if (M[4] === 'up') hv.set(s * 2.95, 1.2 + Math.sin(t * 12 + s) * 0.15 * (c.mood === 'happy' ? 2 : 1), 0.9);
      if (s < 0 && c.throwHand) hv.set(-1.9, 2.6, 1.6); h.position.lerp(hv, Math.min(1, k * (c.throwHand ? 1.6 : 0.8)));
    }
  });
}
/** 給勝者戴上王冠 */
export function award(c) { c.crown.visible = true; c.hat.visible = false; tween(1.1, (k) => { c.crown.position.y = 1.72 + (1 - k) * 8; c.crown.rotation.y = (1 - k) * 7; }, ease.bounce); }
export const setMood = (m, c = king) => { if (c.mood !== m) { c.mood = m; if (m === 'shock') tween(0.45, (k) => (c.hop = Math.sin(k * Math.PI) * 0.9), ease.lin); } };
export const handPos = (c = king) => c.hands[0].getWorldPosition(new V());
