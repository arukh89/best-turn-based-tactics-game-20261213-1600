// Emberline Tactics — tiny WebAudio synth (no files, works offline).
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch { /* audio is decoration; never break the game */ }
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => tone(300, 0.12, 'sine', 0.05, 420),
  hit: () => { tone(180, 0.16, 'square', 0.07, 70); tone(90, 0.2, 'sine', 0.09, 50); },
  miss: () => tone(900, 0.14, 'sine', 0.04, 1400),
  ability: () => { tone(520, 0.12, 'triangle', 0.06); setTimeout(() => tone(780, 0.16, 'triangle', 0.06), 80); },
  nova: () => tone(140, 0.4, 'sawtooth', 0.08, 40),
  hurt: () => tone(240, 0.14, 'square', 0.05, 120),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.07), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.07), i * 150)),
};
