/* Small sounds for the moments something clicks into place: a toggle, a copied email, a chip, the command bar. Every
   one is made on the spot with Web Audio (a few milliseconds of filtered noise, sometimes with a low knock under it),
   so there are no files to load. Off until a visitor turns it on with the switch in the bar, and remembered in their
   own browser after that. Never on scroll or hover, and a browser won't play any of it before the visitor's first
   click anyway. */

export type Tick = 'tick' | 'detent' | 'soft' | 'open' | 'close' | 'beat' | 'crack' | 'flutter' | 'sip';

const KEY = 'av-sound';
let on = false;
try { on = localStorage.getItem(KEY) === '1'; } catch { /* private window: off */ }

const listeners = new Set<(on: boolean) => void>();
export const soundOn = () => on;
export function onSound(fn: (on: boolean) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

export function setSound(next: boolean) {
  on = next;
  try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* fine: it just won't be remembered */ }
  listeners.forEach(fn => fn(on));
  if (on) tick('detent');
}

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio() {
  if (ctx) return ctx;
  const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!A) return null;
  ctx = new A();
  // A tenth of a second of white noise, reused for every click.
  noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.1), ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

/** Each sound: the band of noise it's cut from, how long it rings, how loud, an optional knock under it (its pitch, how
 *  far it falls, how long it rings), and how many times it repeats and how far apart. The last four are the
 *  butterfly's: a heartbeat in the chrysalis, the crack, a flutter as it lands, a sip at the lake. */
const VOICES: Record<Tick, { f: number; q: number; ms: number; gain: number; knock?: number; fall?: number; kms?: number; again?: number; gap?: number }> = {
  tick: { f: 5200, q: 2.2, ms: 8, gain: 0.16 },
  soft: { f: 2600, q: 1.4, ms: 10, gain: 0.1 },
  detent: { f: 3400, q: 2.8, ms: 12, gain: 0.2, knock: 140 },
  open: { f: 2200, q: 1.6, ms: 14, gain: 0.12, knock: 110 },
  close: { f: 1700, q: 1.6, ms: 12, gain: 0.1, knock: 95 },
  beat: { f: 180, q: 0.7, ms: 6, gain: 0, knock: 46, fall: 1.35, kms: 90, again: 2, gap: 170 },
  crack: { f: 6200, q: 0.8, ms: 20, gain: 0.12 },
  flutter: { f: 1800, q: 0.9, ms: 26, gain: 0.07, again: 3, gap: 34 },
  sip: { f: 3600, q: 8, ms: 4, gain: 0, knock: 3600, fall: 1.05, kms: 40 },
};

/** Plays one sound, if sound is on. Safe to call from any click. */
export function tick(kind: Tick = 'tick') {
  if (!on || typeof window === 'undefined') return;
  const a = audio();
  if (!a || !noise) return;
  if (a.state === 'suspended') void a.resume();
  const v = VOICES[kind];
  for (let n = 0; n < (v.again ?? 1); n++) voice(a, noise, v, a.currentTime + 0.002 + (n * (v.gap ?? 0)) / 1000, n ? 0.7 : 1);
}

function voice(a: AudioContext, noise: AudioBuffer, v: (typeof VOICES)[Tick], t: number, level: number) {
  const end = t + v.ms / 1000;
  if (v.gain > 0) {
    const src = a.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const band = a.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = v.f;
    band.Q.value = v.q;
    const g = a.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v.gain * level, t + 0.0008);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    src.connect(band).connect(g).connect(a.destination);
    src.start(t, Math.random() * 0.05, v.ms / 1000 + 0.01);
  }

  if (v.knock) {
    const o = a.createOscillator(), k = a.createGain();
    o.type = 'sine';
    const kms = (v.kms ?? 22) / 1000, peak = v.gain > 0 ? v.gain * 0.9 : 0.14;
    o.frequency.setValueAtTime(v.knock * (v.fall ?? 1.6), t);
    o.frequency.exponentialRampToValueAtTime(v.knock, t + (v.kms ? Math.min(0.01, kms * 0.4) : 0.01));
    k.gain.setValueAtTime(0, t);
    k.gain.linearRampToValueAtTime(peak * level, t + 0.001);
    k.gain.exponentialRampToValueAtTime(0.0001, t + kms);
    o.connect(k).connect(a.destination);
    o.start(t);
    o.stop(t + kms + 0.01);
  }
}
