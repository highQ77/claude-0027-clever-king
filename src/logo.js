// 鑄金字：由字形算出距離場 → 圓弧倒角與刻線的高度圖 → 法線 → 金屬環境反射。每個字只算一次
const EM = 320, PAD = 56, N = EM + PAD * 2, done = new Map();
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ramp = (stops) => { const t = new Float32Array(257 * 3); const s = stops.map(([p, c]) => [p, hex(c)]); for (let i = 0; i <= 256; i++) { const v = i / 256; let k = 0; while (k < s.length - 2 && v > s[k + 1][0]) k++; const [a, A] = s[k], [b, B] = s[k + 1], f = Math.min(1, Math.max(0, (v - a) / (b - a))); for (let j = 0; j < 3; j++) t[i * 3 + j] = A[j] + (B[j] - A[j]) * f; } return t; };
// 反射環境由下（0）到上（1）：地面暗銅、地平線一道亮邊、天空暖金
const GOLD = ramp([[0, '#3d1404'], [0.2, '#8a4208'], [0.4, '#d98a1c'], [0.485, '#a85a0c'], [0.5, '#ffe28a'], [0.62, '#f2b136'], [0.8, '#ffdf86'], [1, '#fffbe6']]);
function edt(f) { // Felzenszwalb 距離轉換，f 為 0 或極大值
  const d = new Float32Array(N), v = new Int16Array(N), z = new Float32Array(N + 1), g = new Float32Array(N);
  const pass = (off, step) => { for (let i = 0; i < N; i++) g[i] = f[off + i * step]; let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9; for (let q = 1; q < N; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e9; } k = 0; for (let q = 0; q < N; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g[v[k]]; } for (let i = 0; i < N; i++) f[off + i * step] = d[i]; };
  for (let x = 0; x < N; x++) pass(x, N); for (let y = 0; y < N; y++) pass(y * N, 1); return f;
}
function blur(h, r) { const t = new Float32Array(h.length), w = 2 * r + 1; for (const [a, b, st] of [[h, t, 1], [t, h, N]]) for (let l = 0; l < N; l++) { const o = st === 1 ? l * N : l; let s = 0; for (let i = -r; i <= r; i++) s += a[o + Math.min(N - 1, Math.max(0, i)) * st]; for (let i = 0; i < N; i++) { b[o + i * st] = s / w; s += a[o + Math.min(N - 1, i + r + 1) * st] - a[o + Math.max(0, i - r) * st]; } } }
function cast(ch) {
  if (done.has(ch)) return done.get(ch);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, face = mk(), x = face.getContext('2d', { willReadFrequently: true }); x.font = `${EM}px Lubri`; const M = x.measureText(ch), A = M.fontBoundingBoxAscent, D = M.fontBoundingBoxDescent, base = PAD + (EM - A - D) / 2 + A; x.fillText(ch, (N - M.width) / 2, base);
  const img = x.getImageData(0, 0, N, N), px = img.data, f = new Float32Array(N * N); for (let i = 0; i < f.length; i++) f[i] = px[i * 4 + 3] > 127 ? 1e6 : 0; edt(f);
  const W = 10, h = new Float32Array(N * N); for (let i = 0; i < h.length; i++) { const d = Math.sqrt(f[i]), t = Math.min(1, d / W); h[i] = W * 0.85 * Math.sin((t * Math.PI) / 2) - (d > W ? 2.4 * Math.exp(-(((d - W - 2.5) / 1.7) ** 2)) : 0); } blur(h, 1); blur(h, 1); // 倒角內側再刻一圈細線
  for (let y = 1; y < N - 1; y++) for (let X = 1; X < N - 1; X++) { const i = y * N + X; if (!px[i * 4 + 3]) continue;
    const gx = (h[i - 1] - h[i + 1]) * 0.75, gy = (h[i - N] - h[i + N]) * 0.75, q = 1 / Math.hypot(gx, gy, 1), nx = gx * q, ny = gy * q, nz = q, v = (y - PAD) / EM, flat = Math.max(0, (nz - 0.9) * 10);
    let e = 0.5 - ny * nz * 0.95 + nx * 0.06 + (0.54 - v) * 0.62 + Math.sin(X * 0.021 + v * 5) * 0.025; e = Math.min(1, Math.max(0, e)); const c = ((e * 256) | 0) * 3;
    const sp = Math.max(0, (-0.34 * nx - 0.52 * ny + 0.78 * nz)) ** 70 * (1 - flat * 0.75) * 190, rim = Math.max(0, 0.45 * nx + 0.8 * ny) ** 3 * 70, grain = ((Math.sin(y * 127.1 + ((X / 23) | 0) * 311.7) * 43758.5) % 1) * 4 * flat;
    for (let j = 0; j < 3; j++) px[i * 4 + j] = GOLD[c + j] + sp * [1, 0.95, 0.8][j] + rim * [1, 0.22, 0.05][j] + grain; }
  x.putImageData(img, 0, 0);
  const tint = (col) => { const c = mk(), t = c.getContext('2d'); t.drawImage(face, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = col; t.fillRect(0, 0, N, N); return c; }, out = mk(), o = out.getContext('2d'), DEEP = 15;
  const dark = tint('#2a0705'); o.save(); o.shadowColor = '#000c'; o.shadowBlur = 20; o.shadowOffsetY = 12; o.drawImage(dark, 0, DEEP); o.restore(); const ring = (r, dy) => { for (let a = 0; a < 16; a++) o.drawImage(dark, Math.cos(a * 0.3927) * r, dy + Math.sin(a * 0.3927) * r); }; ring(3, DEEP);
  const side = ['#4a1206', '#6b2408', '#8f3d0c', '#b9651a']; for (let k = DEEP; k > 0; k--) { if (k === DEEP || k % 4 === 0) side.c = tint(side[Math.min(3, ((DEEP - k) / 4) | 0)]); o.drawImage(side.c, 0, k); } ring(1.6, 0); o.drawImage(face, 0, 0); // 厚度、描邊、正面
  done.set(ch, out); return out;
}
/** 把鑄金字放進元素；原本的文字保留作排版用途與後備 */
export function gild(el, ch) { const src = cast(ch), c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d').drawImage(src, 0, 0); c.className = 'gild'; el.textContent = ch; el.append(c); }
/** 利用空檔先算好之後會用到的字 */
export function prepare(text) { const q = [...text], next = () => { const c = q.shift(); if (!c) return; cast(c); later(next); }, later = window.requestIdleCallback || ((f) => setTimeout(f, 200)); later(next); }
