import type { Tint } from '../lakeside/engine';
import { PALETTES, SEASONS, type Season } from '../lakeside/config';
import { holidayNow, openingYear } from './holiday';

/* The page wears the scene's light. The home's lakeside reports what it's showing a few times a second (engine.ts) and
   the page takes three colours from it: the light (the warm of the sun, or the lamps at night), the season's accent,
   and the sky. Every page after keeps the last of them, so a project opened in autumn reads in autumn's light. */

const KEY = 'wd-tint';
type Kept = { light: string; accent: string; sky: string; season: string; night: number };

const css = (c: readonly number[]) => `rgb(${c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(' ')})`;
const hex = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
/** Toward white, so a colour that's a light on a dark page always reads. */
const lift = (c: readonly number[], k: number) => c.map(v => v + (1 - v) * k);

export function tintOf(t: Pick<Tint, 'light' | 'accent' | 'sky' | 'season' | 'night'>): Kept {
  // At night the light is the lamps' warm, not the moon.
  const light = t.night > 0.01 ? t.light.map((v, i) => v + ([1, 0.74, 0.46][i] - v) * t.night) : t.light;
  return { light: css(lift(light, 0.12)), accent: css(lift(t.accent, 0.1)), sky: css(lift(t.sky, 0.35)), season: t.season, night: t.night };
}

export function fallbackTint(season: Season = 'winter', night = 1): Kept {
  const p = PALETTES[season];
  return tintOf({ light: hex(p.light) as never, accent: hex(p.accent) as never, sky: hex(p.skyMid) as never, season, night });
}

let lastKey = '';
/** Puts the tint on an element as --glow, --acc and --sky (and the season as data-season), and keeps it for the visit. */
export function wear(el: HTMLElement, k: Kept) {
  const key = `${k.light}|${k.accent}|${k.sky}|${k.season}`;
  if (key === lastKey && el.style.getPropertyValue('--glow')) return;
  lastKey = key;
  el.style.setProperty('--glow', k.light);
  el.style.setProperty('--acc', k.accent);
  el.style.setProperty('--sky', k.sky);
  el.dataset.season = k.season;
  try { sessionStorage.setItem(KEY, JSON.stringify(k)); } catch { /* fine */ }
}

/** The tint the visit last saw, or winter's night. */
export function keptTint(): Kept {
  try {
    const k = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Kept | null;
    if (k && k.light && k.sky) return k;
  } catch { /* fine */ }
  const glow = holidayNow();
  return fallbackTint(SEASONS[Math.floor(openingYear(glow) * 4) % 4], glow ? 1 : 0);
}
