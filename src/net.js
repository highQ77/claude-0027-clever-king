// 雙人連線：PeerJS（WebRTC 點對點）。這裡只管連線、心跳與重連，棋局規則在 main.js
import { Peer } from 'peerjs';
const PRE = 'jilingwang-gomoku-', ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ', BEAT = 2500, DEAD = 8000, GRACE = 60000;
export const CODE_LEN = 5;
export const cleanCode = (s) => [...String(s).toUpperCase()].filter((c) => ABC.includes(c)).join('').slice(0, CODE_LEN);
const rnd = (n) => [...crypto.getRandomValues(new Uint32Array(n))].map((v) => ABC[v % ABC.length]).join('');
let peer = null, conn = null, on = null, host = false, code = '', key = '', up = false, seen = 0, downAt = 0, tryAt = 0, born = 0, run = 0, timer = 0;

const raw = (c, m) => { try { if (c?.open) c.send(m); } catch { /* 通道剛關閉，交給重連處理 */ } };
export const send = (m) => raw(conn, m);

function start(asHost, room, handlers) { leave(true); run++; host = asHost; code = room; on = handlers; key = ''; up = false; downAt = 0; born = tryAt = Date.now(); open(); timer = setInterval(beat, BEAT); }
export const createRoom = (h) => start(true, rnd(CODE_LEN), h);
export const joinRoom = (room, h) => start(false, room, h);
/** 重新整理後帶著原本的憑證回到同一個房間；since 是離開的時間 */
export function resume(s, h, since) { start(s.host, s.code, h); key = s.key; downAt = since; }
export const session = () => (key ? { host, code, key } : null);
export function leave(quiet) { if (!peer) return; if (!quiet) send({ t: 'bye' }); const p = peer; peer = conn = on = null; up = false; run++; clearInterval(timer); setTimeout(() => p.destroy(), 250); }

function open() {
  const r = run, old = peer; if (old && !old.destroyed) { peer = null; old.destroy(); }
  const p = (peer = host ? new Peer(PRE + code) : new Peer()), mine = () => r === run && p === peer;
  p.on('open', () => { if (!mine()) return; if (host) { if (!key) on.room?.(code); } else dial(); });
  p.on('connection', (c) => { if (mine() && host) wire(c); else c.close(); });
  p.on('disconnected', () => setTimeout(() => { if (mine() && !p.destroyed && p.disconnected) p.reconnect(); }, 1500)); // 只是離開配對伺服器，對局通道不受影響
  p.on('error', (e) => {
    if (!mine()) return; const started = !!key;
    if (e.type === 'unavailable-id' && host && !started) { code = rnd(CODE_LEN); return open(); }
    if (started) return; // 對局中的錯誤一律由 beat() 重試
    fail(e.type === 'peer-unavailable' ? '找不到這個房間，請確認房號，也請對方留在房間裡。' : e.type === 'browser-incompatible' ? '這個瀏覽器不支援點對點連線。' : '連不上配對伺服器，請檢查網路後再試一次。');
  });
}
function fail(text) { const h = on; leave(true); h?.fail?.(text); }
function dial() { if (!peer?.open) return; const c = peer.connect(PRE + code, { reliable: true, serialization: 'json' }); if (c) wire(c); }
function wire(c) {
  const r = run; if (!host) conn = c; let ok = false;
  c.on('open', () => { if (r === run && !host && c === conn) raw(c, { t: 'hello', key }); });
  c.on('data', (m) => {
    if (r !== run || !m || typeof m !== 'object') return;
    if (host && !ok) { // 第一位進來的人拿到憑證，之後只有憑證相符才能接回座位
      if (m.t !== 'hello') return; if (key && m.key !== key) { raw(c, { t: 'full' }); return void setTimeout(() => c.close(), 600); }
      ok = true; const first = !key; key ||= rnd(20); const old = conn; conn = c; if (old && old !== c) old.close(); raw(c, { t: 'ok', key }); return alive(first);
    }
    if (c !== conn) return; seen = Date.now();
    if (m.t === 'ping') return;
    if (!host && !ok) { if (m.t === 'full') return fail('這個房間已經有兩位棋手了。'); if (m.t !== 'ok') return; ok = true; const first = !key; key = String(m.key); return alive(first); }
    if (m.t === 'bye') { const h = on; leave(true); return h?.gone?.(true); }
    on.msg(m);
  });
  const lost = () => { if (r === run && c === conn) drop(); }; c.on('close', lost); c.on('error', lost);
}
function alive(first) { up = true; downAt = 0; seen = Date.now(); on.up(first); }
function drop() { conn = null; if (!up) return; up = false; downAt = Date.now(); tryAt = 0; on.down(); }
function beat() {
  const now = Date.now();
  if (up) { send({ t: 'ping' }); if (now - seen > DEAD) { const c = conn; drop(); c?.close(); } return; }
  if (!key) { if (!host && now - born > 20000) fail('連線逾時。可能是其中一方的網路擋住了直接連線，換個網路再試。'); return; }
  if (now - downAt > GRACE) { const h = on; leave(true); return h?.gone?.(false); }
  if (now - tryAt < 4500) return; tryAt = now;
  if (peer.destroyed) open(); else if (peer.disconnected) peer.reconnect(); else if (!host) dial();
}
export const cut = () => { const c = conn; drop(); c?.close(); }; // 測試用：模擬斷線
