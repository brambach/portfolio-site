// Wooden notes, made on the spot. Nothing plays until you ask for it.
export function createSound() {
  let ctx = null, out = null, on = false, last = 0;
  const SCALE = [0, 2, 4, 7, 9], hz = n => 196 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * (Math.floor(n / 5) % 3)) / 12);
  function start() {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = .5; out.connect(g).connect(ctx.destination);
  }
  const tone = (f, v, t, len, type = 'sine') => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); };
  return {
    on: () => on,
    toggle() { on = !on; if (on) { if (!ctx) start(); ctx.resume(); this.note(5, .7); this.note(9, .5, .09); } return on; },
    note(n, v = .5, wait = 0) { if (!on || !ctx) return; const t = ctx.currentTime + wait; if (!wait && t - last < .028) return; last = t; const f = hz(Math.abs(Math.round(n))); tone(f, .5 * v, t, .55); tone(f * 3.93, .16 * v, t, .12); tone(f * 9.2, .05 * v, t, .04); },
    /** Club on ball: a click with a knock under it. */
    crack(v) { if (!on || !ctx) return; const t = ctx.currentTime, n = ctx.createBuffer(1, ctx.sampleRate * .06, ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / ctx.sampleRate * 190); const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = n; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .8; g.gain.value = 1.1 * (.4 + v * .6); b.connect(f).connect(g).connect(out); b.start(t); tone(210, .5 * v, t, .09); tone(1180, .3 * v, t, .05); },
    /** Paper pulled off paper. */
    sheet(up) { if (!on || !ctx) return; const t = ctx.currentTime, T = .62, n = ctx.createBuffer(1, ctx.sampleRate * T, ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) { const u = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * u) ** 1.6 * (.7 + .3 * Math.sin(u * 60)); } const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = n; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(up ? 700 : 2600, t); f.frequency.exponentialRampToValueAtTime(up ? 2900 : 600, t + T); g.gain.value = .34; b.connect(f).connect(g).connect(out); b.start(t); tone(up ? 392 : 294, .12, t + T * .8, .4); },
    purr() { if (!on || !ctx) return; const t = ctx.currentTime, n = ctx.createBuffer(1, ctx.sampleRate * 1.6, ctx.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) { const s = i / ctx.sampleRate, p = (s * 25) % 1; d[i] = (Math.random() * 2 - 1) * Math.exp(-p * 5) * Math.min(1, s * 6) * Math.min(1, (1.6 - s) * 4); } const b = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); b.buffer = n; f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = 1.5; b.connect(f).connect(g).connect(out); b.start(t); },
  };
}
