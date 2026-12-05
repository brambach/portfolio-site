import { isSpecies, pick, SPECIES, tag, type SpeciesKey } from '../lakeside/species';

/* The visitor's butterfly, remembered. The first visit hatches one; a visit after that finds the same one asleep on
   the willow. It's kept in this browser only (localStorage, and a private window simply forgets), and it holds
   nothing about the visitor: a seed, a species, when it hatched, and how far it has flown with them.

   The page can ask for one by address: ?seed=N hatches that exact butterfly, ?species=morpho (or any species) hatches
   one of those, and ?replay hatches again even on a browser that has one. */

export type Specimen = {
  seed: number;
  species: SpeciesKey;
  /** When it hatched (ms since 1970). */
  bornAt: number;
  visits: number;
  /** Screens flown and rests taken on earlier visits. */
  screens: number;
  rests: number;
};

const KEY = 'wd-bf-v1';
const QUESTS = 'wd-quests';

const read = <T,>(k: string): T | null => { try { const s = localStorage.getItem(k); return s ? (JSON.parse(s) as T) : null; } catch { return null; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a private window */ } };

type Quests = { work?: number; drive?: number; given?: number };

/** The visitor's butterfly, if they have one, without counting a visit (for the other pages). */
export function saved(): Specimen | null {
  const s = read<Specimen>(KEY);
  return s && isSpecies(s.species) && Number.isFinite(s.seed) ? s : null;
}

/** The road (/work) and the drive (/drive) leave a mark, so the next hatch on the home page can be the green one. */
export function markQuest(which: 'work' | 'drive') {
  const q = read<Quests>(QUESTS) ?? {};
  if (!q[which]) { q[which] = Date.now(); write(QUESTS, q); }
}
const questDue = () => { const q = read<Quests>(QUESTS); return !!q && !!(q.work || q.drive) && !q.given; };
const questDone = () => { const q = read<Quests>(QUESTS) ?? {}; q.given = Date.now(); write(QUESTS, q); };

export type Opening = { specimen: Specimen; hatch: boolean };

/** Who the visitor meets: a new butterfly to watch hatch, or the one from last time, asleep. */
export function opening(search = typeof location !== 'undefined' ? location.search : '', now = new Date()): Opening {
  if (met && search === metFor) return met;
  metFor = search;
  return (met = meetFresh(search, now));
}
let metFor = '';
function meetFresh(search: string, now: Date): Opening {
  const q = new URLSearchParams(search);
  const askedSeed = q.get('seed'), askedKind = q.get('species');
  const saved = read<Specimen>(KEY);
  if (!askedSeed && !askedKind && !q.has('replay') && saved && isSpecies(saved.species) && Number.isFinite(saved.seed)) {
    const s: Specimen = { ...saved, visits: (saved.visits || 1) + 1 };
    write(KEY, s);
    return { specimen: s, hatch: false };
  }
  const seed = askedSeed && Number.isFinite(+askedSeed) ? (+askedSeed >>> 0) : (Math.random() * 2 ** 32) >>> 0;
  return { specimen: newSpecimen(seed, isSpecies(askedKind) ? askedKind : null, now), hatch: true };
}

/** A fresh butterfly, saved as the visitor's. */
export function newSpecimen(seed: number, kind: SpeciesKey | null, now = new Date()): Specimen {
  const due = !kind && questDue();
  const species = kind ?? pick(seed, now.getHours(), due);
  if (due && species === 'oak911') questDone();
  const s: Specimen = { seed, species, bornAt: now.getTime(), visits: 1, screens: 0, rests: 0 };
  write(KEY, s);
  return s;
}

/** Keeps this visit's flying and resting, added to what came before. */
export function keep(s: Specimen, screens: number, rests: number) {
  write(KEY, { ...s, screens: s.screens + screens, rests: s.rests + rests });
}

/* What the field note shows, live. The butterfly writes it; the note reads it. */
export type Live = { specimen: Specimen | null; screens: number; rests: number; returning: boolean };
let met: Opening | null = null;
let live: Live = { specimen: null, screens: 0, rests: 0, returning: false };
const subs = new Set<(l: Live) => void>();
export const liveNow = () => live;
export function setLive(next: Partial<Live>) { live = { ...live, ...next }; subs.forEach(f => f(live)); }
export function onLive(f: (l: Live) => void) { subs.add(f); return () => { subs.delete(f); }; }

/* Anything on the page can ask for a new butterfly (the note's button, the command bar, the console). */
const HATCH = 'wd:bf-hatch';
export function askHatch(species?: SpeciesKey) { dispatchEvent(new CustomEvent(HATCH, { detail: species ?? null })); }
export function onAskHatch(f: (species: SpeciesKey | null) => void) {
  const h = (e: Event) => f(((e as CustomEvent).detail as SpeciesKey | null) ?? null);
  addEventListener(HATCH, h);
  return () => removeEventListener(HATCH, h);
}

/* --- the words --------------------------------------------------------------------------------------------------- */

const article = (name: string) => (/^[aeiou]/i.test(name) ? 'An' : 'A');
/** "A monarch", "An oak green swallowtail". */
export const withArticle = (name: string) => `${article(name)} ${name}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** 9:04 pm. */
export function clock(t: number) {
  const d = new Date(t), h = d.getHours(), m = d.getMinutes();
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
const screensOf = (n: number) => `${n.toFixed(1)} ${Math.abs(n - 1) < 0.05 ? 'screen' : 'screens'}`;
const timesOf = (n: number) => `${n} ${n === 1 ? 'time' : 'times'}`;

/** The field note's line, in my voice: what hatched, when, and how far it has come with you. */
export function noteLine(l: Live, now = Date.now()): string {
  const s = l.specimen;
  if (!s) return '';
  const sp = SPECIES[s.species];
  if (l.returning) {
    // In calendar days, the way people count them: hatched last night is yesterday.
    const day = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    const days = Math.round((day(now) - day(s.bornAt)) / 86400000);
    const when = days <= 0 ? 'from earlier today' : days === 1 ? 'from yesterday' : `from ${days} days ago`;
    const total = s.screens + l.screens;
    return `Your ${sp.name.replace(/^rare /, '')} ${when} woke on the willow. ${screensOf(total)} across ${s.visits} visits.`;
  }
  const h = new Date(s.bornAt).getHours();
  const dawn = h >= 5 && (h < 7 || (h === 7 && new Date(s.bornAt).getMinutes() < 30));
  const first = `${article(sp.name)} ${sp.name} hatched here at ${clock(s.bornAt)}${dawn ? ', early miles' : ''}.`;
  if (l.screens < 0.3) return `${first} It hasn't gone far yet.`;
  return `${first} Flew ${screensOf(l.screens)} with you${l.rests ? ` and rested ${timesOf(l.rests)}` : ''}.`;
}

/** The specimen's label: the species, its number and when it hatched. */
export const labelOf = (s: Specimen) => `${cap(SPECIES[s.species].name)} #${tag(s.seed)}`;
