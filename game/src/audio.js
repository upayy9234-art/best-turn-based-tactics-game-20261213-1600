// Tiny WebAudio synth: no audio files, every sound is made here.
let ctx = null;
let muted = false;
let musicTimer = null;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}
function noise(dur, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const g = ac.createGain(); g.gain.value = gain;
  const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { tone(220, 0.08, 'triangle', 0.05); tone(294, 0.08, 'triangle', 0.05, null, 0.07); },
  sword: () => { noise(0.12, 0.12); tone(880, 0.1, 'sawtooth', 0.04, 220); },
  bow: () => { noise(0.08, 0.07); tone(1200, 0.14, 'sine', 0.05, 500); },
  magic: () => { tone(520, 0.25, 'sine', 0.09, 1040); tone(780, 0.25, 'triangle', 0.06, 1560, 0.05); },
  hit: () => { noise(0.15, 0.16); tone(140, 0.16, 'square', 0.08, 70); },
  crit: () => { noise(0.2, 0.2); tone(1046, 0.2, 'square', 0.07, 523); tone(1568, 0.24, 'triangle', 0.08, null, 0.06); },
  miss: () => tone(500, 0.16, 'sine', 0.06, 900),
  heal: () => { tone(523, 0.22, 'sine', 0.08); tone(659, 0.22, 'sine', 0.08, null, 0.1); tone(784, 0.3, 'sine', 0.08, null, 0.2); },
  death: () => tone(330, 0.5, 'triangle', 0.1, 82),
  turn: () => tone(440, 0.1, 'triangle', 0.05),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.17)),
};

// A slow minor-key lute loop, quiet enough to think over.
export function startMusic() {
  if (musicTimer) return;
  const notes = [220, 262, 330, 262, 196, 247, 294, 247, 175, 220, 262, 220, 165, 196, 247, 196];
  let i = 0;
  const step = () => {
    if (!muted) tone(notes[i % notes.length], 0.55, 'triangle', 0.028);
    if (i % 8 === 0 && !muted) tone(notes[i % notes.length] / 2, 1.1, 'sine', 0.03);
    i++;
  };
  step();
  musicTimer = setInterval(step, 560);
}
