import assert from 'node:assert';
import { Engine, pickMove, winLine, describe, analyze, isMate, CELLS } from '../src/engine.js';
const e = new Engine(), at = (x, y) => y * 15 + x;
// 增量狀態還原
const snap = () => JSON.stringify([e.sum, [...e.cnt[0]], [...e.cnt[1]], e.h1, e.h2, e.count]);
e.load([112, 113, 97, 98, 127]); const s0 = snap(); const r0 = e.think(1, { ms: 400 }); assert.equal(snap(), s0, '搜尋後狀態必須還原');
assert(!isMate(r0.score) || r0.score);
// 擋四 / 成五 / 防活三 / VCF
assert.equal(pickMove(e, [at(3,7), at(2,7), at(4,7), at(0,0), at(5,7), at(14,14), at(6,7)], 'high', 300).move, at(7,7));
assert.equal(pickMove(e, [at(3,7), at(0,0), at(4,7), at(14,0), at(5,7), at(0,14), at(6,7), at(14,14)], 'high', 300).move % 15 % 5, 2);
const d3 = pickMove(e, [at(6,7), at(0,0), at(7,7), at(14,0), at(8,7)], 'high', 500).move;
assert([at(4,7), at(5,7), at(9,7), at(10,7)].includes(d3), '應防活三');
assert.equal(describe(e, [at(6,7), at(0,0), at(7,7), at(14,0)], at(8,7)).make, '活三');
assert.equal(winLine([0,15,1,16,2,17,3,18,4]).length, 5);
// 新手教學：每題的正解都要真的達成題目所說的效果，且其他點不會更好
{ const { LESSONS, lessonMoves } = await import('../src/lessons.js'), want = [['make', '五連'], ['stop', '五連'], ['stop', '活四'], ['make', '活四'], ['make', '雙三']];
  LESSONS.forEach((l, i) => { const m = lessonMoves(l), [key, val] = want[i]; assert.equal(l.b.length, l.w.length); assert.equal(new Set(m).size, m.length); assert.equal(winLine(m), null);
    const hits = [...Array(CELLS).keys()].filter((c) => !m.includes(c) && describe(e, m, c)[key] === val); assert(l.ok.every((c) => hits.includes(c)), `第 ${i + 1} 課 ${key}: ${JSON.stringify(l.ok.map((c) => describe(e, m, c)))}`); if (!l.make) assert.deepEqual([...hits].sort(), [...l.ok].sort(), `第 ${i + 1} 課正解不完整 ${hits}`); }); }
if (process.argv[2] === '0') { console.log('單元測試通過'); process.exit(0); }
console.log('單元測試通過');

const play = (a, b) => { const m = []; while (m.length < CELLS) { const lv = m.length & 1 ? b : a; const r = pickMove(e, m, lv, lv === 'high' ? 250 : 200); assert(r.move >= 0 && !m.includes(r.move)); m.push(r.move); if (winLine(m)) return [(m.length - 1) & 1, m]; } return [-1, m]; };
// 用法：node test/engine.test.mjs [局數] [配對，例如 high-mid]；分開執行可平行跑
const G = +process.argv[2] || 10; let last;
for (const [a, b] of [['mid', 'low'], ['high', 'mid'], ['high', 'low']].filter((p) => !process.argv[3] || process.argv[3] === p.join('-'))) {
  let w = 0, l = 0, len = 0;
  for (let g = 0; g < G; g++) { const sw = g & 1; const [r, m] = sw ? play(b, a) : play(a, b); last = m; len += m.length; if (r === (sw ? 1 : 0)) w++; else if (r >= 0) l++; }
  console.log(`${a} vs ${b}: ${w} 勝 ${l} 負 ${G - w - l} 和，平均 ${(len / G).toFixed(0)} 手`);
}
const t = performance.now(), an = analyze(e, last, 120);
console.log('評析', last.length, '手', Math.round(performance.now() - t), 'ms', an.black.map((v) => Math.round(v * 100)).join(' '));
console.log(an.items.map((i) => i.grade).join(' '));
e.clearTT(); e.load([112, 98, 113, 111, 127, 97, 128]); const r = e.think(1, { ms: 2400, maxDepth: 16 }); console.log('high 深度', r.depth, '節點', r.nodes, r.score);
