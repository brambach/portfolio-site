/* The lakeside: every knob in one place. The scene is drawn by lakeside/shaders.ts and moved by lakeside/sim.ts;
   nothing in those files should need a number changed to retune the look or the pace. */

/** One full turn of the year, spring to spring, in seconds. Each season gets a quarter of it. */
export const YEAR_SECONDS = 80;
/** How much of each quarter a season holds before it starts to blend into the next (0 to 1). The rest is the blend. */
export const SEASON_HOLD = 0.5;
/** Where the year starts on load, as a fraction of a year (0 is the start of spring). */
export const YEAR_START = 0.06;
/** The moment a visitor who asked for less motion sees, as a fraction of a year (0.55 is early autumn). */
export const STILL_AT = 0.55;

/** The space between dots, in CSS pixels. Phones get a slightly bigger step so the dot count stays sane. */
export const DOT_PITCH = { desktop: 6.5, phone: 5.5 };
/** Below this width (CSS px) the phone pitch is used. */
export const PHONE_WIDTH = 760;
/** A dot's radius as a fraction of the pitch, for the darkest and the brightest dots. */
export const DOT_RADIUS = { min: 0.24, max: 0.47 };
/** The largest devicePixelRatio the canvas renders at. 2 is crisp on every screen that matters. */
export const MAX_DPR = 2;
/** How much the dots glow into their neighbours (0 is none). */
export const BLOOM = 0.34;
/** How hard the dots are lit overall. */
export const EXPOSURE = 1.2;
/** Colour levels per channel before dithering. Fewer reads more like an LED panel. */
export const DITHER_LEVELS = 26;

/** The breeze: 1 is a light afternoon wind, 0 stills the willow and the swing. */
export const WIND = 1;
/** How far the swing is pushed by the breeze. */
export const SWING_PUSH = 0.08;

/** The load-in: when the wave of dots starts, how long it takes to cross, and how long each dot takes to arrive. */
export const INTRO = { delay: 0.12, sweep: 1.15, dot: 0.7, rays: 0.9 };

/** Surprises: seconds between a fish jumping and a bird crossing (a random time in each range). */
export const FISH_EVERY = [13, 26] as const;
export const BIRD_EVERY = [9, 20] as const;

/** The most particles alive at once (also the size of the shader's particle array). */
export const MAX_PARTICLES = 40;

/** The backdrop between the dots. */
export const BACKDROP = '#0b0817';

/** One season's colours. Sky top to horizon, the far shore, the lake, the willow (lit and shade), the grass (lit and
 *  shade), the light, the bark, and the season's accent (blossom, firefly, ember, frost). */
export type Palette = {
  skyTop: string; skyMid: string; skyLow: string; far: string; water: string;
  leafA: string; leafB: string; grassA: string; grassB: string; light: string; bark: string; accent: string;
};

/* Violet carries the sky in every season; the lake is always a clear, different blue so the two never sit as
   neighbouring blues. Light and autumn bring the warmth. */
export const PALETTES: Record<'spring' | 'summer' | 'autumn' | 'winter', Palette> = {
  spring: {
    skyTop: '#2a1a5e', skyMid: '#7458c4', skyLow: '#f2b6cf', far: '#3e2c70', water: '#2f68b0',
    leafA: '#a6e8b4', leafB: '#3f8f76', grassA: '#7fcf8e', grassB: '#2b6656', light: '#ffd9b0', bark: '#6e4a63', accent: '#ffb9d6',
  },
  summer: {
    skyTop: '#23185f', skyMid: '#6c4ed8', skyLow: '#ffb98a', far: '#2f2468', water: '#1f78b8',
    leafA: '#69cf8f', leafB: '#1b6a5e', grassA: '#63b96f', grassB: '#1b5848', light: '#ffd08a', bark: '#5c3d52', accent: '#fff3a3',
  },
  autumn: {
    skyTop: '#2a1546', skyMid: '#83409c', skyLow: '#ff9b68', far: '#3b2152', water: '#3a5cb0',
    leafA: '#ffb54a', leafB: '#d4502f', grassA: '#c9a24e', grassB: '#57433a', light: '#ffbb78', bark: '#4b2f42', accent: '#ff7a45',
  },
  winter: {
    skyTop: '#1a1640', skyMid: '#4e4796', skyLow: '#b4a3d8', far: '#3a3268', water: '#4a73a8',
    leafA: '#b9b1de', leafB: '#6f659f', grassA: '#b4aedb', grassB: '#5d5890', light: '#ffdcbc', bark: '#4b3d60', accent: '#ffffff',
  },
};

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

/** How the willow dresses each season: leaf cover (0 bare, 1 full), blossom, and whether snow falls. */
export const DRESS: Record<Season, { leaf: number; bloom: number; snow: number }> = {
  spring: { leaf: 0.8, bloom: 1, snow: 0 },
  summer: { leaf: 1, bloom: 0, snow: 0 },
  autumn: { leaf: 0.72, bloom: 0, snow: 0 },
  winter: { leaf: 0.08, bloom: 0, snow: 1 },
};
