/* Which look the home page and Dervo's page wear. The app reads it to load that look's pages, and the build reads it
   (vite.config.ts) to preload that look's first screen: its page chunk, its stylesheet and the faces its headline is
   lettered in, and to paint its paper before anything loads. Switching looks is this one line. The comic looks
   (patch for Halloween, harvest for Thanksgiving, snow for Christmas) share the patch's project pages. The city block
   (black and white, with an etched drawing that keeps the season) uses the cobalt project pages, worn in grey. The
   avenue (paper and ink on a strict grid, with a street grid drawn behind the name) has its own project pages
   (src/site/avenue/Project.tsx). */

export type Look = 'patch' | 'harvest' | 'snow' | 'cobalt' | 'block' | 'avenue' | 'world';

// The scribble preview (draft PR, not for merging as is) stays on the black and white look it was made in, while the
// live site wears another.
export const LOOK = 'block' as Look;

/** Which home the black and white look opens on: the city block (block/Home.tsx), or the sheet of paper where
 *  whatever you draw comes alive (scribble/Home.tsx). The project pages are the same either way. */
export const HOME_PAGE = 'scribble' as 'block' | 'scribble';

/** The looks that use the avenue's pages: the avenue itself, and the living world (src/site/world), which is the
 *  avenue's pages lit by the lakeside at night. */
export const AVENUE_PAGES = LOOK === 'avenue' || LOOK === 'world';

/** The looks drawn as a Sunday comic. */
export const COMIC = LOOK === 'patch' || LOOK === 'harvest' || LOOK === 'snow';

/** The class on a comic project page. At Christmas the pages swap the pumpkin orange for holly red (patch.css). */
export const COMIC_PAGE = LOOK === 'snow' ? 'pk xmas' : 'pk';

/** The class on a cobalt project page. Under the city block the pages drop the cobalt for black ink on white (cobalt.css). */
export const PROJECT_PAGE = LOOK === 'block' || AVENUE_PAGES ? 'cb bw' : 'cb';

/** Per look: its paper, its home page, the faces the home's first screen is lettered in, and (when they differ) the
 *  faces its project pages open in. */
export const LOOKS: Record<Look, { paper: string; home: string; fonts: RegExp[]; pageFonts?: RegExp[] }> = {
  // The pumpkin patch: newsprint, lettered in Patrick Hand SC with Patrick Hand to read.
  patch: { paper: '#fbf3df', home: 'src/site/patch/Home.tsx', fonts: [/patrick-hand-sc-latin-400-normal-[\w-]+\.woff2$/, /patrick-hand-latin-400-normal-[\w-]+\.woff2$/] },
  // The dinner table: the same newsprint and lettering, a month later.
  harvest: { paper: '#fbf3df', home: 'src/site/harvest/Home.tsx', fonts: [/patrick-hand-sc-latin-400-normal-[\w-]+\.woff2$/, /patrick-hand-latin-400-normal-[\w-]+\.woff2$/] },
  // The first snow: the same newsprint and lettering two months on, with holly red where the pumpkin orange was.
  snow: { paper: '#fbf3df', home: 'src/site/snow/Home.tsx', fonts: [/patrick-hand-sc-latin-400-normal-[\w-]+\.woff2$/, /patrick-hand-latin-400-normal-[\w-]+\.woff2$/] },
  // Cobalt engraving: warm paper, Alegreya roman and italic for the headline, Hanken to read.
  // The city block: white paper and black ink, Inter Tight for the name and Inter to read.
  // Its project pages are the cobalt ones worn in grey: Inter Tight for the names and Hanken to read.
  block: { paper: '#ffffff', home: HOME_PAGE === 'scribble' ? 'src/site/scribble/Home.tsx' : 'src/site/block/Home.tsx', fonts: [/inter-tight-latin-wght-normal-[\w-]+\.woff2$/, /(?<!tight-)inter-latin-wght-normal-[\w-]+\.woff2$/], pageFonts: [/inter-tight-latin-wght-normal-[\w-]+\.woff2$/, /hanken-grotesk-latin-wght-normal-[\w-]+\.woff2$/] },
  // The avenue: warm paper and black ink, Schibsted Grotesk for the name and to read, Newsreader's italic for the turn
  // in the line (src/site/avenue). Its project pages are lettered in the same faces.
  avenue: { paper: '#f4f3ef', home: 'src/site/avenue/Home.tsx', fonts: [/schibsted-grotesk-latin-wght-normal-[\w-]+\.woff2$/, /newsreader-italic-[\w-]+\.woff2$/] },
  // The living world: the lakeside's night, the avenue's faces.
  world: { paper: '#0b0817', home: 'src/site/world/Home.tsx', fonts: [/schibsted-grotesk-latin-wght-normal-[\w-]+\.woff2$/, /newsreader-italic-[\w-]+\.woff2$/] },
  cobalt: { paper: '#f6f3ec', home: 'src/site/cobalt/Home.tsx', fonts: [/alegreya-latin-400-normal-[\w-]+\.woff2$/, /alegreya-latin-400-italic-[\w-]+\.woff2$/, /hanken-grotesk-latin-wght-normal-[\w-]+\.woff2$/] },
};
