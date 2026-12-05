# The living world

The whole site stands on the lakeside (`src/site/lakeside`): the home opens on it full screen, every page is set in its
night, and the page takes its light from whatever the lake is showing. `LOOK = 'world'` in `src/site/look.ts` turns it
on; `'avenue'` turns it back to paper and ink in one line.

Play with it:

- Drag the row of dots under the line (or use the arrow keys on it) to turn the year. The glyphs jump to a season.
- The star switches the holiday lights. Through December to Twelfth Night they're on by default: winter brings a
  night with lights in the willow, on the swing's ropes and in the windows across the lake.
- Tap the lake for a ring, the willow to shake the season out of it, and the night sky for a shooting star.
- On a computer the pointer carries a little light over the dots, and lights the rules of whatever it rests on (keyboard
  focus does the same). The falling things in the night air step aside for it; the fireflies come nearer.
- Tap the page anywhere that isn't words or a control and a ring goes out through the dots.

Handy addresses: `/?glow=1` or `/?glow=0` forces the lights, `/?year=0.3` opens in summer, `/?hold` stops the year,
`/?perf` adds the frame and GPU times to the readout and exposes `window.__field.stats()`.

## One field from the top to the bottom

The home stands on one panel of dots, not a picture in the hero, a wallpaper down the middle and another picture in the
footer. `lakeside/field.ts` draws it, `lakeside/fieldShaders.ts` holds its shaders and `world/Field.tsx` puts it on the
page:

- The lakeside fills the hero, the night air fills the middle, and the lake comes back (mirrored, willow on the right)
  behind the footer. They are blended per dot in one shader, so there's no edge between them to find.
- The air carries the season: petals in spring, fireflies in summer, leaves in autumn, snow in winter, mixed as the year
  turns (`lakeside/air.ts`). They sit behind the page, so a scroll moves them a little slower than the words.
- The field reads the page. Anything marked `data-quiet="k"` dims the dots under it by k, so words always sit on a quiet
  patch. Anything marked `data-rule` has its borders drawn as a row of lit dots (CSS makes the real borders
  transparent while the field is on), swept in the first time they're seen. `data-glow` lights an element's rules in
  the scene's glow on hover and focus.
- The canvas is a band a little taller than the screen that scrolls with the page and is moved back once a dot's worth
  each frame, so scrolling never lags behind it.
- When only the air is on screen and nothing moves, it draws every other frame; if frames run slow for a few seconds it
  draws at three quarters, then half, the resolution.
- Reduced motion: one still frame, redrawn only on scroll and resize, with the air's things held where they are.
- No WebGL, or a test: `data-field="off"`, and the page falls back to the plain night with the CSS dots.

`npm run check:world -- <url>` measures it on the rendered pixels: the brightness step at the hero's end and the
footer's top, contrast for every line of text in each season, and frame times.

Where things are:

- `Home.tsx`: the page. The sections under the hero are the avenue's (`avenue/sections.tsx`, `avenue/Spreads.tsx`), which
  switch to dots where this look asks.
- `Field.tsx`: the home's ground (above). `Scene.tsx`: the lakeside as an instrument (pointer light, taps), used by the
  404 page. `Dial.tsx`: the year by hand. `holiday.ts`: when
  the lights are on and where the year opens.
- `tint.ts`: the scene's light, accent and sky as `--glow`, `--acc` and `--sky` on the page, kept for the visit so a
  project page opened later reads in the same light.
- `DotDigits.tsx`: numbers lit on a 5 by 7 dot panel. `DotPic.tsx`: a picture drawn as dots that resolves into itself.
  `Lamp.tsx`: the pointer's light over the dot grid on the project pages. `glyphs.tsx`: the little dot pictures in the dial.
- `world.css`: all of the look. The big names are lit in dots with a mask, so they stay real text.

## The butterfly

A butterfly made of the same dots lives on the page (`lakeside/butterfly.ts`, drawn as a fourth pass in `field.ts`).

- A first visit opens close on a chrysalis that beats while the page loads, pulls back to the willow as the load-in
  wave starts from it, splits, and the butterfly's first wingbeat lights the name. Any scroll, tap or key hurries it.
- A visit after that finds the same butterfly asleep on the willow (`specimenStore.ts`, `localStorage['wd-bf-v1']`).
  It wakes on the first scroll or mouse move.
- Scrolling is its wingbeat. When the scroll stops it rests on the willow, a swing seat, a section's rule or a demo's
  corner, never on the words.
- Hold the cursor still on open page (or press and hold on a phone) and a flower opens; it lands on it. Move gently and
  it rides along; carry it over the lake and it drinks; flick and it's gone. A tap on the lake sends it down to drink.
- Seven species from the seed (`lakeside/species.ts`): four common, and a luna moth (likelier late at night), a
  glasswing and an oak green swallowtail (the next hatch after a visit to `/work` or `/drive`) that are rare.
- The footer's field note says what hatched and how far it came, with a button to hatch another and one to save a
  specimen card (`specimenCard.ts`).
- Reduced motion: one still butterfly on the willow.

- The year changes it: brighter and playful in spring, fireflies drift to it in summer, restless in autumn, and in winter
  with the holiday lights on it roosts with four to six others under the willow's bulbs (tap the willow to scatter
  them). The corner readout counts them.
- The footer's lake fills with a migration of its kind (more in autumn), mirrored in the water, and it flies with them.
- The live demos tell it what happened (`wd:demo-beat` from `avenue/demos`): it sits on the frame and flicks, steps
  back, glints or double flaps. Hovering a number or a row of more work brings it there. The motion sandbox makes it
  hop on the spring being played (`wd:sandbox-play`).
- With sound on (and after a first click), a heartbeat, the crack, a flutter on landing and a sip (`avenue/tick.ts`).
- The tab's icon becomes the butterfly while it rides the cursor or the visitor is on another tab, where the title
  says where it is (`favicon.ts`). Ctrl K has Call the butterfly, Hatch a new butterfly, Copy specimen link, and
  answers species names, 911 and porsche. B calls it (to whatever has the focus), Shift B hatches a new one.
- A small one (`MiniButterfly.tsx`) waits beside "All work" on project pages, on the not found page, and on the dawn
  miles print at the end of the road.

Addresses: `/?seed=4821` that exact butterfly, `/?species=glasswing` one of those, `/?replay` hatch again on a browser
that has one. From the console: `__butterfly.call()`, `.hatch('luna')`, `.drink()`, `.specimen()`, `.state()`.
