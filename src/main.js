import './cursors.js';
import { T, big, bigLetters, isEn, setLang } from './i18n.js';
import WORKER from 'worker:./worker.js';
import { Engine, winLine, describe, CELLS } from './engine.js';
import * as THREE from 'three';
import { cinema, scenePass, composer, renderer, start, warm, fly, tween, wait, ease, camera, view, calm, onTick, toScreen } from './core.js';
import { buildSky, buildBoard, buildChar, king, duo, cast, award, setMood, handPos, grid } from './world.js';
import * as S from './stones.js';
import * as net from './net.js';
import { play as fx, eventOf, LOOK, TINTS } from './events.js';
import { gild, prepare } from './logo.js';
import { LESSONS, lessonMoves } from './lessons.js';
import { sfx, unlock, toggleSound, soundOn, toggleMusic, musicOn, musicFor, musicState } from './audio.js';

const $ = (q) => document.querySelector(q), $$ = (q) => [...document.querySelectorAll(q)];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('jlw.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('jlw.' + k, JSON.stringify(v)); } catch {} } };
const eng = new Engine(false), LV = { low: '低', mid: '中', high: '高' }, SIDE = ['黑', '白'];
const coord = (c) => 'ABCDEFGHIJKLMNO'[c % 15] + (15 - Math.floor(c / 15));
const pickOne = (a) => a[(Math.random() * a.length) | 0];
let page = 'load', busy = true;
const NAME = ['小黑', '小白'];
function gaze(c) { for (const a of [king, ...duo]) { a.follow = c < 0; if (c >= 0) { const [x, z] = S.xz(c); a.look.set(x, 0, z); } } }

// ── AI worker ──
let wk, jobs = new Map(), jid = 0;
function boot() { wk = new Worker(URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }))); wk.onmessage = ({ data: d }) => { const j = jobs.get(d.id); if (!j) return; if (d.progress !== undefined) j.p?.(d.progress); else { jobs.delete(d.id); j.ok(d.result); } }; }
const ask = (msg, p) => new Promise((ok) => { const id = ++jid; jobs.set(id, { ok, p }); wk.postMessage({ id, ...msg }); });
function abort() { if (jobs.size) { wk.terminate(); jobs.clear(); boot(); } } // 被放棄的 promise 不再繼續

// ── 轉場：暗幕淡入，金字浮現，一道光掃過，淡出 ──
const veil = $('#veil'), SOFT = 'cubic-bezier(.2,.75,.2,1)'; let logoSeen = false;
// 開場：第二次以後走短版；任何時候點一下或按鍵都能跳過
let skip; const skipped = new Promise((r) => (skip = r));
/** 排入鑄金字；英文以單字為單位，手機可分兩行 */
function letter(box, text) {
  const latin = /[A-Z]/.test(text), put = (f) => (latin ? text.split(' ').map((w) => `<b class="wd">${f(w)}</b>`).join(' ') : f(text)), chars = [...text.replace(/ /g, '')];
  box.innerHTML = put((w) => [...w].map(() => '<span></span>').join('')) + `<em aria-hidden="true">${put((w) => w)}</em>`; box.querySelectorAll('span').forEach((e, i) => gild(e, chars[i])); return latin;
}
function title() { const h = $('h1'); h.classList.toggle('latin', letter(h, big('機靈王'))); h.setAttribute('aria-label', T('機靈王')); }
async function go(to, word, setup) {
  busy = true; const logo = word === '機靈王', full = logo && !logoSeen; logoSeen ||= logo;
  const s = logo ? 0.65 : 0.82, box = $('#veil .vw'), crown = $('#veil svg'), line = $('#veil i'), play = (el, kf, dur, delay = 0, easing = SOFT) => el.animate(kf, { duration: calm ? 1 : dur * s * 1000, delay: calm ? 0 : delay * s * 1000, easing, fill: 'both' });
  const latin = letter(box, big(word)); veil.classList.toggle('latin', latin); veil.classList.toggle('logo', logo); crown.style.display = logo ? '' : 'none'; veil.hidden = false; line.style.opacity = 0;
  const letters = $$('#veil span'); letters.forEach((e) => (e.style.opacity = 0)); crown.style.opacity = 0;
  await veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out', fill: 'both' }).finished;
  $$('.page').forEach((p) => (p.hidden = p.id !== to)); $('#loading')?.remove(); page = to; musicFor(to); document.body.dataset.page = ''; document.body.classList.remove('cine'); setup?.(); grid.hover.z = 0; S.ghost(-1);
  await wait(0.03, true); view.covered = true;
  letters.forEach((e, k) => play(e, [{ opacity: 0, transform: 'translateY(.16em) scale(1.05)' }, { opacity: 1, transform: 'none' }], 0.8, k * (latin ? 0.05 : 0.11)));
  play(line, [{ opacity: 0, transform: 'scaleX(0)' }, { opacity: 1, transform: 'scaleX(1)' }], 0.9, 0.2); sfx.reveal();
  if (logo) play(crown, [{ opacity: 0, transform: 'translate(-50%,-55%) rotate(-7deg)' }, { opacity: 1, transform: 'translate(-50%,0)' }], 0.7, 0.62);
  play($('#veil em'), [{ backgroundPosition: '135% 0' }, { backgroundPosition: '-35% 0' }], 0.85, logo ? 0.85 : 0.5, 'ease-in-out');
  const hold = wait(1.12, true); // 含淡入淡出，過場全長約 2 秒
  await (full ? Promise.race([hold, skipped]) : hold);
  view.covered = false; void document.body.offsetWidth; document.body.dataset.page = to; const f = fly(to, 1.7); await wait(0.05, true);
  const out = veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: 'ease-in-out', fill: 'both' }); play($('#veil div'), [{ transform: 'none' }, { transform: 'scale(1.035)' }], 0.48 / s, 0, 'ease-in');
  await out.finished; veil.hidden = true; veil.getAnimations({ subtree: true }).forEach((a) => a.cancel()); busy = false; return f;
}

// ── 選單 ──
let level = store.get('level', 'mid'), mySide = store.get('side', 0); if (!LV[level]) level = 'mid';
const faces = { low: 'sleepy', mid: 'smug', high: 'fierce' };
function menuState() {
  const rec = store.get('rec', {});
  $$('[data-level]').forEach((b) => { b.setAttribute('aria-pressed', b.dataset.level === level); const r = rec[b.dataset.level]; b.querySelector('em').textContent = r ? T('{0} 勝 {1} 負', r[0], r[1]) : T('尚未交手'); });
  $$('[data-side]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.side === mySide)); $('#lastReview').hidden = !store.get('last', null);
  const sv = saved(); $('#resume').hidden = !sv; if (sv) $('#resume').textContent = T('繼續上局 · {0}階第 {1} 手', T(LV[sv.level]), sv.moves.length);
}
$$('[data-level]').forEach((b) => { b.onclick = () => { level = b.dataset.level; store.set('level', level); menuState(); setMood(faces[level]); tween(0.4, (k) => (king.hop = Math.sin(k * Math.PI) * 0.5), ease.lin); };
  b.onpointerenter = () => setMood(faces[b.dataset.level]); b.onpointerleave = () => page === 'menu' && setMood(faces[level]); });
$$('[data-side]').forEach((b) => (b.onclick = () => { mySide = +b.dataset.side; store.set('side', mySide); menuState(); }));
$('#go').onclick = () => newGame(); $('#again').onclick = $('#again2').onclick = () => again();
$('#lastReview').onclick = () => { const l = store.get('last', null); if (l) review(l); };
$('#toReview').onclick = () => review(G.record);
$$('[data-act=menu]').forEach((b) => (b.onclick = () => (D.on && page === 'game' && !G.over ? popup('離開會結束這場對戰。', ['離開', toMenu], ['留下']) : toMenu())));
function toMenu() { if (busy) return; leaveDuo(); G.id++; R.id++; stopPlay(); abort(); return go('menu', '機靈王', () => { S.showNumbers(false); S.sweep(true); decor(); cast('king'); gaze(-1); setMood(faces[level]); menuState(); }); }
const DECOR = [39, 54, 53, 68, 67, 82, 66, 81, 25, 40, 52, 96, 71, 86, 110]; // 選單前景擺設
function decor() { S.setBoard(DECOR, DECOR.length); S.setMark(-1); }

// ── 對局 ──
const G = { duo: false, id: 0, moves: [], turn: 0, over: true, t0: 0, record: null, hints: 0 };
const LINES = {
  start: { low: ['呼啊……你先，我瞇一下。', '輕輕下就好，我剛睡醒。'], mid: ['來吧，我會認真看。', '別急，每一手我都記著。'], high: ['今天不留情面。', '我已經算到很後面了。'] },
  think: ['嗯……', '讓我想想。', '這裡，還是那裡？'], shock: ['等等，你什麼時候連起來的？', '這手有點痛！', '糟，得擋。'], attack: ['這條線，看到了嗎？', '你該擋了。', '嘿嘿，連起來了。'],
  sure: ['結局我已經看到了。', '再走幾步你就懂了。'], block: ['想連？沒門。', '這裡先封住。'], undo: ['好吧，就這一次。', '反悔？我當沒看見。'], win: ['王冠還是我的！', '承讓，承讓。'], lose: ['我的王冠！', '還給我啦！'], draw: ['下滿了？真難得。'],
};
let sayT, sayer = null; function say(k, hold = 3200) { const el = $('#say'), a = LINES[k]; sayer = null; el.textContent = T(pickOne(Array.isArray(a) ? a : a[level])); el.classList.remove('off'); clearTimeout(sayT); sayT = setTimeout(() => el.classList.add('off'), hold); }
const mouthAt = new THREE.Vector3(2.7, 3.2, -10);
onTick(() => { if (page !== 'game') return; const el = $('#say'), left = sayer === duo[0]; if (sayer) mouthAt.set(sayer.g.position.x + (left ? -1.7 : 1.7), 3.6, -10); else mouthAt.set(2.7, 3.2, -10); el.classList.toggle('l', left); let [x, y] = toScreen(mouthAt); if (left) x -= el.offsetWidth; el.style.left = Math.max(12, Math.min(view.w - el.offsetWidth - 12, x)) + 'px'; el.style.top = Math.max(62, Math.min(view.h * 0.6, y + (G.over && view.w < 700 ? 64 : 0))) + 'px'; });
function hintMode() { const b = $('#hintBtn'); b.querySelector('use').setAttribute('href', G.duo ? '#i-emo' : '#i-hint'); b.lastElementChild.textContent = T(G.duo ? '說話' : '提示'); $('#resign').lastElementChild.textContent = T('認輸'); $('#emo').hidden = true; }
function hud() {
  cursor();
  $('.lv span').textContent = G.moves.length ? T('第 {0} 手', G.moves.length) : ''; $('#pYou span').textContent = G.over ? '' : T(G.turn === mySide ? '輪到你' : '等待中'); $('#pKing span').textContent = G.over ? '' : T(G.turn === mySide ? '等待中' : '思考中');
  $('#pYou').classList.toggle('on', !G.over && G.turn === mySide); $('#pKing').classList.toggle('on', !G.over && G.turn !== mySide);
  $('#pYou b').textContent = G.duo ? T('{0}（你）', T(NAME[mySide])) : T('你'); $('#pKing b').textContent = T(G.duo ? NAME[1 - mySide] : '機靈王'); if (G.duo && !D.up && !G.over) $('#pKing span').textContent = T('連線中斷');
  document.title = T(document.hidden && canPlay() && G.duo ? '輪到你了 · 機靈王' : '機靈王');
  const mine = !G.over && G.turn === mySide && !G.lock; $('#undo').disabled = !mine || G.moves.length < 2; $('#hintBtn').disabled = !mine; $('#resign').disabled = !mine || G.moves.length < 4;
  if (G.duo) { $('#undo').disabled = G.over || G.lock || !D.up || !undoable(mySide); $('#hintBtn').disabled = !D.up; if (!D.up) $('#resign').disabled = true; }
}
async function newGame(from) { // from：存檔，省略則開新局
  if (busy) return; G.id++; R.id++; stopPlay(); abort(); const same = page === 'game', id = G.id;
  const n = from?.moves.length || 0; Object.assign(G, { moves: n ? [...from.moves] : [], turn: n & 1, over: false, lock: true, hints: 0, t0: Date.now() - (from?.t || 0) });
  const set = () => { $('#result').hidden = true; cast(G.duo ? 'duo' : 'king'); $('.lv b').textContent = G.duo ? `${D.score[0]} : ${D.score[1]}` : T('{0}階', T(LV[level])); hintMode(); $('#pYou .st').className = 'st ' + 'bw'[mySide]; $('#pKing .st').className = 'st ' + 'wb'[mySide]; $('#tip').textContent = ''; $('#say').textContent = ''; gaze(-1); setMood(faces[level]); duo.forEach((c) => setMood('idle', c)); hud(); };
  if (same) { set(); busy = true; const f = fly('game', 1.3); await S.sweep(); await f; busy = false; } else await go('game', n ? '續局' : '開局', () => { S.showNumbers(false); S.sweep(true); if (n) { S.setBoard(G.moves, n); S.setMark(G.moves[n - 1]); } set(); }); save();
  if (id !== G.id) return; G.lock = false; hud(); const how = T(matchMedia('(pointer:coarse)').matches ? '點一下預覽，再點一次落子' : '點擊交叉點落子');
  if (G.duo) { D.ready = D.g; $('#tip').textContent = n ? '' : mySide ? T('你是小白，等小黑先下') : T('你是小黑，先手。{0}', how); turnMood(); return pump(); }
  say('start');
  if (G.turn !== mySide) kingTurn(id); else { setMood('idle'); $('#tip').textContent = how; }
}
const POWER = { 五連: 3, 雙四: 2.6, 四三: 2.4, 活四: 2.4, 雙三: 2, 衝四: 1.8, 活三: 1.5 };
async function place(c, id) {
  const side = G.turn, mine = side === mySide, info = describe(eng, G.moves, c); G.moves.push(c); save(); G.lock = true; S.ghost(-1); S.hint(-1); grid.hover.z = 0; hud();
  gaze(c); let from; if (G.duo) { const a = duo[side]; closeAsk('undo'); $('#tip').textContent = ''; a.throwHand = 1; await wait(mine ? 0.13 : 0.26); if (id !== G.id) return (a.throwHand = 0); from = handPos(a); a.throwHand = 0; }
  else if (!mine) { king.throwHand = 1; await wait(0.26); if (id !== G.id) return (king.throwHand = 0); from = handPos(); king.throwHand = 0; }
  const power = POWER[info.make] || 1;
  await S.drop(c, side, G.moves.length, { from, power, tint: TINTS[eventOf(info)], hit: (s) => id === G.id && showEvent(s, info) });
  if (id !== G.id) return; S.setMark(c);
  const line = winLine(G.moves); if (line || G.moves.length >= CELLS) return finish(line ? side : -1, line, id);
  G.turn = 1 - side; G.lock = false; hud();
  if (G.duo) { gaze(-1); turnMood(); if (power > 1.4) { setMood('smug', duo[side]); setMood('shock', duo[1 - side]); } return pump(); }
  if (mine) { if (power > 1) { setMood('shock'); say('shock'); await wait(0.6); if (id !== G.id) return; } kingTurn(id); }
  else { king.follow = true; if (power > 1.4) { setMood('smug'); say('attack'); } else if (info.stop && Math.random() < 0.6) { setMood('smug'); say('block'); } else setMood('idle'); }
}
/** 這一手若觸發事件，播放專屬特效與字樣 */
function showEvent(s, info) { const ev = eventOf(info); if (!ev) return; fx(ev, { x: s.x, z: s.z, side: s.side, lines: info.lines, foes: info.foes }); callout(ev); }
function callout(t) { const s = document.createElement('span'), [a, b, c] = LOOK[t]; s.textContent = T(t); s.style.cssText = `--a:${a};--b:${b};--c:${c}`; if (/^[擋破]/.test(t)) s.className = 'sm'; $('#callout').replaceChildren(s); setTimeout(() => s.remove(), 1200); }
async function kingTurn(id) {
  setMood('think'); if (Math.random() < 0.22) say('think', 1600);
  const [r] = await Promise.all([ask({ type: 'pick', moves: G.moves, level }), wait(0.65)]); if (id !== G.id) return;
  if (level === 'high' && r.score > 90000 && !G.sure) { G.sure = true; say('sure'); } await place(r.move, id);
}
async function finish(winner, line, id, resigned) {
  G.over = true; G.lock = true; G.sure = false; save(); hud(); $('#tip').textContent = ''; const me = winner === mySide, rec = store.get('rec', {}), r = G.duo ? D.score : (rec[level] ||= [0, 0]); if (winner >= 0) r[me ? 0 : 1]++; if (!G.duo) store.set('rec', rec); closeAsk();
  G.record = { moves: [...G.moves], side: mySide, level, winner, resigned: !!resigned, duo: G.duo }; if (G.moves.length > 3) store.set('last', G.record);
  if (G.duo) { $('.lv b').textContent = `${D.score[0]} : ${D.score[1]}`; duo.forEach((c, i) => setMood(winner < 0 ? 'idle' : i === winner ? 'happy' : 'shock', c)); } else if (winner < 0) say('draw', 5000); else { setMood(me ? 'shock' : 'happy'); say(me ? 'lose' : 'win', 5000); }
  if (resigned) fx('認輸');
  if (line) { document.body.classList.add('cine'); const v = S.victory(line, winner, me && !G.duo, me); { const [x, z] = S.xz(line[0]); wait(0.5, true).then(() => id === G.id && fx('五連', { x, z, to: S.xz(line.at(-1)) })); } fly('win', 1.6); await v; if (id !== G.id) return; await wait(G.duo ? 1.4 : 1.2); if (id !== G.id) return; if (!G.duo) { fly('close', 1.5); await wait(1.7); } if (me && id === G.id) setMood('sad'); } else await wait(G.duo ? 0.4 : 1);
  if (id !== G.id) return; if (G.duo) { fly('champ', 1.5); if (winner >= 0) { setMood('sad', duo[1 - winner]); await wait(0.9); if (id !== G.id) return; award(duo[winner]); await wait(0.45); if (id !== G.id) return; sfx.stone(1, 2.4); } await wait(0.7); }
  if (id !== G.id) return; document.body.classList.remove('cine'); const sec = Math.round((Date.now() - G.t0) / 1000);
  $('#rTitle').textContent = winner < 0 ? T('平手') : !G.duo && me ? T('王冠歸你') : T('{0}獲勝', T(G.duo ? NAME[winner] : '機靈王')); $('#rText').innerHTML = [G.duo ? ['你比對手', `${D.score[0]} : ${D.score[1]}`] : ['難度', T('{0}階', T(LV[level]))], ['手數', G.moves.length], ['用時', `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`]].map(([a, b]) => `<div><dt>${T(a)}</dt><dd>${b}</dd></div>`).join('');
  againState(); $('#toReview').disabled = G.moves.length < 4; $('#result').hidden = false; $('#toReview').focus({ preventScroll: true });
}
const rewindFx = () => { const [x, z] = S.xz(G.moves.at(-1)); fx('悔棋', { x, z }); };
$('#undo').onclick = () => { if (G.duo) return askUndo(); if (G.lock || G.over || G.turn !== mySide || G.moves.length < 2) return; rewindFx(); for (let i = 0; i < 2; i++) S.lift(G.moves.pop()); S.hint(-1); S.setMark(G.moves.at(-1) ?? -1); save(); say('undo'); setMood('smug'); hud(); };
$('#hintBtn').onclick = async () => { if (G.duo) return void ($('#emo').hidden = !$('#emo').hidden); if (G.lock || G.over) return; const id = G.id; G.lock = true; hud(); $('#tip').textContent = T('軍師推算中'); const r = await ask({ type: 'pick', moves: G.moves, level: 'high', ms: 1100 }); if (id !== G.id) return; G.lock = false; hud(); S.hint(r.move); $('#tip').textContent = T('建議下在 {0}', coord(r.move)); };
let rT; $('#resign').onclick = (e) => { const b = e.currentTarget; if (G.lock || G.over) return; if (b.dataset.sure) { delete b.dataset.sure; b.lastElementChild.textContent = T('認輸'); clearTimeout(rT); if (G.duo) { if (!D.up) return; D.res = mySide; net.send({ t: 'resign', g: D.g }); } finish(1 - mySide, null, G.id, true); } else { b.dataset.sure = 1; b.lastElementChild.textContent = T('確定'); rT = setTimeout(() => { delete b.dataset.sure; b.lastElementChild.textContent = T('認輸'); }, 2600); } };

// ── 盤面輸入 ──
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1), hit = new THREE.Vector3(), nd = new THREE.Vector2();
function cellAt(e) { nd.set((e.clientX / view.w) * 2 - 1, 1 - (e.clientY / view.h) * 2); ray.setFromCamera(nd, camera); if (!ray.ray.intersectPlane(plane, hit)) return -1; const x = Math.round(hit.x) + 7, y = Math.round(hit.z) + 7; return x < 0 || y < 0 || x > 14 || y > 14 ? -1 : y * 15 + x; }
const canPlay = () => (page === 'learn' ? !busy && L.wait : page === 'game' && !busy && !G.lock && !G.over && G.turn === mySide && (!G.duo || D.up));
let cur = -1;
function aim(c) { cur = c; if (!canPlay() || c < 0 || G.moves.includes(c)) { S.ghost(-1); grid.hover.z = 0; return false; } const [x, z] = S.xz(c); grid.hover.set(x, z, 1); S.ghost(c, mySide); gaze(c); return true; }
const st = $('#stage'); let down = null, aimed = false;
function cursor() { const c = canPlay() ? (aimed ? 'bw'[mySide] : '') : page === 'game' && !G.over ? 'wait' : ''; if (st.dataset.cur !== c) st.dataset.cur = c; }
st.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { aimed = aim(cellAt(e)); cursor(); } });
st.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && aim(-1));
st.addEventListener('pointerdown', (e) => { unlock(); down = [e.clientX, e.clientY, cur]; });
st.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 14) return; const c = cellAt(e), prev = down[2]; down = null; if (!aim(c)) return; if (e.pointerType === 'touch' && prev !== c) return sfx.ui(); commit(c); });
function commit(c) { if (!canPlay() || G.moves.includes(c)) return; cur = -1; if (page === 'learn') return void answer(c); $('#tip').textContent = ''; if (G.duo) net.send({ t: 'move', g: D.g, n: G.moves.length, c }); place(c, G.id); }
addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (page === 'review' && d && d[0] && !busy) { e.preventDefault(); stopPlay(); show(R.n + d[0]); }
  if ((page !== 'game' && page !== 'learn') || document.activeElement !== st) return;
  if (d) { e.preventDefault(); const c = cur < 0 ? 112 : cur, x = Math.min(14, Math.max(0, (c % 15) + d[0])), y = Math.min(14, Math.max(0, Math.floor(c / 15) + d[1])); aim(cur < 0 ? 112 : y * 15 + x); }
  if ((e.key === 'Enter' || e.key === ' ') && cur >= 0) { e.preventDefault(); commit(cur); }
});
addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
// 滑過按鈕的音效：只在滑鼠進入新的可用按鈕時響，快速掃過不會連成一片
let hoverAt = 0; document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const b = e.target.closest?.('button'); if (!b || b.disabled || b.contains(e.relatedTarget) || e.timeStamp - hoverAt < 45) return; hoverAt = e.timeStamp; sfx.hover([...b.parentElement.children].indexOf(b)); });
// 標題金字的反光跟著滑鼠走
const h1 = $('h1'); addEventListener('pointermove', (e) => { if (page !== 'menu' || e.pointerType === 'touch') return; const r = h1.getBoundingClientRect(); h1.style.setProperty('--mx', Math.round(((e.clientX - r.left) / r.width) * 100)); h1.style.setProperty('--my', Math.round(((e.clientY - r.top) / r.height) * 100)); });
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.id !== 'sound') sfx.ui(); });
const sb = $('#sound'), snd = () => { sb.setAttribute('aria-pressed', soundOn()); sb.querySelector('use').setAttribute('href', soundOn() ? '#i-on' : '#i-off'); sb.setAttribute('aria-label', T(soundOn() ? '音效開啟' : '音效關閉')); }; sb.onclick = () => { unlock(); toggleSound(); snd(); }; snd();
const mb = $('#music'), mst = () => { mb.setAttribute('aria-pressed', musicOn()); mb.setAttribute('aria-label', T(musicOn() ? '音樂開啟' : '音樂關閉')); }; mb.onclick = () => { unlock(); toggleMusic(); mst(); }; mst();

// ── 介面微動態：點擊漣漪、卡片傾斜、換字浮現 ──
const rip = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'ripple' }));
addEventListener('pointerdown', (e) => { if (calm || !e.target.closest?.('button:not(:disabled)')) return; const at = `translate(${e.clientX}px,${e.clientY}px)`; rip.animate([{ opacity: 0.9, transform: at + ' scale(.12)' }, { opacity: 0, transform: at + ' scale(1)' }], { duration: 480, easing: 'cubic-bezier(.1,.7,.3,1)' }); });
$$('.levels button').forEach((b) => { const tilt = (x, y) => { b.style.setProperty('--ry', x + 'deg'); b.style.setProperty('--rx', y + 'deg'); }; b.addEventListener('pointermove', (e) => { if (calm || e.pointerType !== 'mouse') return; const r = b.getBoundingClientRect(); tilt(((e.clientX - r.left) / r.width - 0.5) * 16, (0.5 - (e.clientY - r.top) / r.height) * 14); }); b.addEventListener('pointerleave', () => tilt(0, 0)); });
function soft(...els) { if (!calm) els.forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: i * 55, easing: 'cubic-bezier(.2,1,.3,1)', fill: 'backwards' })); }

// ── 語系與關於 ──
const langKey = () => { $('#lang').textContent = isEn() ? '中文' : 'EN'; $('#lang').setAttribute('aria-label', isEn() ? '切換為中文' : 'Switch to English'); $('#lang').lang = isEn() ? 'zh-Hant' : 'en'; };
$('#lang').onclick = () => { setLang(isEn() ? 'zh' : 'en'); title(); langKey(); copyLabel(); emoBar(); snd(); mst(); menuState(); prepare(bigLetters()); $('#menu').animate([{ opacity: 0.2 }, { opacity: 1 }], 350); }; langKey();
const about = $('#about'); let aboutFrom = null;
function openAbout(on) { if (on) aboutFrom = document.activeElement; about.hidden = !on; $('#menu').inert = $('#nav').inert = on; if (on) $('#aClose').focus({ preventScroll: true }); else aboutFrom?.focus({ preventScroll: true }); }
$('#aboutBtn').onclick = () => openAbout(true); $('#aClose').onclick = () => openAbout(false); about.onclick = (e) => e.target === about && openAbout(false); $('#aLearn').onclick = () => { openAbout(false); $('#learnBtn').click(); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !about.hidden) openAbout(false); });

// ── 新手教學：五題，實際下子作答 ──
const L = { n: 0, wait: false };
$('#learnBtn').onclick = () => { if (!busy) go('learn', '教學', () => { G.over = true; mySide = 0; cast('king'); lesson(0); }); };
function lesson(n) {
  const l = LESSONS[(L.n = n)]; G.id++; G.moves = lessonMoves(l); G.turn = 0; L.wait = true; cur = -1; S.sweep(true); S.setBoard(G.moves, G.moves.length); S.setMark(-1); if (l.show) S.hint(l.ok[0]); gaze(-1); setMood('idle');
  $('#lStep').textContent = `${n + 1} / ${LESSONS.length}`; $('#lTitle').textContent = T(l.t); $('#lText').textContent = T(l.p); if (n) soft($('#lStep'), $('#lTitle'), $('#lText')); const m = $('#lMsg'); m.className = ''; m.textContent = T(matchMedia('(pointer:coarse)').matches ? '點一下預覽，再點一次落子' : '在棋盤上點一下作答'); $('#lPrev').disabled = !n; const b = $('#lNext'); b.hidden = false; b.className = 'ghost'; b.textContent = T('跳過'); $('#lPlay').hidden = true;
}
async function answer(c) {
  const l = LESSONS[L.n], info = describe(eng, G.moves, c), m = $('#lMsg'), id = G.id; S.ghost(-1); grid.hover.z = 0;
  if (!l.ok.includes(c) && !l.make?.includes(info.make)) { m.className = 'no'; m.textContent = T(l.no); S.hint(l.ok[0]); setMood('smug'); return; }
  L.wait = false; S.hint(-1); G.moves.push(c); gaze(c); await S.drop(c, 0, G.moves.length, { power: POWER[info.make] || 1.6, tint: TINTS[eventOf(info)], hit: (s) => id === G.id && showEvent(s, info) }); if (id !== G.id) return;
  m.className = ''; m.textContent = T(l.yes); setMood('shock'); const end = L.n === LESSONS.length - 1; $('#lNext').hidden = end; $('#lPlay').hidden = !end; $('#lNext').className = 'ghost ready'; $('#lNext').textContent = T('下一課');
  const line = winLine(G.moves); if (line) await S.victory(line, 0, false, true); else sfx.reveal();
}
$('#lPrev').onclick = () => !busy && L.n && lesson(L.n - 1); $('#lNext').onclick = () => { if (busy) return; if (L.n < LESSONS.length - 1) lesson(L.n + 1); else toMenu(); };
$('#lPlay').onclick = () => { if (busy) return; level = 'low'; store.set('level', level); newGame(); };

// ── 雙人對戰：小黑與小白 ──
// q 是還沒播完的對手落子；rev 每次悔棋加一，重連時以 rev 較大、手數較多的一方為準
const D = { on: false, up: false, host: false, g: 0, ready: -1, as: 0, score: [0, 0], q: [], rev: 0, res: -1, want: [false, false], emoAt: 0 };
const free = async () => { while (busy) await new Promise((r) => setTimeout(r, 60)); };
const isMoves = (a) => Array.isArray(a) && a.length <= CELLS && a.every((c) => Number.isInteger(c) && c >= 0 && c < CELLS) && new Set(a).size === a.length;
let askKind = ''; function closeAsk(kind) { if (kind && kind !== askKind) return; $('#ask').hidden = true; askKind = ''; }
function popup(text, yes, no, kind = 'x') { askKind = kind; $('#askText').textContent = T(text); $('#ask .row').replaceChildren(...[yes, no].filter(Boolean).map(([t, fn]) => { const b = document.createElement('button'); b.className = 'ghost'; b.textContent = T(t); b.onclick = () => { closeAsk(); fn?.(); }; return b; })); $('#ask').hidden = false; }
function turnMood() { if (G.duo && !G.over) duo.forEach((c, i) => setMood(i === G.turn && i !== mySide ? 'think' : 'idle', c)); }

function lobby(state, text = '') { text = T(text); $('#dPick').hidden = state !== 'pick'; $('#dWait').hidden = state === 'pick'; $('#dRoom').hidden = $('#dCopy').hidden = state !== 'room'; $('#dErr').textContent = state === 'pick' ? text : ''; if (state !== 'pick') $('#dStat').textContent = text; $('#dHint').textContent = state === 'room' ? T('把房號傳給朋友，對方加入後會自動開局。') : ''; $('#dHint').hidden = state !== 'room'; }
function asState() { $$('[data-as]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.as === D.as)); duo.forEach((c, i) => setMood(i === D.as ? 'happy' : 'idle', c)); }
async function openDuo(code = '') { if (busy) return; await go('duo', '對戰', () => { S.sweep(true); S.setBoard([112, 113, 98, 126, 97, 99, 84], 7); S.setMark(-1); cast('duo'); gaze(-1); asState(); lobby('pick'); $('#dCode').value = code; $('#dJoin').disabled = code.length !== net.CODE_LEN; }); }
$('#duoBtn').onclick = () => openDuo();
// ── 存檔 ──
/** 單人棋局每一手都存；終局或重新開始時清掉 */
function save() { if (!G.duo && page === 'game') store.set('game', G.over || !G.moves.length ? null : { moves: G.moves, side: mySide, level, t: Date.now() - G.t0 }); }
function saved() { const s = store.get('game', null); return s && isMoves(s.moves) && s.moves.length && LV[s.level] && (s.side === 0 || s.side === 1) && !winLine(s.moves) ? s : null; }
$('#resume').onclick = () => { const s = saved(); if (!s || busy) return; level = s.level; mySide = s.side; newGame(s); };
/** 雙人棋局在離開頁面時記下座位，60 秒內回來就接回同一局 */
function keepSeat() { const s = net.session(); if (!s || !D.on || !D.g || G.over || !G.duo) return false; store.set('seat', { ...s, left: Date.now(), t: Date.now() - G.t0, g: D.g, side: D.side, rev: D.rev, score: D.score, moves: D.ready === D.g ? [...G.moves, ...D.q] : D.q }); return true; }
function takeSeat() { const s = store.get('seat', null); store.set('seat', null); return s && Date.now() - s.left < 55000 && isMoves(s.moves) && !winLine(s.moves) && (s.side === 0 || s.side === 1) && s.code && s.key ? s : null; }
async function resumeDuo(s) {
  begin(s.host); Object.assign(D, { code: s.code, g: s.g, side: s.side, rev: s.rev, score: s.score }); G.duo = true; mySide = s.side; net.resume(s, wires, s.left);
  popup('正在回到剛才的對局', ['離開', toMenu], null, 'net'); busy = false; await newGame(s);
}
$$('[data-as]').forEach((b) => (b.onclick = () => { D.as = +b.dataset.as; asState(); }));
$('#dHost').onclick = () => { begin(true); lobby('wait', '正在開房間'); net.createRoom(wires); };
$('#dCode').oninput = (e) => { const v = net.cleanCode(e.target.value); e.target.value = v; $('#dJoin').disabled = v.length !== net.CODE_LEN; };
$('#dForm').onsubmit = (e) => { e.preventDefault(); const v = net.cleanCode($('#dCode').value); if (v.length !== net.CODE_LEN) return; begin(false); lobby('wait', '正在加入房間'); net.joinRoom(v, wires); };
$('#dCancel').onclick = () => { leaveDuo(); lobby('pick'); };
$('#dCopy').onclick = async (e) => { const b = e.currentTarget, code = D.code, web = location.protocol.startsWith('http'), text = web ? `${location.href.split('#')[0]}#r=${code}` : code; let ok = true; try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); } b.textContent = T(ok ? '已複製' : '請手動複製'); setTimeout(copyLabel, 1800); };
const copyLabel = () => ($('#dCopy').textContent = T(location.protocol.startsWith('http') ? '複製邀請連結' : '複製房號')); copyLabel();
function begin(host) { Object.assign(D, { on: true, up: false, host, g: 0, ready: -1, score: [0, 0], q: [], rev: 0, res: -1, want: [false, false] }); }
function leaveDuo() { net.leave(); D.on = D.up = G.duo = false; D.g = 0; D.q = []; closeAsk(); mySide = store.get('side', 0); }

const wires = {
  room(code) { D.code = code; $('#dRoom').replaceChildren(...[...code].map((c) => Object.assign(document.createElement('b'), { textContent: c }))); lobby('room', '等待對手加入'); },
  fail(text) { D.on = D.up = false; lobby('pick', text); },
  up(first) { D.up = true; closeAsk('net'); hud(); if (!first) return sync(); if (D.host) nextMatch(D.as); else lobby('wait', '已連上，準備開局'); },
  down() { D.up = false; hud(); S.ghost(-1); popup('連線中斷，正在重新連線', ['離開', toMenu], null, 'net'); },
  async gone(bye) {
    const text = T(bye ? '對手離開了' : '對手沒有回來'); D.on = D.up = false; closeAsk(); await free(); if (page === 'duo') return lobby('pick', T('{0}，房間已關閉。', text)); if (page === 'menu') return; againState();
    if (!G.duo || G.over) return popup(T('{0}。', text), ['知道了']);
    G.id++; G.over = G.lock = true; S.ghost(-1); G.record = { moves: [...G.moves], side: mySide, level, winner: -1, left: true, duo: true }; hud(); $('#tip').textContent = ''; $('#rTitle').textContent = text; $('#rText').innerHTML = `<div><dt>${T('你比對手')}</dt><dd>${D.score[0]} : ${D.score[1]}</dd></div><div><dt>${T('手數')}</dt><dd>${G.moves.length}</dd></div>`; $('#toReview').disabled = G.moves.length < 4; $('#result').hidden = false;
  },
  msg(m) { // 對方傳來的內容一律驗證後才使用
    if (m.t === 'start' && !D.host && Number.isInteger(m.g) && m.g > D.g && (m.side === 0 || m.side === 1)) return void match(m.g, m.side);
    if (m.t === 'sync') return void onSync(m);
    if (m.g !== D.g) return;
    if (m.t === 'move') { const n = G.moves.length + D.q.length; if (D.ready === D.g ? m.n !== n : m.n !== D.q.length) return sync(); if (!isMoves([m.c]) || m.n % 2 === D.side) return; closeAsk('undo'); D.q.push(m.c); pump(); }
    else if (m.t === 'resign') { D.res = 1 - D.side; pump(); }
    else if (m.t === 'undo?') { if (D.ready !== D.g || G.over || m.n !== G.moves.length + D.q.length || !undoable(1 - mySide)) return net.send({ t: 'no', g: D.g }); popup(T('{0}想悔棋，可以嗎？', T(NAME[1 - mySide])), ['可以', () => { if (G.over || m.n !== G.moves.length || !undoable(1 - mySide)) return; net.send({ t: 'undo', g: D.g, n: m.n }); takeBack(1 - mySide); }], ['不行', () => net.send({ t: 'no', g: D.g })], 'undo'); }
    else if (m.t === 'undo') { if (!D.asked || G.over || m.n !== G.moves.length || !undoable(mySide)) return sync(); D.asked = false; takeBack(mySide); }
    else if (m.t === 'no') { if (D.asked) { D.asked = false; $('#tip').textContent = T('對手沒有同意悔棋'); } }
    else if (m.t === 'again') { D.want[1] = true; wantAgain(); }
    else if (m.t === 'emo' && EMO[m.k] && Date.now() - D.emoAt > 500) { D.emoAt = Date.now(); speak(1 - mySide, m.k); }
  },
};
function nextMatch(side) { const g = D.g + 1; net.send({ t: 'start', g, side: 1 - side }); return match(g, side); }
async function match(g, side) { Object.assign(D, { g, side, ready: -1, q: [], rev: 0, res: -1, want: [false, false], asked: false }); closeAsk(); await free(); if (g !== D.g || !D.on) return; G.duo = true; mySide = side; await newGame(); }
function pump() { // 依序播出對手的棋，動畫還沒結束就先排隊
  if (!G.duo || D.ready !== D.g || G.lock || G.over || busy) return;
  if (D.q.length) { const c = D.q.shift(); if (G.moves.includes(c)) return sync(); return void place(c, G.id); }
  if (D.res >= 0) finish(1 - D.res, null, G.id, true);
}
// 重連後對帳
function sync() { if (D.g) net.send({ t: 'sync', g: D.g, side: 1 - D.side, rev: D.rev, moves: D.ready === D.g ? [...G.moves, ...D.q] : [...D.q], res: D.res, again: D.want[0] }); }
async function onSync(m) {
  if (!Number.isInteger(m.g) || !Number.isInteger(m.rev) || !isMoves(m.moves)) return;
  if (m.g > D.g && !D.host && (m.side === 0 || m.side === 1)) match(m.g, m.side); if (m.g < D.g) return D.host && sync();
  while (D.on && m.g === D.g && D.ready !== D.g) await new Promise((r) => setTimeout(r, 80)); await free(); if (!D.on || m.g !== D.g) return;
  const mine = G.moves.length + D.q.length;
  if (!G.over && (m.rev > D.rev || (m.rev === D.rev && m.moves.length > mine))) {
    const id = ++G.id; duo.forEach((c) => (c.throwHand = 0)); D.rev = m.rev; D.q = []; D.asked = false; closeAsk('undo'); G.moves = [...m.moves]; G.turn = G.moves.length & 1; G.lock = false; S.setBoard(G.moves, G.moves.length); $('#tip').textContent = ''; gaze(-1); turnMood(); hud();
    const line = winLine(G.moves); if (line || G.moves.length >= CELLS) return finish(line ? 1 - G.turn : -1, line, id);
  } else if (D.rev > m.rev || (D.rev === m.rev && mine > m.moves.length)) sync();
  if ((m.res === 0 || m.res === 1) && m.res !== mySide && !G.over) { D.res = m.res; pump(); } if (m.again) { D.want[1] = true; wantAgain(); }
}
// 悔棋：對手點頭才退回到自己上一手之前
const undoable = (side) => G.moves.length >= (G.turn === side ? 2 : 1);
function askUndo() { if (!D.up || G.over || G.lock || !undoable(mySide)) return; D.asked = true; net.send({ t: 'undo?', g: D.g, n: G.moves.length }); $('#tip').textContent = T('等對手同意悔棋'); }
function takeBack(side) { rewindFx(); for (let i = G.turn === side ? 2 : 1; i > 0; i--) S.lift(G.moves.pop()); D.rev++; G.turn = G.moves.length & 1; S.ghost(-1); S.setMark(G.moves.at(-1) ?? -1); $('#tip').textContent = ''; turnMood(); hud(); }
// 再來一局：雙方都同意後交換黑白
function again() { if (G.duo || (page === 'review' && R.g?.duo)) { if (!D.on) return openDuo(); if (!D.up || !G.over) return; D.want[0] = true; net.send({ t: 'again', g: D.g }); return wantAgain(); } newGame(); }
function againState() { const d = G.duo && G.over; for (const b of [$('#again'), $('#again2')]) { b.disabled = d && D.on && D.want[0]; b.textContent = T(!d ? '再來一局' : !D.on ? '重新開房' : D.want[0] ? '等對手同意' : '換邊再戰'); } }
function wantAgain() { againState(); if (!G.over) return; if (D.want[0] && D.want[1]) { if (D.host) nextMatch(1 - D.side); return; } if (D.want[1]) popup(T('{0}想換邊再戰一局。', T(NAME[1 - mySide])), ['來吧', again], ['先等等'], 'again'); }
// 說話：由自己的角色說出口
const EMO = [['好棋！', 'happy'], ['讓我想想', 'think'], ['哼哼', 'smug'], ['哎呀', 'shock'], ['小心囉', 'fierce'], ['快一點嘛', 'sleepy']]; let emoT;
function speak(side, k) { const el = $('#say'); sayer = duo[side]; el.textContent = T(EMO[k][0]); el.classList.remove('off'); setMood(EMO[k][1], duo[side]); clearTimeout(sayT); sayT = setTimeout(() => el.classList.add('off'), 2600); clearTimeout(emoT); emoT = setTimeout(turnMood, 2600); sfx.ui(); }
const emoBar = () => $('#emo').replaceChildren(...EMO.map(([t], k) => { const b = document.createElement('button'); b.textContent = T(t); b.onclick = () => { $('#emo').hidden = true; if (!D.up || G.over) return; net.send({ t: 'emo', g: D.g, k }); speak(mySide, k); }; return b; })); emoBar();
addEventListener('pagehide', (e) => { if (!D.on) return; if (!keepSeat() && !e.persisted) net.leave(); }); addEventListener('pageshow', (e) => e.persisted && store.set('seat', null)); document.addEventListener('visibilitychange', () => D.on && hud());

// ── 評析 ──
const R = { id: 0, n: 0, d: null, g: null };
const GRADE = { kill: ['★', '致勝手'], best: ['◎', '最佳'], good: ['○', '好手'], ok: ['△', '緩手'], doubt: ['?', '疑問手'], bad: ['✕', '敗著'] };
const tag = (g) => `<span class="g ${g}"><i>${GRADE[g][0]}</i>${T(GRADE[g][1])}</span>`;
async function review(rec) {
  if (busy || !rec) return; const foe = T(rec.duo ? NAME[1 - rec.side] : '機靈王'), id = ++R.id; R.foe = foe; G.id++; abort(); R.g = rec; R.d = null; R.n = 0;
  const job = ask({ type: 'analyze', moves: rec.moves, ms: Math.max(60, Math.min(220, 9000 / rec.moves.length)) }, (p) => { if (id === R.id) { $('.bar i').style.transform = `scaleX(${p})`; $('#busyText').textContent = T('重新推演第 {0} 手的局面', Math.max(1, Math.round((1 - p) * rec.moves.length))); } });
  await go('review', '評析', () => { $('#busy').hidden = false; $('#report').hidden = true; $('.bar i').style.transform = 'scaleX(0)'; S.sweep(true); S.showNumbers($('#nums').getAttribute('aria-pressed') === 'true'); S.setBoard(rec.moves.slice(0, -1), rec.moves.length - 1); cast(rec.duo ? 'duo' : 'king'); gaze(-1); setMood('think'); duo.forEach((c) => setMood('think', c)); againState(); });
  const d = await job; if (id !== R.id) return; R.d = d; setMood('idle'); duo.forEach((c) => setMood('idle', c)); $('#busy').hidden = true; $('#report').hidden = false;
  R.rate = d.black.map((v) => (rec.side ? 1 - v : v)); const mine = d.items.filter((i) => i.side === rec.side && !i.lost);
  const acc = Math.round((mine.reduce((a, i) => a + 100 * Math.exp(-4 * i.loss), 0) / Math.max(1, mine.length))), ring = (v) => { $('#acc').textContent = Math.round(v) + '%'; $('#ring').style.strokeDasharray = `${v} 100`; }; ring(calm ? acc : 0); if (!calm) tween(1.1, (k) => id === R.id && ring(acc * k), undefined, 0.3);
  $('#vTitle').textContent = rec.left ? T('未下完') : rec.winner < 0 ? T('平手') : rec.winner === rec.side ? T('你贏了') : rec.resigned ? T('你認輸了') : T('{0}獲勝', foe);
  const worst = mine.reduce((a, i) => (i.loss > (a?.loss ?? 0.18) ? i : a), null); $('#vSub').textContent = worst ? T('關鍵在第 {0} 手', d.items.indexOf(worst) + 1) : T('你沒有明顯失誤');
  $('#nextBad').disabled = !mine.some((i) => i.grade === 'bad' || i.grade === 'doubt');
  $('#list').innerHTML = d.items.map((i, k) => `<li><button data-n="${k + 1}"><span>${k + 1}</span><i class="st ${'bw'[i.side]}"></i><span>${coord(i.move)}</span>${tag(i.grade)}<span>${Math.round(R.rate[k + 1] * 100)}%</span></button></li>`).join('');
  $$('#list button').forEach((b) => (b.onclick = () => { stopPlay(); show(+b.dataset.n); })); chart(); show(worst ? d.items.indexOf(worst) + 1 : rec.moves.length);
}
// 英文評語：語序不同，獨立組句
const SHAPE = { 五連: 'five', 雙四: 'a double four', 四三: 'a four-three', 活四: 'an open four', 雙三: 'a double three', 衝四: 'a four', 活三: 'an open three' };
function noteEn(i, { you, diff, drop, last }) {
  const who = you ? 'You' : R.foe, v = (a) => (you ? a : a + 's'); if (i.make === '五連') return `${who} ${v('complete')} five in a row. Game over.`;
  const p = [i.make && `${v('make')} ${SHAPE[i.make]}`, i.stop && (i.stop === '五連' ? `${v('block')} a four` : `${v('break')} up ${SHAPE[i.stop]}`)].filter(Boolean); let t = p.length ? `${who} ${p.join(' and ')}.` : 'A positional move.';
  if (i.grade === 'kill') t += ' There is a forced win from here.'; else if (i.lost) t += ' The position was already lost.'; else if (drop >= 8) t += ` ${you ? 'Your' : `${R.foe}’s`} winning chance drops ${drop} points${diff ? `; ${coord(i.best)} was better` : ''}.`; else if (diff && i.grade !== 'best') t += ` ${coord(i.best)} was also worth a look.`; return t;
}
function show(n) {
  if (!R.d) return; n = Math.max(0, Math.min(R.g.moves.length, n)); R.n = n; S.clearPv(); S.hint(-1); S.setBoard(R.g.moves, n); chartCursor();
  $$('#list button').forEach((b) => { const on = +b.dataset.n === n; b.setAttribute('aria-current', on); if (on && view.w > 860) b.scrollIntoView({ block: 'nearest' }); });
  const c = $('#card'); if (!n) { c.innerHTML = `<div class="h">${T('開局')}</div><p>${T('按播放，或用方向鍵逐手回顧。')}</p>`; return; }
  const i = R.d.items[n - 1], you = i.side === R.g.side, who = you ? '你' : R.foe, diff = i.best !== i.move && i.best >= 0, drop = Math.round(i.loss * 100), last = n === R.g.moves.length && R.g.winner === i.side;
  let t; if (isEn()) t = noteEn(i, { you, diff, drop, last });
  else {
  t = i.make === '五連' ? `${who}連成五子，勝負已定。` : [i.make && `形成${i.make}`, i.stop && (i.stop === '五連' ? '擋下對手的四' : `破壞對手的${i.stop}`)].filter(Boolean).join('，'); if (t && !last) t = `${who}${t}。`; else if (!t) t = '佈局的一手。';
  if (i.make !== '五連') { if (i.grade === 'kill') t += '從這裡開始已有必勝手順。'; else if (i.lost) t += '局面已難挽回。'; else if (drop >= 8) t += `${you ? '勝率' : `${R.foe}勝率`}下降 ${drop} 個百分點${diff ? `，${coord(i.best)} 更好` : ''}。`; else if (diff && i.grade !== 'best') t += `也可以考慮 ${coord(i.best)}。`; }
  }
  c.innerHTML = `<div class="h"><i class="st ${'bw'[i.side]}"></i>${T('第 {0} 手', n)} ${coord(i.move)}${tag(i.grade)}</div><p>${t}</p>`;
  if (diff && i.make !== '五連' && i.grade !== 'best' && i.grade !== 'kill') { S.hint(i.best); const b = document.createElement('button'); b.textContent = T('推演較好的下法'); b.onclick = () => { stopPlay(); S.setBoard(R.g.moves, n - 1); S.showPv(i.pv, i.side); }; c.append(b); }
}
let cx = null;
function chart() {
  if (!R.d) return; const el = $('#chart'), w = el.clientWidth, h = el.clientHeight, L = 38, B = h - 18, top = 6, n = R.rate.length - 1; if (!w) return;
  const X = (i) => L + ((w - L - 8) * i) / Math.max(1, n), Yv = (v) => top + (B - top) * (1 - v); cx = { X, Yv, n, w, top, B };
  const p = R.rate.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Yv(v).toFixed(1)}`).join('');
  const bad = R.d.items.map((i, k) => (i.side === R.g.side && !i.lost && (i.grade === 'bad' || i.grade === 'doubt') ? `<circle cx="${X(k + 1)}" cy="${Yv(R.rate[k + 1])}" r="4.5" fill="${i.grade === 'bad' ? '#d63e2b' : '#d98324'}" stroke="#220b11" stroke-width="2"/>` : '')).join('');
  el.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="${T('你的勝率隨手數變化，數值見下方逐手紀錄')}">${[0, 0.5, 1].map((v) => `<line x1="${L}" x2="${w - 8}" y1="${Yv(v)}" y2="${Yv(v)}" stroke="#5b2a28" stroke-width="1"/><text x="${L - 7}" y="${Yv(v) + 4}" text-anchor="end">${v * 100}%</text>`).join('')}<text x="${L}" y="${h - 1}">${T('開局')}</text><text x="${w - 8}" y="${h - 1}" text-anchor="end">${T('第 {0} 手', n)}</text><path class="ar" d="${p}L${X(n)} ${B}L${L} ${B}Z" fill="#f0b64a" opacity=".13"/><path class="ln" pathLength="1" d="${p}" fill="none" stroke="#f0b64a" stroke-width="2" stroke-linejoin="round"/>${bad}<line id="cl" y1="${top}" y2="${B}" stroke="#f6ecda" stroke-width="1"/><circle id="cd" r="5" fill="#f6ecda" stroke="#220b11" stroke-width="2"/></svg><div class="tt" hidden></div>`; chartCursor();
}
function chartCursor() { if (!cx || !$('#cl')) return; const x = cx.X(R.n); $('#cl').setAttribute('x1', x); $('#cl').setAttribute('x2', x); $('#cd').setAttribute('cx', x); $('#cd').setAttribute('cy', cx.Yv(R.rate[R.n])); }
const chEl = $('#chart'), chAt = (e) => { const r = chEl.getBoundingClientRect(); return Math.max(0, Math.min(cx.n, Math.round(((e.clientX - r.left - 38) / (cx.w - 46)) * cx.n))); };
chEl.addEventListener('pointermove', (e) => { const t = chEl.querySelector('.tt'); if (!cx || !t) return; const i = chAt(e); t.hidden = false; t.textContent = `${i ? T('第 {0} 手', i) : T('開局')} ${Math.round(R.rate[i] * 100)}%`; t.style.left = Math.max(48, Math.min(cx.w - 48, cx.X(i))) + 'px'; t.style.top = cx.Yv(R.rate[i]) - 8 + 'px'; });
chEl.addEventListener('pointerleave', () => { const t = chEl.querySelector('.tt'); if (t) t.hidden = true; }); chEl.addEventListener('click', (e) => { if (cx) { stopPlay(); show(chAt(e)); } });
addEventListener('resize', () => page === 'review' && chart());
let playing = 0; const pb = $('[data-step=play]'); function stopPlay() { clearInterval(playing); playing = 0; pb.textContent = T('播放'); }
$$('[data-step]').forEach((b) => (b.onclick = () => { const k = b.dataset.step; if (k === 'play') { if (playing) return stopPlay(); if (R.n >= R.g.moves.length) show(0); pb.textContent = T('暫停'); playing = setInterval(() => { show(R.n + 1); if (R.n >= R.g.moves.length) stopPlay(); }, 850); return; } stopPlay(); show(k === 'first' ? 0 : k === 'last' ? R.g.moves.length : R.n + +k); }));
$('#nums').onclick = (e) => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', v); S.showNumbers(v); S.setMark(R.n ? R.g.moves[R.n - 1] : -1); };
$('#nextBad').onclick = () => { stopPlay(); const f = R.d.items.map((i, k) => [i, k + 1]).filter(([i]) => i.side === R.g.side && !i.lost && (i.grade === 'bad' || i.grade === 'doubt')).map((x) => x[1]); show(f.find((k) => k > R.n) ?? f[0]); };

const openInvite = (code) => { busy = false; return openDuo(code); };
// ── 載入：每完成一項真正的工作就落下一子 ──
(async () => {
  const rows = $$('.ld-row,.ld-hit'), txt = $('.ld-text'), born = performance.now(), until = (ms) => Promise.race([skipped, new Promise((r) => setTimeout(r, calm ? 0 : Math.max(0, born + ms - performance.now())))]) /* 載入頁全長 2 秒，準備工作的時間算在內 */, paint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
  addEventListener('pointerdown', skip, { once: true }); addEventListener('keydown', skip, { once: true }); boot(); const brain = ask({ type: 'pick', moves: [112, 113, 98], level: 'mid', ms: 200 }); // AI 在背景暖機，不佔開場時間
  const steps = [['擺好棋盤', async () => { await document.fonts.load('40px Lubri', '機靈王'); title(); start($('#stage')); }], ['掛上月洞門', () => buildSky()], ['雕琢木棋盤', () => buildBoard()], ['請機靈王就座', async () => { buildChar(); buildChar(duo[0], 'black'); buildChar(duo[1], 'white'); decor(); await warm(); }], ['磨亮腦袋', () => brain]];
  for (let i = 0; i < 5; i++) { txt.textContent = T(steps[i][0]); await paint(); await steps[i][1](); rows.forEach((r) => r.querySelectorAll('i')[i].classList.add('in')); await until(400 + 275 * i); }
  $$('.ld-crown').forEach((c) => c.classList.add('in')); txt.textContent = T('五子連線'); await until(2000); setMood(faces[level]); menuState(); prepare(bigLetters()); const seat = takeSeat(), inv = net.cleanCode(location.hash.match(/^#r=(\w+)/)?.[1] || ''); if (seat) resumeDuo(seat); else if (inv.length === net.CODE_LEN) { history.replaceState(null, '', location.pathname + location.search); await openInvite(inv); } else await go('menu', '機靈王');
  if (location.hash === '#debug') window.__proj = (x, y) => { const v = new THREE.Vector3(x - 7, 0.1, y - 7).project(camera); return [((v.x + 1) / 2) * view.w, ((1 - v.y) / 2) * view.h]; }, window.__g = { fx, musicState, D, net, cast, duo, fly, view, cinema, scenePass, composer, renderer, G, R, S, king, place, commit, canPlay };
})().catch((e) => { console.error(e); $('.ld-text').textContent = T('無法啟動 3D 畫面，請確認瀏覽器已開啟 WebGL。'); });
