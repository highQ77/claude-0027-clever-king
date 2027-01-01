// 音效以 WebAudio 即時合成；背景音樂從 assets/ 串流，不佔載入時間
let ac, out, noise, on = true;
try { on = localStorage.getItem('jlw.sound') !== '0'; } catch {}
export const soundOn = () => on;
export function toggleSound() { on = !on; try { localStorage.setItem('jlw.sound', on ? '1' : '0'); } catch {} if (out) out.gain.value = on ? 0.5 : 0; return on; }
export function unlock() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? 0.5 : 0; const c = ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ac.state === 'suspended') ac.resume();
  if (!started) { started = true; playMusic(); }
}
// ── 背景音樂 ──
const VOL = { menu: 0.95, duo: 0.85, game: 0.52, review: 0.42 }; let bgm = null, mus = true, started = false, goal = 0.95, fade = 0;
try { mus = localStorage.getItem('jlw.music') !== '0'; } catch {}
export const musicOn = () => mus;
function playMusic() {
  const go = started && mus && !document.hidden; if (go && !bgm) { bgm = new Audio('assets/Cutie-Patootie.mp3'); bgm.loop = true; bgm.volume = 0; }
  if (!bgm) return; if (go) bgm.play().catch(() => {}); // 找不到檔案時安靜略過，遊戲照常
  clearInterval(fade); fade = setInterval(() => { const to = go ? goal : 0, d = to - bgm.volume; if (Math.abs(d) < 0.03) { bgm.volume = to; clearInterval(fade); if (!go) bgm.pause(); } else bgm.volume += Math.sign(d) * 0.03; }, 40); if (document.hidden) bgm.pause();
}
/** 依頁面調整音量：選單大聲些，對局時退到背景 */
export function musicFor(page) { goal = VOL[page] ?? goal; playMusic(); }
export function toggleMusic() { mus = !mus; try { localStorage.setItem('jlw.music', mus ? '1' : '0'); } catch {} playMusic(); return mus; }
export const musicState = () => bgm && { t: bgm.currentTime, vol: bgm.volume, paused: bgm.paused };
document.addEventListener('visibilitychange', playMusic);
const env = (v, t, d) => { const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(out); return g; };
function tone(f, d, v, { to, type = 'sine', at = 0 } = {}) { if (!ac || !on) return; const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(env(v, t, d)); o.start(t); o.stop(t + d); }
function hiss(f, d, v, { to, q = 1, type = 'bandpass', at = 0 } = {}) { if (!ac || !on) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(b).connect(env(v, t, d)); s.start(t, Math.random() * 0.4); s.stop(t + d); }
const PENTA = [523, 587, 659, 784, 880, 1047, 1175, 1319];
export const sfx = {
  stone(side, p = 1) { const f = side ? 1900 : 1350; hiss(f, 0.05, 0.9, { q: 3 }); tone(f * 0.8, 0.07, 0.35, { type: 'triangle' }); if (p >= 1) { tone(120, 0.35, 0.7 * Math.min(p, 2), { to: 38 }); tone(PENTA[(Math.random() * 5) | 0] * (side ? 1 : 0.5), 0.9, 0.12, { type: 'triangle', at: 0.03 }); } },
  whoosh() { hiss(400, 0.38, 0.22, { to: 2600, q: 1.5 }); }, zap() { hiss(5200, 0.28, 0.25, { to: 900, q: 5 }); tone(1500, 0.2, 0.05, { to: 180, type: 'sawtooth' }); },
  boom() { tone(90, 0.5, 0.3, { to: 35 }); hiss(1800, 0.7, 0.14, { to: 300 }); }, ui() { tone(880, 0.09, 0.14, { type: 'triangle' }); hiss(3200, 0.03, 0.14); },
  hover(k) { tone(PENTA[3 + (k % 5)], 0.13, 0.035, { type: 'triangle' }); hiss(4200, 0.018, 0.07, { q: 2 }); }, // 滑過按鈕：輕叩一聲，相鄰按鈕音高不同
  reveal() { [523, 784, 1175].forEach((f, i) => tone(f, 1.4, 0.07, { type: 'triangle', at: i * 0.09 })); }, // 轉場：三個輕柔的音
  // 事件音效
  fire() { hiss(500, 0.9, 0.4, { to: 1800, q: 0.7 }); hiss(180, 0.9, 0.5, { to: 90, type: 'lowpass' }); for (let i = 0; i < 6; i++) hiss(3200, 0.03, 0.2, { q: 4, at: 0.15 + Math.random() * 0.7 }); },
  ice() { [2093, 2637, 3136, 3951].forEach((f, i) => tone(f, 0.7, 0.07, { type: 'triangle', at: i * 0.06 })); hiss(6500, 0.35, 0.12, { q: 3 }); },
  thunder() { hiss(4200, 0.12, 0.45, { to: 700, q: 0.6 }); hiss(260, 0.9, 0.5, { to: 60, type: 'lowpass' }); tone(75, 0.6, 0.4, { to: 32 }); },
  wind() { hiss(500, 0.9, 0.26, { to: 1500, q: 2.5 }); tone(880, 0.8, 0.05, { to: 1320, type: 'triangle' }); },
  bloom() { [659, 880, 1175, 1568].forEach((f, i) => tone(f, 1.2, 0.09, { type: 'triangle', at: i * 0.04 })); hiss(2600, 0.5, 0.12, { to: 7000 }); },
  meteor() { tone(110, 0.35, 0.32, { to: 34 }); hiss(900, 0.3, 0.25, { to: 160 }); },
  shield() { [740, 1109, 1865].forEach((f) => tone(f, 0.9, 0.12, { type: 'triangle' })); hiss(3000, 0.06, 0.5, { q: 2 }); tone(150, 0.3, 0.4, { to: 70 }); },
  shatter() { for (let i = 0; i < 9; i++) { tone(1800 + Math.random() * 3200, 0.25, 0.06, { type: 'triangle', at: Math.random() * 0.25 }); } hiss(5200, 0.4, 0.35, { to: 2500, q: 0.8 }); },
  rewind() { tone(1200, 0.5, 0.1, { to: 260, type: 'triangle' }); hiss(3000, 0.5, 0.16, { to: 400, q: 3 }); },
  fall() { [784, 659, 523, 392].forEach((f, i) => tone(f, 1.1, 0.1, { type: 'triangle', at: i * 0.2 })); },
  win(good) { (good ? [0, 2, 3, 5, 7] : [5, 3, 2, 1, 0]).forEach((n, i) => { tone(PENTA[n], 1.3, 0.2, { type: 'triangle', at: i * 0.14 }); tone(PENTA[n] / 2, 1.3, 0.14, { at: i * 0.14 }); }); },
};
