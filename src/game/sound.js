// Tiny WebAudio SFX generator.
let ctx;

function ensure() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  return ctx;
}

function tone(freq, dur = 0.08, type = 'square', gain = 0.05, ramp = 'exp') {
  const c = ensure();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.value = gain;
  osc.connect(g);
  g.connect(c.destination);
  const now = c.currentTime;
  osc.start(now);
  if (ramp === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  else g.gain.linearRampToValueAtTime(0, now + dur);
  osc.stop(now + dur);
}

function noiseBurst(dur = 0.15, gain = 0.08) {
  const c = ensure();
  if (!c) return;
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(g);
  g.connect(c.destination);
  src.start();
}

function sweep(f1, f2, dur, type = 'sawtooth', gain = 0.06) {
  const c = ensure();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f1, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(f2, c.currentTime + dur);
  g.gain.value = gain;
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + dur);
}

export const sfx = {
  paddle: () => tone(220, 0.05, 'square'),
  brick: () => tone(660, 0.05, 'square'),
  silver: () => tone(880, 0.05, 'triangle'),
  gold: () => tone(180, 0.06, 'sawtooth'),
  bomb: () => { noiseBurst(0.3, 0.12); sweep(400, 60, 0.25, 'sawtooth', 0.08); },
  power: () => { tone(500, 0.08, 'triangle'); setTimeout(() => tone(750, 0.08, 'triangle'), 80); },
  life: () => { tone(880, 0.1, 'sine'); setTimeout(() => tone(1320, 0.15, 'sine'), 100); },
  death: () => { sweep(400, 80, 0.4, 'sawtooth', 0.08); },
  levelUp: () => [523, 659, 784, 1046, 1319].forEach((f, i) =>
    setTimeout(() => tone(f, 0.12, 'triangle', 0.06), i * 80)
  ),
  launch: () => tone(440, 0.06, 'square'),
  laser: () => { sweep(1200, 400, 0.1, 'square', 0.04); },
  combo: (n) => tone(400 + Math.min(n, 15) * 60, 0.06, 'triangle', 0.05),
  countdown: () => tone(660, 0.1, 'sine', 0.05),
  go: () => { tone(880, 0.12, 'sine'); setTimeout(() => tone(1320, 0.2, 'sine'), 120); },
};
