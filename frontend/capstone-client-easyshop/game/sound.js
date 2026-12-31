// All sound is made in the browser: waves, footsteps, Dave's mumble and a small original tune.
let ctx, master, waves, on = true, timer = 0;
try { on = localStorage.getItem('dave-sound') !== 'off'; } catch {}
export const isOn = () => on;

export function startSound() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 0.55 : 0; master.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = noise.getChannelData(0); let b = 0;
  for (let i = 0; i < d.length; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6; }
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
  const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 700;
  waves = ctx.createGain(); waves.gain.value = 0.03; const swell = ctx.createGain(); swell.gain.value = 0.6;
  const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = 0.13; depth.gain.value = 0.38; lfo.connect(depth).connect(swell.gain); lfo.start();
  src.connect(low).connect(swell).connect(waves).connect(master); src.start();
  tune();
}
export function setSound(value) { on = value; try { localStorage.setItem('dave-sound', on ? 'on' : 'off'); } catch {} if (master) master.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.05); }
export function setWaves(level) { if (waves) waves.gain.setTargetAtTime(0.02 + level * 0.16, ctx.currentTime, 0.4); }

function note(freq, when, length, volume, type = 'triangle') {
  if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(volume, when + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, when + length);
  o.connect(g).connect(master); o.start(when); o.stop(when + length + 0.02);
}
export function mumble(letter) { if (ctx && on) { const n = letter.toLowerCase().charCodeAt(0) - 97; if (n >= 0 && n < 26) note(118 + (n * 7 % 13) * 6.5, ctx.currentTime, 0.085, 0.16, 'sawtooth'), note(236 + (n * 7 % 13) * 13, ctx.currentTime, 0.07, 0.07); } }
export function step(wood) { if (ctx && on) note(wood ? 150 : 95, ctx.currentTime, 0.06, wood ? 0.13 : 0.08, 'sine'); }
export function chime(up = true) { if (ctx && on) (up ? [523, 659, 784] : [659, 523]).forEach((f, i) => note(f, ctx.currentTime + i * 0.07, 0.3, 0.12)); }

// a lazy eight-bar pattern, plucked like a ukulele
const hz = n => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [55, 59, 62, 65], [64, 67, 71, 74], [57, 61, 64, 67], [62, 65, 69, 72], [55, 59, 62, 69]];
const TUNE = [79, 0, 76, 74, 0, 72, 0, 74, 76, 0, 0, 72, 0, 69, 0, 0, 77, 0, 76, 0, 72, 0, 74, 0, 71, 0, 0, 67, 0, 0, 69, 71, 72, 0, 74, 0, 76, 0, 79, 0, 81, 0, 79, 76, 0, 73, 0, 0, 74, 0, 77, 0, 76, 0, 74, 0, 71, 0, 74, 0, 67, 0, 0, 0];
let beat = 0, next = 0;
function tune() {
  next = ctx.currentTime + 0.3;
  timer = setInterval(() => {
    if (document.hidden) { next = Math.max(next, ctx.currentTime + 0.1); return; }
    while (next < ctx.currentTime + 0.5) {
      const c = CHORDS[Math.floor(beat / 8) % 8], i = beat % 8;
      if (i === 0) note(hz(c[0] - 12), next, 0.9, 0.09, 'sine');
      if ([2, 3, 5, 6].includes(i)) note(hz(c[(i + (beat >> 3)) % 4]), next, 0.35, 0.028);
      const m = TUNE[beat % 64]; if (m && Math.floor(beat / 64) % 3 < 2) note(hz(m), next, 0.55, 0.05);
      beat++; next += beat % 2 ? 0.27 : 0.21;
    }
  }, 120);
}
