# The plates: redesign notes

Branch `redesign/claude-portfolio-challenge`, started from `main` at `4739e11` on 12 Dec 2026. `main` and production are untouched.

## The idea

The lake is a woodblock print made of separate plates, and the plates are re-inked through the day. Shin-hanga
printers did this with real blocks: the same carved set printed as a day scene, a sunset and a night scene by
changing the inks. Here it's continuous. The print shows the real hour at Lake Tahoe, and you can take the sun
(or the moon) and turn the sky like a wheel to any other hour.

It keeps what the first Tahoe print got right (the road, the 911, the big serif name on the sky) and fixes where
its illusion broke: three flat pictures crossfading, a sun that couldn't move, a phone view that was a crop, and a
world that ended at the bottom of the first screen.

## How it works

| Part | Where | What it does |
| --- | --- | --- |
| Source art | `art/plates/` | Far shore, road and pine, generated from the first print as style reference. Daylight palette, no sun, no shadows. |
| Plate build | `scripts/plates/build_plates.py` | Cuts the sky and the magenta key away, fills soft edges, cuts the 911 out of the first print, writes `public/plates/*.webp`. |
| Ink tables | `scripts/plates/learn_inks.py` | Splits the first day print into 40 inks, solves the palette that reproduces the sunset and night prints from the same ink weights, and bakes "day colour to sunset colour" and "day colour to night colour" into two 32-cube lookup tables (`public/plates/inks.png`). |
| Clock | `src/site/plates/sky.ts`, `clock.ts` | Real sunrise and sunset at the lake for today's date, mapped to a solar hour where 6 is sunrise and 18 is sunset. Sky inks, sun and moon positions, how far the land has moved toward dusk and night. The clock store handles holding, flicking and springing to an hour. |
| Layout | `src/site/plates/layout.ts` | Places each plate for the window's shape. A phone gets its own composition, not a crop. |
| Print | `src/site/plates/lake.ts`, `shaders.ts` | One WebGL2 fragment shader: graded sky, stars, cloud, sun and moon, four plates re-inked through the tables, light on the water, ten lamps on the far shore, the 911's lamps, the pine in the wind. 30 fps for the slow things, stopped off screen and in a hidden tab, still under reduced motion. Falls back to `poster.webp`. |
| Page | `src/site/plates/Hero.tsx`, `Work.tsx`, `About.tsx` | The sun is a slider (drag, flick, tap, arrow keys). The four main projects run their demos inline. The rest is a quiet list. |

`?t=17.5` opens the print at a solar hour (and shows "Back to now").

## Decisions

- Four directions were considered: the definitive evolution of the Tahoe print, a living place on real time, a
  personal printed object, and a fourth built around printmaking itself. The chosen one is a fusion: the place,
  running on real time, made the way a print is made.
- The sky is drawn, not painted in the art, so it can be any hour and fill any screen.
- The sun and moon ride a wheel whose hub sits on the ridge. Dragging turns the wheel, so the disc stays under
  the finger and the arc never crosses the name.
- No page-wide dark mode. The page stays paper; the demo stages and the footer are the night's ink.
- The four illustrated project cards (four unrelated scenes and palettes) are gone. The demos are the pictures.

## Still to do

See the hand-off note in the conversation: car plate at full resolution, mobile-size plates, link previews,
the comparison media, and the remaining refinement passes.
