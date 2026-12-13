/* The lake's clock. Everything the print does through a day hangs off one number, the solar hour `hs`:
   6 is sunrise, 12 is noon, 18 is sunset, whatever the season. The real clock at the lake is turned into
   that number here, and so are the sky's inks, the sun and the moon. Pure functions, no DOM. */

export const LAKE = { lat: 39.1, lon: -120.03, zone: 'America/Los_Angeles' };

const rad = Math.PI / 180;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrap24 = (h: number) => ((h % 24) + 24) % 24;

/** Sunrise and sunset at the lake on a date, in true solar hours (12 is the sun due south). */
export function daylight(date: Date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const n = (date.getTime() - start) / 864e5;
  const decl = -23.44 * Math.cos((2 * Math.PI * (n + 10)) / 365) * rad;
  const half = Math.acos(clamp(-Math.tan(LAKE.lat * rad) * Math.tan(decl), -1, 1)) / rad / 15;
  const b = (2 * Math.PI * (n - 81)) / 364;
  const eq = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); // minutes
  return { rise: 12 - half, set: 12 + half, eq };
}

/** The solar hour at the lake right now: sunrise is always 6 and sunset always 18. */
export function hourAtLake(date = new Date()) {
  const { rise, set, eq } = daylight(date);
  const utc = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const solar = wrap24(utc + LAKE.lon / 15 + eq / 60);
  if (solar >= rise && solar <= set) return 6 + (12 * (solar - rise)) / (set - rise);
  const night = 24 - (set - rise);
  const since = wrap24(solar - set);
  return wrap24(18 + (12 * since) / night);
}

/** The wall clock at the lake for a solar hour on a date, as "7:42 pm". Inverse of hourAtLake. */
export function clockFor(hs: number, date = new Date()) {
  const { rise, set, eq } = daylight(date);
  const h = wrap24(hs);
  const solar = h >= 6 && h <= 18 ? rise + ((h - 6) / 12) * (set - rise) : wrap24(set + (wrap24(h - 18) / 12) * (24 - (set - rise)));
  const utc = wrap24(solar - LAKE.lon / 15 - eq / 60);
  const at = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, Math.round(utc * 60)));
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone: LAKE.zone, hour: 'numeric', minute: '2-digit' }).format(at).toLowerCase();
  } catch { return ''; }
}

/** A plain name for the hour, for the caption and for screen readers. */
export function partOfDay(hs: number) {
  const h = wrap24(hs);
  return h < 4.8 ? 'night' : h < 5.8 ? 'first light' : h < 7 ? 'sunrise' : h < 11 ? 'morning' : h < 14 ? 'midday'
    : h < 16.6 ? 'afternoon' : h < 17.7 ? 'golden hour' : h < 18.5 ? 'sunset' : h < 19.6 ? 'blue hour' : 'night';
}

type RGB = [number, number, number];
const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
// hour, top of the sky, the band at the horizon, the glow on the sun's side, the page's ink on the sky
const SKY: [number, string, string, string, string][] = [
  [0, '#081433', '#172a5c', '#1d3166', '#f6ecd4'],
  [4.7, '#0a1738', '#1f3168', '#2b3f78', '#f6ecd4'],
  [5.5, '#27376f', '#b9869f', '#eea084', '#f8efda'],
  [6.15, '#8ea3cb', '#f4c6b2', '#ffb27c', '#14233b'],
  [7.4, '#b3d2e8', '#f4e6cb', '#ffe2b4', '#101f34'],
  [9.5, '#b4def3', '#e6f3f3', '#fff6de', '#101f34'],
  [12, '#b1dff6', '#e2f3f8', '#ffffff', '#101f34'],
  [15.3, '#bfe1f0', '#f3eed8', '#fff2cb', '#101f34'],
  [16.9, '#f5e3bb', '#fbe8c4', '#ffd596', '#101f34'],
  [17.75, '#f8d9a6', '#fbcb9d', '#ffa35e', '#14213a'],
  [18.35, '#a79abf', '#f3aa8a', '#ff8450', '#141f3a'],
  [18.9, '#4a5796', '#a9799f', '#e0806a', '#f8efda'],
  [19.6, '#172a66', '#3a4688', '#5a5590', '#f6ecd4'],
  [20.6, '#0a1738', '#1b2e62', '#22376c', '#f6ecd4'],
  [24, '#081433', '#172a5c', '#1d3166', '#f6ecd4'],
];
const KEYS = SKY.map(k => ({ h: k[0], top: hex(k[1]), low: hex(k[2]), glow: hex(k[3]), ink: hex(k[4]) }));
const mix3 = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const css = (c: RGB) => `rgb(${c.map(v => Math.round(clamp(v) * 255)).join(' ')})`;

export type Light = {
  hs: number;
  top: RGB; low: RGB; glow: RGB; ink: RGB;
  /** How high the sun and the moon stand, -1 to 1. */
  sunAlt: number; moonAlt: number;
  /** Where along its arc each one is, 0 at its rising to 1 at its setting. */
  sunArc: number; moonArc: number;
  /** How far the land's inks have moved toward the sunset print and the night print. */
  dusk: number; night: number;
  disc: RGB;
};

export function lightAt(hours: number): Light {
  const hs = wrap24(hours);
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].h <= hs) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = smooth(a.h, b.h, hs);
  const sunAlt = Math.sin((Math.PI * (hs - 6)) / 12);
  const moonAlt = -sunAlt;
  const night = smooth(-0.03, -0.42, sunAlt);
  const dusk = sunAlt > 0 ? 1 - smooth(0.08, 0.56, sunAlt) : 1;
  const low = clamp(1 - sunAlt * 2.2);
  const disc = mix3(mix3([1, 0.975, 0.86], [1, 0.7, 0.26], smooth(0.2, 0.62, low)), [0.95, 0.4, 0.12], smooth(0.5, 0.94, low));
  return {
    hs, top: mix3(a.top, b.top, t), low: mix3(a.low, b.low, t), glow: mix3(a.glow, b.glow, t), ink: mix3(a.ink, b.ink, t),
    sunAlt, moonAlt, sunArc: (hs - 6) / 12, moonArc: wrap24(hs - 18) / 12, dusk, night, disc,
  };
}
