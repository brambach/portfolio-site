# The living world

The whole site stands on the lakeside (`src/site/lakeside`): the home opens on it full screen, every page is set in its
night, and the page takes its light from whatever the lake is showing. `LOOK = 'world'` in `src/site/look.ts` turns it
on; `'avenue'` turns it back to paper and ink in one line.

Play with it:

- Drag the row of dots under the line (or use the arrow keys on it) to turn the year. The glyphs jump to a season.
- The star switches the holiday lights. Through December to Twelfth Night they're on by default: winter brings a
  night with lights in the willow, on the swing's ropes and in the windows across the lake.
- Tap the lake for a ring, the willow to shake the season out of it, and the night sky for a shooting star.
- On a computer the pointer carries a little light over the lake and over the dots of the page itself.

Handy addresses: `/?glow=1` or `/?glow=0` forces the lights, `/?year=0.3` opens in summer, `/?perf` adds the frame time
to the readout.

Where things are:

- `Home.tsx`: the page. The sections under the hero are the avenue's (`avenue/sections.tsx`, `avenue/Spreads.tsx`), which
  switch to dots where this look asks.
- `Scene.tsx`: the lakeside as an instrument (pointer light, taps). `Dial.tsx`: the year by hand. `holiday.ts`: when
  the lights are on and where the year opens.
- `tint.ts`: the scene's light, accent and sky as `--glow`, `--acc` and `--sky` on the page, kept for the visit so a
  project page opened later reads in the same light.
- `DotDigits.tsx`: numbers lit on a 5 by 7 dot panel. `DotPic.tsx`: a picture drawn as dots that resolves into itself.
  `Lamp.tsx`: the pointer's light over the page's dot grid. `glyphs.tsx`: the little dot pictures in the dial.
- `world.css`: all of the look. The big names are lit in dots with a mask, so they stay real text.
