// 機靈王 AI 引擎：增量棋型評估 + 迭代加深 PVS + 置換表 + VCF（連續衝四）搜尋
// 規則：15x15、自由五子棋（連成五子或以上即勝，無禁手）
export const N = 15, CELLS = N * N;
const W = N + 8, SIZE = W * W;
const POS = new Int16Array(CELLS), CELL = new Int16Array(SIZE).fill(-1);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const p = (y + 4) * W + x + 4; POS[y * N + x] = p; CELL[p] = y * N + x;
}
const DIRS = [1, W, W + 1, W - 1];
const P3 = [1, 3, 9, 27, 81, 243, 729, 2187];
const OFF = [-4, -3, -2, -1, 1, 2, 3, 4];

// 棋型：在該空點落子後，該方向會形成什麼
export const T = { NONE: 0, WEAK: 1, TWO: 2, S3: 3, THREE: 4, FOUR: 5, OPEN4: 6, FIVE: 7 };
const TYPE = (() => {
  const memo = new Int8Array(6561).fill(-1);
  const digit = (i, k) => Math.floor(i / P3[k]) % 3;
  const solve = (i) => {
    if (memo[i] >= 0) return memo[i];
    let run = 1;
    for (let k = 3; k >= 0 && digit(i, k) === 1; k--) run++;
    for (let k = 4; k < 8 && digit(i, k) === 1; k++) run++;
    if (run >= 5) return (memo[i] = 7);
    let fives = 0, best = 0;
    for (let k = 0; k < 8; k++) if (digit(i, k) === 0) {
      const t = solve(i + P3[k]);
      if (t === 7) fives++; else if (t > best) best = t;
    }
    let r;
    if (fives >= 2) r = 6; else if (fives === 1) r = 5;
    else if (best === 6) r = 4; else if (best === 5) r = 3;
    else if (best === 4) r = 2; else if (best >= 2) r = 1; else r = 0;
    return (memo[i] = r);
  };
  for (let i = 0; i < 6561; i++) solve(i);
  return Uint8Array.from(memo);
})();
const WEIGHT = [0, 1, 5, 6, 16, 17, 60, 200];

export const WIN = 100000;
export const isMate = (s) => Math.abs(s) > WIN - 1000;

// 置換表
const TT_SIZE = 1 << 19, TT_MASK = TT_SIZE - 1;
let seed = 20250101;
const rnd32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z1 = [0, 1].map(() => Int32Array.from({ length: SIZE }, rnd32));
const Z2 = [0, 1].map(() => Int32Array.from({ length: SIZE }, rnd32));

export class Engine {
  constructor(search = true) { // 只做棋型判斷時不必配置置換表
    this.b = new Int8Array(SIZE).fill(3);           // 0 空 1 黑 2 白 3 界外
    this.idx = [0, 1].map(() => [0, 1, 2, 3].map(() => new Int16Array(SIZE)));
    const n = search ? TT_SIZE : 1; this.ttKey = new Int32Array(n); this.ttScore = new Int32Array(n);
    this.ttMeta = new Int32Array(n); // move | depth<<10 | flag<<18
    this.reset();
  }
  reset() {
    this.count = 0; this.h1 = 0; this.h2 = 0;
    this.sum = [0, 0]; this.cnt = [new Int32Array(8), new Int32Array(8)];
    for (let c = 0; c < CELLS; c++) this.b[POS[c]] = 0;
    for (let c = 0; c < CELLS; c++) {
      const p = POS[c];
      for (let d = 0; d < 4; d++) {
        let i = 0;
        for (let k = 0; k < 8; k++) if (this.b[p + OFF[k] * DIRS[d]] === 3) i += 2 * P3[k];
        for (let s = 0; s < 2; s++) {
          this.idx[s][d][p] = i; const t = TYPE[i]; this.cnt[s][t]++; this.sum[s] += WEIGHT[t];
        }
      }
    }
  }
  clearTT() { this.ttMeta.fill(0); this.ttKey.fill(0); }
  load(moves) { this.reset(); moves.forEach((c, i) => this.put(POS[c], i & 1)); }

  put(p, s) { this._own(p, -1); this.b[p] = s + 1; this._spread(p, s, 1); this.count++; this.h1 ^= Z1[s][p]; this.h2 ^= Z2[s][p]; }
  take(p) { const s = this.b[p] - 1; this._spread(p, s, -1); this.b[p] = 0; this._own(p, 1); this.count--; this.h1 ^= Z1[s][p]; this.h2 ^= Z2[s][p]; }
  _own(p, m) {
    for (let s = 0; s < 2; s++) for (let d = 0; d < 4; d++) {
      const t = TYPE[this.idx[s][d][p]]; this.cnt[s][t] += m; this.sum[s] += m * WEIGHT[t];
    }
  }
  _spread(p, s, m) {
    const b = this.b, A = this.idx[s], B = this.idx[1 - s], ca = this.cnt[s], cb = this.cnt[1 - s];
    for (let d = 0; d < 4; d++) {
      const st = DIRS[d], a = A[d], o = B[d];
      for (let k = 0; k < 8; k++) {
        const q = p - OFF[k] * st, v = b[q];
        if (v === 3) continue;
        const i0 = a[q], j0 = o[q], i1 = i0 + m * P3[k], j1 = j0 + 2 * m * P3[k];
        a[q] = i1; o[q] = j1;
        if (v === 0) {
          const t0 = TYPE[i0], t1 = TYPE[i1], u0 = TYPE[j0], u1 = TYPE[j1];
          if (t0 !== t1) { ca[t0]--; ca[t1]++; this.sum[s] += WEIGHT[t1] - WEIGHT[t0]; }
          if (u0 !== u1) { cb[u0]--; cb[u1]++; this.sum[1 - s] += WEIGHT[u1] - WEIGHT[u0]; }
        }
      }
    }
  }
  types(p, s) { const x = this.idx[s]; return [TYPE[x[0][p]], TYPE[x[1][p]], TYPE[x[2][p]], TYPE[x[3][p]]]; }
  // 攻擊等級：7 成五 6 活四/雙四 5 四三 4 雙三 3 單四 2 活三 1 其他
  level(p, s) {
    const x = this.idx[s]; let n4 = 0, n3 = 0;
    for (let d = 0; d < 4; d++) {
      const t = TYPE[x[d][p]];
      if (t === 7) return 7; if (t === 6) n4 += 2; else if (t === 5) n4++; else if (t === 4) n3++;
    }
    return n4 >= 2 ? 6 : n4 && n3 ? 5 : n3 >= 2 ? 4 : n4 ? 3 : n3 ? 2 : 1;
  }
  value(p, s) { const x = this.idx[s]; return WEIGHT[TYPE[x[0][p]]] + WEIGHT[TYPE[x[1][p]]] + WEIGHT[TYPE[x[2][p]]] + WEIGHT[TYPE[x[3][p]]]; }
  order(p, s) {
    const a = this.level(p, s), d = this.level(p, 1 - s);
    return ATT[a] + DEF[d] + this.value(p, s) * 2 + this.value(p, 1 - s) * 1.6;
  }
  find(s, min) {
    const x = this.idx[s], r = [];
    for (let c = 0; c < CELLS; c++) {
      const p = POS[c]; if (this.b[p]) continue;
      if (TYPE[x[0][p]] >= min || TYPE[x[1][p]] >= min || TYPE[x[2][p]] >= min || TYPE[x[3][p]] >= min) r.push(p);
    }
    return r;
  }
  near(p) {
    const b = this.b;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const v = b[p + dy * W + dx]; if (v === 1 || v === 2) return true; }
    return false;
  }
  moves(s, cap) {
    let list;
    if (this.cnt[1 - s][6] > 0) { // 對方下一手能成活四：只考慮防點與自己的衝四
      const set = new Set(this.find(1 - s, 5)); for (const p of this.find(s, 5)) set.add(p);
      list = [...set];
    } else {
      list = [];
      for (let c = 0; c < CELLS; c++) { const p = POS[c]; if (!this.b[p] && this.near(p)) list.push(p); }
    }
    const sc = list.map((p) => ({ p, v: this.order(p, s) })).sort((a, b) => b.v - a.v);
    return sc.length > cap ? sc.slice(0, cap) : sc;
  }

  // 連續衝四取勝。回傳 0 或獲勝所需手數；this.vcfMove 為首手
  vcf(s, depth) {
    if (this.cnt[s][7] > 0) { this.vcfMove = this.find(s, 7)[0]; return 1; }
    if (depth <= 0 || --this.vcfNodes < 0) return 0;
    let cand = this.find(s, 5);
    if (this.cnt[1 - s][7] > 0) {
      const f = this.find(1 - s, 7); if (f.length > 1) return 0;
      cand = cand.filter((p) => p === f[0]);
    } else if (this.cnt[s][6] > 0) { this.vcfMove = this.find(s, 6)[0]; return 3; }
    if (cand.length > 1) cand.sort((a, b) => this.value(b, s) - this.value(a, s));
    for (const p of cand) {
      this.put(p, s);
      let r = 0;
      const f = this.find(s, 7);
      if (this.cnt[1 - s][7] === 0 || (f.length && this.find(1 - s, 7).length === 0)) {
        if (f.length > 1) r = 1;
        else if (f.length === 1) { this.put(f[0], 1 - s); r = this.vcf(s, depth - 1); this.take(f[0]); }
      }
      this.take(p);
      if (r) { this.vcfMove = p; return r + 2; }
    }
    return 0;
  }

  search(s, depth, alpha, beta, ply) {
    if ((++this.nodes & 255) === 0 && performance.now() > this.deadline) this.stop = true;
    if (this.stop) return 0;
    const me = this.cnt[s], op = this.cnt[1 - s];
    if (me[7] > 0) return WIN - ply - 1;
    if (this.count >= CELLS) return 0;
    if (op[7] > 0) { // 必擋
      const f = this.find(1 - s, 7);
      if (f.length > 1) return -(WIN - ply - 2);
      this.put(f[0], s); const v = -this.search(1 - s, depth, -beta, -alpha, ply + 1); this.take(f[0]); return v;
    }
    if (me[6] > 0) return WIN - ply - 3;
    if (depth <= 0) {
      if (this.useVcf && me[5] > 1) { this.vcfNodes = 40; const r = this.vcf(s, 6); if (r) return WIN - ply - r; }
      return Math.round((this.sum[s] - this.sum[1 - s]) + this.sum[s] * 0.12 + 8);
    }
    const slot = this.h1 & TT_MASK, key = this.h2 ^ (s ? 0x5bd1e995 : 0); let ttMove = -1;
    if (this.ttKey[slot] === key && this.ttMeta[slot]) {
      const m = this.ttMeta[slot], d = (m >> 10) & 255, fl = m >> 18; ttMove = m & 1023;
      if (d >= depth) {
        let v = this.ttScore[slot]; if (v > WIN - 1000) v -= ply; else if (v < -WIN + 1000) v += ply;
        if (fl === 1 || (fl === 2 && v >= beta) || (fl === 3 && v <= alpha)) return v;
      }
    }
    const list = this.moves(s, depth >= 5 ? 18 : 13);
    if (!list.length) return 0;
    if (ttMove >= 0) { const i = list.findIndex((m) => m.p === ttMove); if (i > 0) list.unshift(list.splice(i, 1)[0]); }
    let best = -Infinity, bm = list[0].p; const a0 = alpha;
    for (let i = 0; i < list.length; i++) {
      const p = list[i].p; this.put(p, s);
      let v;
      if (i === 0) v = -this.search(1 - s, depth - 1, -beta, -alpha, ply + 1);
      else {
        const red = depth >= 3 && i > 4 && this.cnt[s][6] === 0 && this.cnt[s][7] === 0 ? 1 : 0;
        v = -this.search(1 - s, depth - 1 - red, -alpha - 1, -alpha, ply + 1);
        if (v > alpha && (red || v < beta)) v = -this.search(1 - s, depth - 1, -beta, -alpha, ply + 1);
      }
      this.take(p);
      if (this.stop) return 0;
      if (v > best) { best = v; bm = p; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    let sv = best; if (sv > WIN - 1000) sv += ply; else if (sv < -WIN + 1000) sv -= ply;
    this.ttKey[slot] = key; this.ttScore[slot] = sv;
    this.ttMeta[slot] = bm | (depth << 10) | ((best >= beta ? 2 : best > a0 ? 1 : 3) << 18);
    return best;
  }

  // 完整思考。回傳 { move, score, depth, pv, root }
  think(s, { ms = 1000, maxDepth = 12, vcf = true } = {}) {
    this.deadline = performance.now() + ms; this.stop = false; this.nodes = 0; this.useVcf = vcf; const hist = [];
    const out = (p, score, depth, pv, root = []) => ({ move: CELL[p], score, depth, hist, pv: (pv || [p]).map((q) => CELL[q]), root, nodes: this.nodes });
    if (this.count === 0) return out(POS[112], 10, 0);
    if (this.cnt[s][7] > 0) return out(this.find(s, 7)[0], WIN - 1, 1);
    const f = this.cnt[1 - s][7] > 0 ? this.find(1 - s, 7) : null;
    if (vcf && !f) {
      this.vcfNodes = 6000; const r = this.vcf(s, 18);
      if (r) return out(this.vcfMove, WIN - r, r);
    }
    let list = f ? f.map((p) => ({ p, v: 0 })) : this.moves(s, 24);
    if (!list.length) { const c = [...POS].filter((p) => !this.b[p]); return c.length ? out(c[0], 0, 0) : { move: -1, score: 0, depth: 0, pv: [], root: [] }; }
    let bestP = list[0].p, bestV = 0, done = 0, root = [];
    for (let d = 1; d <= maxDepth; d++) {
      let alpha = -WIN * 2; const scored = [];
      for (let i = 0; i < list.length; i++) {
        const p = list[i].p; this.put(p, s); let v;
        if (i === 0) v = -this.search(1 - s, d - 1, -WIN * 2, -alpha, 1);
        else { v = -this.search(1 - s, d - 1, -alpha - 1, -alpha, 1); if (v > alpha) v = -this.search(1 - s, d - 1, -WIN * 2, -alpha, 1); }
        this.take(p);
        if (this.stop) break;
        scored.push({ p, v });
        if (v > alpha) { alpha = v; bestP = p; bestV = v; }
      }
      if (this.stop) break; // 未完成的一層中，已改善的 bestP 仍可採用
      done = d; hist[d] = bestV;
      list = scored.map((x, i) => ({ ...x, i })).sort((a, b) => (b.p === bestP) - (a.p === bestP) || b.v - a.v || a.i - b.i);
      root = list.map((x) => ({ move: CELL[x.p], score: x.v }));
      if (isMate(bestV) || (f && d >= 6)) break;
    }
    return out(bestP, bestV, done, this.pv(bestP, s), root);
  }
  pv(p, s) {
    const line = [p]; this.put(p, s); let t = 1 - s;
    while (line.length < 7) {
      let q = -1;
      if (this.cnt[t][7]) { line.push(this.find(t, 7)[0]); break; }
      if (this.cnt[1 - t][7]) q = this.find(1 - t, 7)[0];
      else {
        const slot = this.h1 & TT_MASK, key = this.h2 ^ (t ? 0x5bd1e995 : 0);
        if (this.ttKey[slot] === key && this.ttMeta[slot]) q = this.ttMeta[slot] & 1023;
      }
      if (q < 0 || this.b[q]) break;
      line.push(q); this.put(q, t); t = 1 - t;
    }
    for (let i = line.length - 1; i >= 0; i--) if (this.b[line[i]]) this.take(line[i]);
    return line;
  }
}
const ATT = [0, 0, 60, 90, 900, 2500, 6000, 100000];
const DEF = [0, 0, 30, 40, 500, 1200, 3000, 50000];

// 依難度選手
export function pickMove(e, moves, level, ms) {
  e.load(moves); const s = moves.length & 1, n = moves.length;
  if (n === 0) return { move: 112, score: 0, depth: 0 };
  if (n === 1) { // 開局：貼著對手、朝中央
    const x = moves[0] % N, y = (moves[0] / N) | 0, c = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy; if ((dx || dy) && X >= 0 && Y >= 0 && X < N && Y < N) c.push([Y * N + X, Math.hypot(X - 7, Y - 7) + Math.random() * 1.5]);
    }
    c.sort((a, b) => a[1] - b[1]); return { move: c[0][0], score: 0, depth: 0 };
  }
  if (level === 'low') {
    // 只看一步，會手滑、會漏看對手的活三
    if (e.cnt[s][7]) return { move: CELL[e.find(s, 7)[0]], score: 0, depth: 1 };
    if (e.cnt[1 - s][7] && Math.random() < 0.93) return { move: CELL[e.find(1 - s, 7)[0]], score: 0, depth: 1 };
    const care = Math.random() < 0.6;
    let best = -1, bp = -1;
    for (let c = 0; c < CELLS; c++) {
      const p = POS[c]; if (e.b[p] || !e.near(p)) continue;
      const a = e.level(p, s), d = e.level(p, 1 - s);
      const v = ((a >= 6 ? 400 : 0) + (care && d >= 6 ? 300 : 0) + e.value(p, s) + e.value(p, 1 - s) * 0.7) * (0.45 + Math.random() * 0.75);
      if (v > best) { best = v; bp = p; }
    }
    if (bp < 0) bp = [...POS].find((p) => !e.b[p]);
    return { move: CELL[bp], score: 0, depth: 1 };
  }
  e.clearTT();
  if (level === 'mid') {
    const r = e.think(s, { ms: ms ?? 500, maxDepth: 3, vcf: false });
    if (!isMate(r.score) && r.root.length > 1) {
      const near = r.root.slice(0, 4).filter((m) => m.score >= r.score - 12);
      if (near.length) r.move = near[(Math.random() * near.length) | 0].move;
    }
    return r;
  }
  return e.think(s, { ms: ms ?? 2400, maxDepth: 16, vcf: true });
}


export function winLine(moves) {
  if (moves.length < 9) return null;
  const s = (moves.length - 1) & 1, set = new Set(moves.filter((_, i) => (i & 1) === s)), c = moves[moves.length - 1], x = c % N, y = (c / N) | 0;
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const line = [c];
    for (const m of [-1, 1]) for (let k = 1; ; k++) {
      const X = x + dx * k * m, Y = y + dy * k * m;
      if (X < 0 || Y < 0 || X >= N || Y >= N || !set.has(Y * N + X)) break;
      m < 0 ? line.unshift(Y * N + X) : line.push(Y * N + X);
    }
    if (line.length >= 5) return line;
  }
  return null;
}

// 描述某一手：形成的棋型、擋下的棋型
export function describe(e, before, c) {
  e.load(before); const s = before.length & 1, p = POS[c];
  const name = (o) => {
    const t = e.types(p, o), n4 = t.filter((v) => v === 5 || v === 6).length, n3 = t.filter((v) => v === 4).length;
    if (t.includes(7)) return '五連'; if (n4 >= 2) return '雙四'; if (n4 && n3) return '四三';
    if (t.includes(6)) return '活四'; if (n3 >= 2) return '雙三'; if (n4) return '衝四'; if (n3) return '活三'; return '';
  };
  // 棋型所在方向與等級，供特效使用；foes 是被這一手擋下的對手棋型
  const dirs = (o) => e.types(p, o).map((t, d) => [...[[1, 0], [0, 1], [1, 1], [-1, 1]][d], t]).filter((v) => v[2] >= 4).sort((a, b) => b[2] - a[2]);
  return { make: name(s), stop: name(1 - s), lines: dirs(s), foes: dirs(1 - s) };
}
export const toRate = (s) => (s > WIN - 1000 ? 1 : s < -WIN + 1000 ? 0 : 1 / (1 + Math.exp(-s / 140)));

// 全局評析：由後往前分析，結果共用置換表
export function analyze(e, moves, ms, onProgress) {
  const n = moves.length, won = !!winLine(moves), res = new Array(n + 1);
  e.clearTT();
  for (let t = n; t >= 0; t--) {
    const s = t & 1;
    if (t === n && (won || n >= CELLS)) res[t] = { score: won ? -WIN : 0, move: -1, pv: [] };
    else { e.load(moves.slice(0, t));       // 靜態評估偏向輪走方，所以固定讓葉節點都停在同一方，各手的勝率才能互相比較
      const r = e.think(s, { ms: ms * 0.6, maxDepth: 10 - (t & 1), vcf: true }), d = r.depth - ((t + r.depth) & 1), solid = isMate(r.score) || d < 1 || r.hist?.[d] === undefined;
      res[t] = { score: solid ? r.score : r.hist[d], move: r.move, pv: r.pv, actual: null };
      if (!solid && t < n && moves[t] !== r.move) { // 實際下的那手，用同樣深度比較
        e.deadline = performance.now() + ms * 0.4; e.stop = false; const p = POS[moves[t]]; e.put(p, s); const v = -e.search(1 - s, d - 1, -WIN * 2, WIN * 2, 1); e.take(p); if (!e.stop) res[t].actual = v;
      }
    }
    // 「必敗」受候選手數限制，不算嚴格證明；若實戰下一手後對方並無必勝，就以後續局面為準
    if (t < n && res[t].score < -WIN + 1000 && res[t + 1].score < WIN - 1000) res[t] = { score: Math.max(-WIN, -res[t + 1].score), move: moves[t], pv: [moves[t], ...res[t + 1].pv], actual: null };
    onProgress?.((n - t + 1) / (n + 1));
  }
  const black = res.map((r, t) => (t & 1 ? 1 - toRate(r.score) : toRate(r.score)));
  const items = moves.map((c, i) => {
    const s = i & 1, before = s ? 1 - black[i] : black[i], next = s ? 1 - black[i + 1] : black[i + 1];
    const after = next === 0 || next === 1 || res[i].actual === null || res[i].actual === undefined ? next : toRate(res[i].actual);
    const loss = c === res[i].move ? 0 : Math.max(0, before - after), d = describe(e, moves.slice(0, i), c);
    const prev = i >= 2 ? (s ? 1 - black[i - 1] : black[i - 1]) : 0.5;
    let grade = c === res[i].move || loss < 0.02 ? 'best' : loss < 0.08 ? 'good' : loss < 0.18 ? 'ok' : loss < 0.35 ? 'doubt' : 'bad';
    if (grade === 'best' && after === 1 && prev < 1) grade = 'kill';
    return { move: c, side: s, before, after, loss, grade, best: res[i].move, pv: res[i].pv, lost: before === 0, ...d };
  });
  return { black, items };
}
